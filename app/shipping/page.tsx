import Footer from "components/layout/footer";
import PageHeader from "components/page-header";

export const metadata = {
  title: "Shipping",
  description: "Yarn it orders are made by hand and shipped across India with Delhivery.",
};

export default function ShippingPage() {
  return (
    <>
      <div className="mx-auto max-w-xl px-4 pb-20">
        <PageHeader
          eyebrow="Shipping"
          title={
            <>
              On its <span className="text-outline">way</span>
            </>
          }
        >
          We ship across India with Delhivery.
        </PageHeader>
        <div className="card space-y-4 leading-7">
          <p>
            Every piece is made to order, so we crochet it first and ship it once
            it is ready.
          </p>
          <p>
            Paid half at checkout? We email you a link for the rest when your
            piece is made, and ship it after that payment.
          </p>
        </div>
      </div>
      <Footer />
    </>
  );
}
