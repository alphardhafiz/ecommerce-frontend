import { RequireAuth } from "@/components/auth/guard";
import { OrderDetail } from "@/components/orders/order-detail";

export const metadata = { title: "Detail Pesanan" };

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <RequireAuth>
      <OrderDetail orderId={id} />
    </RequireAuth>
  );
}