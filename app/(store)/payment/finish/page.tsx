import { PaymentFinished } from "@/components/payment/payment-finished";

export default async function PaymentFinishPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;

  return <PaymentFinished orderId={sp.order_id ?? ""} />;
}