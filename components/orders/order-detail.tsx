"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOrderDetail, useCancelOrder } from "@/lib/orders";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/contexts/auth";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { StatusBadge, STATUS_LABELS } from "@/components/ui/status-badge";
import { ErrorState, Skeleton } from "@/components/ui/states";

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

// Alur status progresif; CANCELLED/EXPIRED terminal — tampilkan status +
// catatan, bukan alur.
const FLOW = ["PENDING", "PAID", "PROCESSING", "SHIPPED", "COMPLETED"];

const TERMINAL_NOTES: Record<string, string> = {
  CANCELLED: "Pesanan ini dibatalkan.",
  EXPIRED: "Waktu pembayaran telah habis dan stok produk dikembalikan.",
};

// Timeline vertikal bergaya item struk (DESIGN §4 signature #3), bukan
// progress bar horizontal. Status terminal (CANCELLED/EXPIRED) mendapat
// tampilan khusus agar card status tidak kosong. Untuk PENDING tampilkan
// tenggat pembayaran (expired_at dari backend, PRD §C.10).
function StatusTimeline({
  status,
  expiredAt,
}: {
  status: string;
  expiredAt: string | null;
}) {
  const idx = FLOW.indexOf(status);

  if (idx === -1) {
    return (
      <div className="flex flex-col gap-2">
        <p className="font-semibold text-ink">
          {STATUS_LABELS[status] ?? status}
        </p>
        <p className="text-[15px] text-taupe-dark">
          {TERMINAL_NOTES[status] ?? ""}
        </p>
      </div>
    );
  }

  return (
    <>
      <ol className="flex flex-col gap-3">
        {FLOW.map((s, i) => {
          const done = i <= idx;
          const current = i === idx;
          return (
            <li key={s} className="flex items-center gap-3">
              <span
                aria-hidden
                className={`h-3 w-3 rounded-full border-2 ${
                  current
                    ? "border-stamp bg-stamp"
                    : done
                      ? "border-ledger bg-ledger"
                      : "border-taupe"
                }`}
              />
              <span
                className={`text-[15px] ${
                  current
                    ? "font-semibold text-ink"
                    : done
                      ? "text-ink"
                      : "text-taupe-dark"
                }`}
              >
                {STATUS_LABELS[s]}
              </span>
            </li>
          );
        })}
      </ol>
      {status === "PENDING" && expiredAt && (
        <p className="mt-4 border-t border-dashed border-taupe pt-3 text-sm text-taupe-dark">
          Batasi pembayaran: {formatDate(expiredAt)}
        </p>
      )}
    </>
  );
}

