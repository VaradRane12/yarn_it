import PageHeader from "components/page-header";
import { getOrderProducts, verifyReviewToken } from "lib/reviews";
import { notFound } from "next/navigation";

export const metadata = { title: "Leave a review", robots: { index: false } };

export default async function ReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string; t?: string; done?: string }>;
}) {
  const { order = "", t = "", done } = await searchParams;
  if (!order || !verifyReviewToken(order, t)) notFound();
  const products = await getOrderProducts(order);

  return (
    <section className="mx-auto max-w-xl px-4 pb-20">
      <PageHeader
        eyebrow={`Order ${order}`}
        title={
          <>
            How did we <span className="text-outline">do?</span>
          </>
        }
      >
        Your review shows on the product page once we approve it.
      </PageHeader>
      <div className="space-y-6">
        {products.map(({ handle, title }) => (
          <form key={handle} action="/api/reviews" method="post" className="card space-y-4">
            <h2 className="font-display text-2xl uppercase">{title}</h2>
            {done === handle ? <p role="status" className="text-sm font-bold">✓ Thanks! We&apos;ll show it once approved.</p> : null}
            <input type="hidden" name="order" value={order} />
            <input type="hidden" name="t" value={t} />
            <input type="hidden" name="handle" value={handle} />
            <label className="block">
              <span className="field-label">Rating</span>
              <select name="rating" required defaultValue="5" className="field">
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {"★".repeat(n)} ({n}/5)
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="field-label">Name (shown publicly)</span>
              <input name="name" required maxLength={60} className="field" />
            </label>
            <label className="block">
              <span className="field-label">Review (optional)</span>
              <textarea name="comment" maxLength={1000} rows={4} className="field" />
            </label>
            <button type="submit" className="btn w-full">Send review</button>
          </form>
        ))}
      </div>
    </section>
  );
}
