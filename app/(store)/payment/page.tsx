import { PaymentRedirect } from "@/components/payment/payment-redirect";

export default async function PaymentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;

  return (
    <PaymentRedirect
      orderId={sp.order_id ?? ""}
      redirectUrl={sp.redirect_url ?? ""}
    />
  );
}