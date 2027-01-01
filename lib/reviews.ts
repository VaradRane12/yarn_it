// Server only. Review links are signed so only the person we emailed can review an order.
import { createHmac, timingSafeEqual } from "node:crypto";

export type Review = { name: string; rating: number; comment: string | null; created_at: string };

export function reviewToken(orderId: string) {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("SUPABASE_SERVICE_ROLE_KEY not set");
  return createHmac("sha256", secret).update(`review:${orderId}`).digest("hex");
}

export function verifyReviewToken(orderId: string, token: string) {
  const a = Buffer.from(reviewToken(orderId));
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function reviewsApi(path: string, init: RequestInit = {}) {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  return fetch(`${url}/rest/v1/${path}`, {
    cache: "no-store",
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...init.headers },
  });
}

/** Products in an order, one per handle. */
export async function getOrderProducts(orderId: string) {
  const res = await reviewsApi(`orders?id=eq.${encodeURIComponent(orderId)}&select=cart_snapshot`);
  if (!res.ok) return [];
  const [order] = await res.json();
  const products = new Map<string, string>();
  for (const line of order?.cart_snapshot?.lines || []) {
    const p = line.merchandise?.product;
    if (p?.handle) products.set(p.handle, p.title);
  }
  return [...products].map(([handle, title]) => ({ handle, title }));
}

/** A paid order from this email that contains the product. */
export async function findPaidOrderId(email: string, handle: string): Promise<string | undefined> {
  // Checkout keeps the typed case, so match loosely here and exactly below.
  const pattern = email.replace(/[\\%_]/g, "\\$&").replaceAll("*", "_");
  const query = new URLSearchParams({
    customer_email: `ilike.${pattern}`,
    payment_status: "eq.paid",
    select: "id,customer_email,cart_snapshot",
  });
  const res = await reviewsApi(`orders?${query}`);
  if (!res.ok) throw new Error(await res.text());
  const orders: { id: string; customer_email: string; cart_snapshot: any }[] = await res.json();
  return orders.find((o) =>
    o.customer_email.toLowerCase() === email.toLowerCase() &&
    o.cart_snapshot?.lines?.some((l: any) => l.merchandise?.product?.handle === handle),
  )?.id;
}

// shortcut: ratings are averaged from the newest 1000 reviews, use a SQL view past that.
export async function getReviews(handle: string): Promise<Review[]> {
  const res = await reviewsApi(
    `reviews?product_handle=eq.${encodeURIComponent(handle)}&select=name,rating,comment,created_at&order=created_at.desc&limit=1000`,
  );
  return res.ok ? res.json() : [];
}
