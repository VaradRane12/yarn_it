import { getOrderProducts, reviewsApi, verifyReviewToken } from "lib/reviews";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const form = await request.formData();
  const get = (k: string) => String(form.get(k) || "").trim();
  const orderId = get("order");
  const token = get("t");
  const handle = get("handle");
  const name = get("name").slice(0, 60);
  const comment = get("comment").slice(0, 1000);
  const rating = Number(get("rating"));

  if (!verifyReviewToken(orderId, token))
    return NextResponse.json({ error: "Invalid review link" }, { status: 403 });
  if (!name || !Number.isInteger(rating) || rating < 1 || rating > 5)
    return NextResponse.json({ error: "Please add your name and a rating." }, { status: 400 });
  if (!(await getOrderProducts(orderId)).some((p) => p.handle === handle))
    return NextResponse.json({ error: "Product is not in this order" }, { status: 400 });

  // Submitting again replaces the earlier review, which then needs approval again.
  const res = await reviewsApi("reviews?on_conflict=order_id,product_handle", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({ order_id: orderId, product_handle: handle, name, rating, comment: comment || null, approved: false }),
  });
  if (!res.ok) {
    console.error("[reviews] save failed", await res.text());
    return NextResponse.json({ error: "Could not save your review. Try again." }, { status: 500 });
  }

  // Relative Location: request.url is the container's bind address under Docker.
  const query = new URLSearchParams({ order: orderId, t: token, done: handle });
  return new Response(null, { status: 303, headers: { Location: `/review?${query}` } });
}
