import {
  isMissingOrdersTableError,
  MISSING_ORDERS_TABLE_HINT,
  MISSING_ORDERS_TABLE_MESSAGE,
} from "lib/store/order-errors";
import { type MakingStep, orderReadyEmailHtml, reviewEmailHtml } from "lib/balance-email";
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

const cleanPhotos = (raw: unknown, max: number): string[] =>
  Array.isArray(raw)
    ? raw.filter((p) => typeof p === "string" && /^https?:\/\//.test(p)).slice(0, max)
    : [];

const cleanSteps = (raw: unknown): MakingStep[] =>
  (Array.isArray(raw) ? raw : [])
    .map((s) => ({
      name: String(s?.name ?? "").trim().slice(0, 80),
      minutes: Math.min(Math.max(Math.round(Number(s?.minutes) || 0), 0), 60000),
      photos: cleanPhotos(s?.photos, 4),
    }))
    .filter((s) => s.name)
    .slice(0, 15);

// Default: creates a Razorpay order for the remaining balance and returns the pay link.
// With a message, photos or making steps: also emails them to the customer (fully paid orders get no pay link).
// With `review: true`: emails the customer a review link instead.
export async function POST(request: Request) {
  if (!guard(request))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { supabaseUrl, supabaseKey } = getSupabaseEnv();
  if (!supabaseUrl || !supabaseKey)
    return NextResponse.json({ error: "Supabase not configured" }, { status: 500 });
  const body = await request.json().catch(() => ({}));
  const { id, review } = body;
  const base = `${supabaseUrl.replace(/\/$/, "")}/rest/v1/orders?id=eq.${encodeURIComponent(id || "")}`;
  const h = { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` };
  const [order] = await (await fetch(`${base}&select=id,payment_status,balance_amount,customer_email,guest_email`, { headers: h, cache: "no-store" })).json();
  const email = String(order?.customer_email || order?.guest_email || "").trim();
  if (review) {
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
  const message = String(body.message ?? "").trim().slice(0, 2000);
  const photos = cleanPhotos(body.photos, 6);
  const steps = cleanSteps(body.steps);
  const askShipping = body.askShipping === true;
  const wantsEmail = Boolean(message || photos.length || steps.length || askShipping);
  if (wantsEmail && !isValidEmail(email))
    return NextResponse.json({ error: "Order has no customer email" }, { status: 400 });
  // Asking again clears the earlier answer: it was about the earlier photos.
  if (askShipping) {
    const reset = await fetch(base, {
      method: "PATCH",
      headers: { ...h, "Content-Type": "application/json" },
      body: JSON.stringify({ shipping_confirmed_at: null }),
    });
    if (!reset.ok) return NextResponse.json({ error: "Could not update the order" }, { status: 502 });
  }
  const confirmUrl = askShipping
    ? `${publicOrigin(request)}/confirm-shipping?order=${encodeURIComponent(id)}&t=${reviewToken(id, "ship")}`
    : undefined;
  const sendReady = (pay: { due?: number; payUrl?: string }) =>
    sendEmail({
      to: email,
      subject: `Your Yarn it order ${id} is ready`,
      replyTo: process.env.NEXT_PUBLIC_OWNER_EMAIL,
      html: orderReadyEmailHtml({ orderId: order.id, photos, message, steps, confirmUrl, ...pay }),
    }).catch(() => false);
  const emailFailed = () =>
    NextResponse.json({ error: "Email could not be sent" }, { status: 502 });

  if (wantsEmail && order.payment_status === "paid")
    return (await sendReady({})) ? NextResponse.json({ emailed: true }) : emailFailed();

  const due = Number(order?.balance_amount);
  if (!order || !["deposit_paid", "balance_pending"].includes(order.payment_status) || !(due > 0))
    return NextResponse.json({ error: "No balance due" }, { status: 400 });
  const rzp = await createRazorpayOrder(due, id).catch(() => null);
  if (!rzp) return NextResponse.json({ error: "Could not start payment" }, { status: 502 });
  const res = await fetch(base, {
    method: "PATCH",
    headers: { ...h, "Content-Type": "application/json" },
    body: JSON.stringify({ payment_status: "balance_pending", payment_reference: rzp.id, updated_at: new Date().toISOString() }),
  });
  if (!res.ok) return NextResponse.json({ error: await res.text() }, { status: 500 });
  const url = `${publicOrigin(request)}/checkout/pay?rzp=${rzp.id}&amount=${due}`;
  if (wantsEmail && !(await sendReady({ due, payUrl: url }))) return emailFailed();
  return NextResponse.json({ url, emailed: wantsEmail });
}
