import { getReviews } from "lib/reviews";

export async function Reviews({ handle }: { handle: string }) {
  const reviews = await getReviews(handle);
  if (!reviews.length) return null;
  const average = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;

  return (
    <div className="pt-16">
      <h2 className="mb-2 font-display text-5xl uppercase">Reviews</h2>
      <p className="mb-6 text-sm font-bold">
        ★ {average.toFixed(1)} out of 5 · {reviews.length} review{reviews.length > 1 ? "s" : ""}
      </p>
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {reviews.map((r, i) => (
          <li key={i} className="card">
            <p aria-label={`${r.rating} out of 5 stars`}>{"★".repeat(r.rating) + "☆".repeat(5 - r.rating)}</p>
            {r.comment ? <p className="mt-2 text-sm leading-relaxed">{r.comment}</p> : null}
            <p className="mt-3 text-sm font-bold">{r.name}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
