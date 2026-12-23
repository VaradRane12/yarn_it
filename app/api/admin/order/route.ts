import {
  isMissingOrdersTableError,
  MISSING_ORDERS_TABLE_HINT,
  MISSING_ORDERS_TABLE_MESSAGE,
} from "lib/store/order-errors";
import { balanceEmailHtml, reviewEmailHtml } from "lib/balance-email";
import { isValidEmail, sendEmail } from "lib/email";
import { createRazorpayOrder } from "lib/razorpay";
import { reviewToken } from "lib/reviews";
import { NextResponse } from "next/server";

const guard = (request: Request) => {
  const adminPassword = process.env.ADMIN_PASSWORD;
  const header = request.headers.get("x-admin-password");
  if (!adminPassword || header !== adminPassword) {
    return false;
  }
  return true;
};

const getSupabaseEnv = () => ({
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
  supabaseKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
});

export async function GET(request: Request) {
  if (!guard(request))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { supabaseUrl, supabaseKey } = getSupabaseEnv();
  if (!supabaseUrl || !supabaseKey)
    return NextResponse.json([], { status: 200 });

  const res = await fetch(
    `${supabaseUrl.replace(/\/$/, "")}/rest/v1/orders?select=*&order=created_at.desc`,
    {
      headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` },
      cache: "no-store",
    },
  );

  const json = await res.json();
  if (!res.ok) {
    if (isMissingOrdersTableError(json)) {
      return NextResponse.json(
        {
          error: MISSING_ORDERS_TABLE_MESSAGE,
          hint: MISSING_ORDERS_TABLE_HINT,
        },
        { status: 500 },
      );
    }

    return NextResponse.json({ error: json }, { status: res.status });
  }
  return NextResponse.json(json);
}

export async function PATCH(request: Request) {
  if (!guard(request))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { supabaseUrl, supabaseKey } = getSupabaseEnv();
  if (!supabaseUrl || !supabaseKey)
    return NextResponse.json(
      { error: "Supabase not configured" },
      { status: 500 },
    );

  const body = await request.json();
  if (!body.id)
    return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const payload = {
    ...body,
    updated_at: new Date().toISOString(),
  };

  const res = await fetch(
    `${supabaseUrl.replace(/\/$/, "")}/rest/v1/orders?id=eq.${encodeURIComponent(body.id)}`,
    {
      method: "PATCH",
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify(payload),
    },
  );

  const text = await res.text();
  if (!res.ok) {
    if (isMissingOrdersTableError(text)) {
      return NextResponse.json(
        {
          error: MISSING_ORDERS_TABLE_MESSAGE,
          hint: MISSING_ORDERS_TABLE_HINT,
        },
        { status: 500 },
      );
    }

    return NextResponse.json({ error: text }, { status: res.status });
  }
  return NextResponse.json({ success: true, result: JSON.parse(text) });
}

// request.url is the container's bind address (0.0.0.0) under Docker, so use the Host header.
function publicOrigin(request: Request) {
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  return `${request.headers.get("x-forwarded-proto") || "http"}://${host}`;
}

// Default: creates a Razorpay order for the remaining balance and returns the pay link.
// With `review: true`: emails the customer a review link instead.
export async function POST(request: Request) {
  if (!guard(request))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { supabaseUrl, supabaseKey } = getSupabaseEnv();
  if (!supabaseUrl || !supabaseKey)
    return NextResponse.json({ error: "Supabase not configured" }, { status: 500 });
  const { id, photos: raw, review } = await request.json().catch(() => ({}));
  const base = `${supabaseUrl.replace(/\/$/, "")}/rest/v1/orders?id=eq.${encodeURIComponent(id || "")}`;
  const h = { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` };
  const [order] = await (await fetch(`${base}&select=id,payment_status,balance_amount,customer_email,guest_email`, { headers: h, cache: "no-store" })).json();
  if (review) {
    const email = String(order?.customer_email || order?.guest_email || "").trim();
    if (order?.payment_status !== "paid" || !isValidEmail(email))
      return NextResponse.json({ error: "Order must be paid and have a customer email" }, { status: 400 });
    await sendEmail({
      to: email,
      subject: `How is your Yarn it order ${order.id}?`,
      replyTo: process.env.NEXT_PUBLIC_OWNER_EMAIL,
      html: reviewEmailHtml({
        orderId: order.id,
        reviewUrl: `${publicOrigin(request)}/review?order=${encodeURIComponent(order.id)}&t=${reviewToken(order.id)}`,
      }),
    });
    return NextResponse.json({ emailed: true });
  }
  const due = Number(order?.balance_amount);
  if (!order || !["deposit_paid", "balance_pending"].includes(order.payment_status) || !(due > 0))
    return NextResponse.json({ error: "No balance due" }, { status: 400 });
  const photos = Array.isArray(raw) ? raw.filter((p) => typeof p === "string").slice(0, 6) : [];
  const email = String(order.customer_email || order.guest_email || "").trim();
  if (photos.length && !isValidEmail(email))
    return NextResponse.json({ error: "Order has no customer email" }, { status: 400 });
  const rzp = await createRazorpayOrder(due, id).catch(() => null);
  if (!rzp) return NextResponse.json({ error: "Could not start payment" }, { status: 502 });
  const res = await fetch(base, {
    method: "PATCH",
    headers: { ...h, "Content-Type": "application/json" },
    body: JSON.stringify({ payment_status: "balance_pending", payment_reference: rzp.id, updated_at: new Date().toISOString() }),
  });
  if (!res.ok) return NextResponse.json({ error: await res.text() }, { status: 500 });
  const url = `${publicOrigin(request)}/checkout/pay?rzp=${rzp.id}&amount=${due}`;
  // With photos: email the customer the finished piece and the pay link.
  if (photos.length) {
    await sendEmail({
      to: email,
      subject: `Your Yarn it order ${id} is ready`,
      replyTo: process.env.NEXT_PUBLIC_OWNER_EMAIL,
      html: balanceEmailHtml({ orderId: order.id, due, payUrl: url, photos }),
    });
  }
  return NextResponse.json({ url, emailed: photos.length > 0 });
}
