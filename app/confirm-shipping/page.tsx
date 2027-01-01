import PageHeader from "components/page-header";
import { reviewsApi, verifyReviewToken } from "lib/reviews";
import { notFound } from "next/navigation";

export const metadata = { title: "Confirm shipping", robots: { index: false } };

export default async function ConfirmShippingPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string; t?: string; error?: string }>;
}) {
  const { order = "", t = "", error } = await searchParams;
  if (!order || !verifyReviewToken(order, t, "ship")) notFound();
  const res = await reviewsApi(
    `orders?id=eq.${encodeURIComponent(order)}&select=status,shipping_confirmed_at`,
  );
  if (!res.ok) throw new Error("Could not load the order");
  const [row] = await res.json();
  if (!row) notFound();

  return (
    <section className="mx-auto max-w-xl px-4 pb-20">
      <PageHeader
        eyebrow={`Order ${order}`}
        title={
          <>
            Ready to <span className="text-outline">ship?</span>
          </>
        }
      />
      {row.status === "cancelled" ? (
        <p className="card font-bold">This order was cancelled. Reply to our email if that looks wrong.</p>
      ) : row.shipping_confirmed_at ? (
        <p role="status" className="card font-bold">
          ✓ Thanks! We&apos;ll go ahead with shipping your order.
        </p>
      ) : (
        <form action="/api/confirm-shipping" method="post" className="card space-y-5">
          <input type="hidden" name="order" value={order} />
          <input type="hidden" name="t" value={t} />
          <label className="flex items-start gap-3 font-medium">
            <input type="checkbox" name="ok" required className="mt-1 h-5 w-5 shrink-0" />
            I&apos;ve seen the photos and I&apos;m happy for you to ship my order.
          </label>
          {error ? (
            <p role="alert" className="text-sm font-bold">Could not save that. Please try again.</p>
          ) : null}
          <button type="submit" className="btn w-full">Ship it</button>
        </form>
      )}
    </section>
  );
}
