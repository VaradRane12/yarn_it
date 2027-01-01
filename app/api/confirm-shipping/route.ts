import { isValidEmail, sendEmail } from "lib/email";
import { reviewsApi, verifyReviewToken } from "lib/reviews";
import { NextResponse } from "next/server";

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// A form post, not the email link itself: mail scanners open links and would confirm by accident.
export async function POST(request: Request) {
  const form = await request.formData();
  const orderId = String(form.get("order") || "");
  const token = String(form.get("t") || "");
  if (!orderId || !verifyReviewToken(orderId, token, "ship"))
    return NextResponse.json({ error: "Invalid link" }, { status: 403 });

  const query = new URLSearchParams({ order: orderId, t: token });
  // The filter matches an unconfirmed order only, so the owner is emailed once.
  const res = form.get("ok")
    ? await reviewsApi(
        `orders?id=eq.${encodeURIComponent(orderId)}&shipping_confirmed_at=is.null&status=neq.cancelled`,
        {
          method: "PATCH",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify({ shipping_confirmed_at: new Date().toISOString() }),
        },
      ).catch(() => null)
    : null;
  if (!res?.ok) query.set("error", "1");
  else {
    const [order] = await res.json();
    const owner = (process.env.NEXT_PUBLIC_OWNER_EMAIL || "").trim();
    if (order && isValidEmail(owner)) {
      const customer = String(order.customer_email || order.guest_email || "").trim();
      const sent = await sendEmail({
        to: owner,
        subject: `OK to ship: order ${order.id}`,
        replyTo: isValidEmail(customer) ? customer : undefined,
        html: `<h2>${esc(order.shipping_name || "Your customer")} says go ahead and ship</h2><p>Order <b>${esc(order.id)}</b> · payment ${esc(order.payment_status)}${Number(order.balance_amount) > 0 ? ` · ₹${esc(order.balance_amount)} still due` : ""}</p><p>${[order.shipping_line1, order.shipping_line2, order.shipping_city, order.shipping_state, order.shipping_postal_code, order.shipping_phone].filter(Boolean).map(esc).join("<br>")}</p>`,
      }).catch(() => false);
      if (!sent) console.error(`[confirm-shipping] owner email failed for ${order.id}`);
    }
  }
  // Relative Location: request.url is the container's bind address under Docker.
  return new Response(null, { status: 303, headers: { Location: `/confirm-shipping?${query}` } });
}
