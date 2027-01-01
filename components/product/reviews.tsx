import { BROWSE_ONLY } from "lib/constants";
import { getReviews } from "lib/reviews";
import { ReviewForm } from "./review-form";

const average = (reviews: { rating: number }[]) =>
  reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;

const plural = (n: number) => `${n} review${n === 1 ? "" : "s"}`;

function Stars({ rating }: { rating: number }) {
  const full = Math.round(rating);
  return (
    <span
      role="img"
      aria-label={`${Number(rating.toFixed(1))} out of 5 stars`}
      className="tracking-wider"
    >
      {"★".repeat(full) + "☆".repeat(5 - full)}
    </span>
  );
}

/** Small line under the product title that jumps to the reviews. */
export async function RatingBadge({ handle }: { handle: string }) {
  const reviews = await getReviews(handle);
  return (
    <a
      href="#reviews"
      className="mb-4 inline-block text-sm font-bold underline-offset-4 hover:underline"
    >
      {reviews.length ? (
        <>
          <Stars rating={average(reviews)} /> {average(reviews).toFixed(1)} ·{" "}
          {plural(reviews.length)}
        </>
      ) : (
        "No reviews yet"
      )}
    </a>
  );
}

export async function Reviews({ handle }: { handle: string }) {
  const reviews = await getReviews(handle);

  return (
    <section id="reviews" className="scroll-mt-24 pt-16">
      <h2 className="mb-6 text-center font-display text-5xl uppercase">
        Reviews
      </h2>
      {reviews.length ? (
        <>
          <div className="card mx-auto mb-6 flex max-w-2xl flex-col gap-6 sm:flex-row sm:items-center sm:gap-10">
            <div>
              <p className="font-display text-7xl leading-none">
                {average(reviews).toFixed(1)}
              </p>
              <p className="mt-2 text-xl">
                <Stars rating={average(reviews)} />
              </p>
              <p className="text-sm font-bold">{plural(reviews.length)}</p>
            </div>
            <ul className="w-full max-w-md space-y-2 text-sm font-bold">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = reviews.filter((r) => r.rating === star).length;
                return (
                  <li key={star} className="flex items-center gap-3">
                    <span className="w-8">{star} ★</span>
                    <span className="h-4 grow overflow-hidden rounded-full border-2 border-ink bg-cream">
                      <span
                        className="block h-full bg-butter"
                        style={{ width: `${(count / reviews.length) * 100}%` }}
                      />
                    </span>
                    <span className="w-8 text-right">{count}</span>
                  </li>
                );
              })}
            </ul>
          </div>
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {reviews.slice(0, 50).map((r, i) => (
              <li key={i} className="card">
                <Stars rating={r.rating} />
                {r.comment ? (
                  <p className="mt-2 text-sm leading-relaxed">{r.comment}</p>
                ) : null}
                <p className="mt-3 text-sm font-bold">{r.name}</p>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-center text-sm font-medium">
          No reviews yet. Be the first!
        </p>
      )}
      {BROWSE_ONLY ? null : <ReviewForm handle={handle} />}
    </section>
  );
}