export function OrderDetail({ orderId }: { orderId: string }) {
  const { status: authStatus } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const { data: order, isLoading, isError, refetch } = useOrderDetail(orderId, {
    // Query setelah auth siap (query tanpa token → 401 UNAUTHORIZED).
    enabled: authStatus === "authenticated",
  });
  const cancelOrder = useCancelOrder();
  const [confirmOpen, setConfirmOpen] = useState(false);

  function handleCancel() {
    cancelOrder.mutate(orderId, {
      onSuccess: () => {
        setConfirmOpen(false);
        toast.success("Pesanan dibatalkan.");
      },
      onError: (err) => {
        setConfirmOpen(false);
        if (err instanceof ApiError && err.code === "ORDER_CANNOT_BE_CANCELLED") {
          toast.error("Pesanan tidak bisa dibatalkan — status sudah berubah.");
        } else {
          toast.error("Gagal membatalkan pesanan. Coba lagi.");
        }
      },
    });
  }

  if (isLoading || authStatus === "loading") {
    // authStatus loading → jangan render error `!order` (flash) sebelum
    // query berjalan; skeleton sampai status auth & data pasti.
    return (
      <section className="mx-auto w-full max-w-3xl px-6 py-12 md:px-16">
        <div className="flex flex-col gap-4">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </section>
    );
  }

  if (isError || !order) {
    return (
      <section className="mx-auto w-full max-w-3xl px-6 py-12 md:px-16">
        <ErrorState
          message="Order tidak ditemukan atau gagal dimuat."
          onRetry={() => void refetch()}
        />
        <div className="mt-6 text-center">
          <Link
            href="/orders"
            className="text-sm font-medium text-ink underline-offset-2 hover:underline"
          >
            Kembali ke riwayat pesanan
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-3xl px-6 py-12 md:px-16">
      <Link
        href="/orders"
        className="text-sm font-medium text-ink underline-offset-2 hover:underline"
      >
        ← Riwayat pesanan
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-sm text-taupe-dark">
            #{order.id.slice(0, 8)}
          </p>
          <h1 className="mt-1 font-display text-[32px] leading-[1.15] text-ink">
            Detail Pesanan
          </h1>
          <p className="mt-1 text-sm text-taupe-dark">
            {formatDate(order.created_at)}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </div>

      <div className="mt-8 grid gap-8 md:grid-cols-2">
        {/* Status timeline */}
        <div className="rounded-sm border border-taupe bg-paper-raised p-6">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-taupe-dark">
            Status
          </h2>
          <div className="mt-4">
            <StatusTimeline status={order.status} expiredAt={order.expired_at} />
          </div>
        </div>

        {/* Item + total */}
        <div className="rounded-sm border border-taupe bg-paper-raised p-6">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-taupe-dark">
            Item
          </h2>
          <ul className="mt-4 flex flex-col gap-3">
            {order.items.map((item) => (
              <li
                key={item.id}
                className="flex items-baseline justify-between gap-4 text-[15px]"
              >
                <span className="text-ink">
                  {item.product_name}{" "}
                  <span className="text-taupe-dark">× {item.quantity}</span>
                </span>
                <span className="font-mono tabular-nums text-ink">
                  Rp {formatPrice(item.subtotal)}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-dashed border-taupe pt-4">
            <span className="text-[15px] text-taupe-dark">Total</span>
            {/* Nilai finansial dari backend (PRD §C.8) */}
            <span className="font-mono text-2xl font-semibold tabular-nums text-ink">
              Rp {formatPrice(order.total_amount)}
            </span>
          </div>
        </div>
      </div>

      {/* Alamat pengiriman */}
      <div className="mt-8 rounded-sm border border-taupe bg-paper-raised p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-taupe-dark">
          Alamat pengiriman
        </h2>
        <div className="mt-4 text-[15px] text-ink">
          <p className="font-medium">{order.recipient_name}</p>
          <p className="mt-0.5 text-taupe-dark">{order.phone}</p>
          <p className="mt-2">{order.shipping_address}</p>
        </div>
      </div>

      {order.status === "PENDING" && (
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          {/* Bayar sekarang: token dari backend (#51); tanpa token, tombol
              tidak tampil — fallback info "menunggu pembayaran" (PRD §C.10). */}
          {order.payment?.redirect_url && (
            <Button
              type="button"
              onClick={() =>
                router.push(
                  `/payment?order_id=${encodeURIComponent(order.id)}&redirect_url=${encodeURIComponent(order.payment!.redirect_url!)}`,
                )
              }
            >
              Bayar sekarang
            </Button>
          )}
          <Button
            type="button"
            variant="secondary"
            onClick={() => setConfirmOpen(true)}
            disabled={cancelOrder.isPending}
          >
            Batalkan pesanan
          </Button>
        </div>
      )}

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Batalkan pesanan?"
      >
        <p className="text-[15px] text-ink">
          Pesanan akan dibatalkan dan stok produk dikembalikan.
        </p>
        <div className="mt-6 flex gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setConfirmOpen(false)}
            disabled={cancelOrder.isPending}
            className="flex-1 sm:flex-none"
          >
            Batal
          </Button>
          <Button
            type="button"
            onClick={handleCancel}
            disabled={cancelOrder.isPending}
            className="flex-1 sm:flex-none"
          >
            {cancelOrder.isPending ? "Membatalkan…" : "Batalkan pesanan"}
          </Button>
        </div>
      </Modal>
    </section>
  );
}