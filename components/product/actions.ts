"use server";

import { isValidEmail } from "lib/email";
import { reviewsApi } from "lib/reviews";
import { getProduct } from "lib/store";
import { revalidatePath } from "next/cache";

export type ReviewState = { ok: boolean; message: string } | null;

/** Anyone can review, once per email and product. */
export async function submitReview(
  handle: string,
  _prev: ReviewState,
  form: FormData,
): Promise<ReviewState> {
  const get = (k: string) => String(form.get(k) || "").trim();
  const name = get("name").slice(0, 60);
  const email = get("email").toLowerCase();
  const comment = get("comment").slice(0, 1000);
  const rating = Number(get("rating"));
  const fail = (message: string) => ({ ok: false, message });

  if (!name || !isValidEmail(email))
    return fail("Please add your name and a valid email.");
  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    return fail("Please pick a rating.");

  try {
    if (!(await getProduct(handle))) return fail("Product not found.");

    // Plain insert: an email alone must not overwrite an existing review.
    const res = await reviewsApi("reviews", {
      method: "POST",
      body: JSON.stringify({
        email,
        product_handle: handle,
        name,
        rating,
        comment: comment || null,
      }),
    });
    if (res.status === 409) return fail("You already reviewed this one.");
    if (!res.ok) throw new Error(await res.text());
  } catch (e) {
    console.error("[reviews] save failed", e);
    return fail("Could not save your review. Try again.");
  }

  revalidatePath(`/product/${handle}`);
  return { ok: true, message: "✓ Thanks for your review!" };
}
