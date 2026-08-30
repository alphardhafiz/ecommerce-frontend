"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOrders, type OrderDetail } from "@/lib/orders";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";

function formatPrice(price: number): string {
  return new Intl.NumberFormat("id-ID").format(price);
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function OrderCard({ order }: { order: OrderDetail }) {
  return (
    <li>
      <Link
        href={`/orders/${order.id}`}
        className="block border border-taupe bg-paper-raised p-5 transition-colors hover:border-stamp focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-sm text-taupe-dark">
              #{order.id.slice(0, 8)}
            </p>
            <p className="mt-1 text-sm text-taupe-dark">
              {formatDate(order.created_at)}
            </p>
          </div>
          <StatusBadge status={order.status} />
        </div>
        <div className="mt-3 border-t border-dashed border-taupe pt-3">
          <p className="text-sm text-taupe-dark">
            {order.items.length} item
          </p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink">
            Rp {formatPrice(order.total_amount)}
          </p>
        </div>
      </Link>
    </li>
  );
}

// Halaman Order History (PRD §J): list order + status badge. Total & item
// dari backend (PRD §C.8); pagination di URL query (PRD §K).
export function OrderList({ initialPage }: { initialPage: number }) {
  const router = useRouter();
  const { data, isLoading, isError, refetch } = useOrders(initialPage);

  const page = data?.meta.page ?? initialPage;
  const totalPages = data?.meta.total_pages ?? 1;

  function updatePage(next: number) {
    router.replace(next > 1 ? `/orders?page=${next}` : "/orders");
  }

  return (
    <section className="mx-auto w-full max-w-3xl px-6 py-12 md:px-16">
      <h1 className="font-display text-[32px] leading-[1.15] text-ink">
        Riwayat Pesanan
      </h1>
      <p className="mt-2 text-[15px] text-taupe-dark">
        Pesanan yang pernah Anda buat.
      </p>

      <div className="mt-8">
        {isLoading && (
          <div className="flex flex-col gap-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-32 w-full" />
            ))}
          </div>
        )}

        {isError && (
          <ErrorState
            message="Gagal memuat pesanan."
            onRetry={() => void refetch()}
          />
        )}

        {data && data.data.length === 0 && (
          <EmptyState
            title="Belum ada pesanan"
            description="Mulai belanja — pesanan Anda akan muncul di sini."
            actionLabel="Jelajahi produk"
            onAction={() => router.push("/products")}
          />
        )}

        {data && data.data.length > 0 && (
          <ul className="flex flex-col gap-4">
            {data.data.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </ul>
        )}

        {totalPages > 1 && (
          <nav
            className="mt-8 flex items-center justify-center gap-4"
            aria-label="Paginasi"
          >
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => updatePage(page - 1)}
              className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-ink hover:text-paper disabled:pointer-events-none disabled:opacity-40"
            >
              Sebelumnya
            </button>
            <span className="text-sm text-taupe-dark">
              Halaman {page} dari {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => updatePage(page + 1)}
              className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-ink hover:text-paper disabled:pointer-events-none disabled:opacity-40"
            >
              Berikutnya
            </button>
          </nav>
        )}
      </div>
    </section>
  );
}