import { redirect } from "next/navigation";

// unfinish/error (callbacks Midtrans) → satu route finish; status order
// tetap ditampilkan dari backend di /payment/finish (PRD §C.10).
export default async function PaymentUnfinishPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  redirect(
    sp.order_id
      ? `/payment/finish?order_id=${encodeURIComponent(sp.order_id)}`
      : "/payment/finish",
  );
}