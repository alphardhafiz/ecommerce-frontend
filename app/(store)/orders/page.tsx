import { RequireAuth } from "@/components/auth/guard";
import { OrderList } from "@/components/orders/order-list";

export const metadata = { title: "Riwayat Pesanan" };

function toNumber(v: string | undefined): number | undefined {
  const n = v ? Number(v) : undefined;
  return n !== undefined && Number.isFinite(n) ? n : undefined;
}

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;

  return (
    <RequireAuth>
      <OrderList initialPage={toNumber(sp.page) ?? 1} />
    </RequireAuth>
  );
}