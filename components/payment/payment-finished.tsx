"use client";

import Link from "next/link";
import { useOrderDetail } from "@/lib/orders";
import { useAuth } from "@/contexts/auth";
import { ErrorState } from "@/components/ui/states";

// Mapping status order → judul & pesan. Status dari backend (GET /orders/:id),
// bukan dari query URL yang dibawa Midtrans (PRD §C.10).
function statusInfo(status: string): { title: string; message: string } {
  switch (status) {
    case "PAID":
    case "PROCESSING":
    case "SHIPPED":
    case "COMPLETED":
      return {
        title: "Pembayaran berhasil",
        message: "Pesanan Anda sedang diproses. Pantau statusnya di riwayat order.",
      };
    case "PENDING":
      return {
        title: "Menunggu pembayaran",
        message: "Pembayaran belum selesai. Selesaikan pembayaran Anda.",
      };
    case "EXPIRED":
      return {
        title: "Pembayaran kedaluwarsa",
        message: "Waktu pembayaran telah habis. Silakan buat pesanan baru.",
      };
    case "CANCELLED":
      return {
        title: "Pesanan dibatalkan",
        message: "Pesanan ini telah dibatalkan.",
      };
    default:
      return {
        title: "Status tidak diketahui",
        message: "Status pesanan tidak dikenali. Periksa kembali di riwayat order.",
      };
  }
}

export function PaymentFinished({ orderId }: { orderId: string }) {
  const { status } = useAuth();
  // Query hanya jalan setelah auth siap (anonymous → token tak ada → 401
  // UNAUTHORIZED yang tidak memicu silent refresh).
  const { data: order, isLoading, isError, refetch } = useOrderDetail(orderId, {
    enabled: orderId !== "" && status === "authenticated",
  });

  if (!orderId) {
    return (
      <section className="mx-auto w-full max-w-xl px-6 py-16 text-center md:px-16">
        <h1 className="font-display text-[32px] leading-[1.15] text-ink">
          Status tidak ditemukan
        </h1>
        <p className="mt-4 text-[15px] text-taupe-dark">
          ID pesanan tidak disertakan pada URL.
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex items-center justify-center rounded-sm bg-stamp px-5 py-3 text-[15px] font-semibold text-paper transition-colors hover:bg-stamp-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp"
        >
          Kembali ke beranda
        </Link>
      </section>
    );
  }

  if (status === "anonymous") {
    return (
      <section className="mx-auto w-full max-w-xl px-6 py-16 text-center md:px-16">
        <h1 className="font-display text-[32px] leading-[1.15] text-ink">
          Gagal memuat status pesanan
        </h1>
        <p className="mt-4 text-[15px] text-taupe-dark">
          Masuk untuk melihat status pesanan Anda.
        </p>
        <Link
          href={`/login?redirect=${encodeURIComponent(
            `/payment/finish?order_id=${orderId}`,
          )}`}
          className="mt-8 inline-flex items-center justify-center rounded-sm bg-stamp px-5 py-3 text-[15px] font-semibold text-paper transition-colors hover:bg-stamp-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp"
        >
          Masuk
        </Link>
      </section>
    );
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4">
        <div
          aria-hidden
          className="h-10 w-10 animate-spin rounded-full border-2 border-taupe border-t-ink motion-reduce:animate-none"
        />
        <p className="text-[15px] text-taupe-dark">Memeriksa status pesanan…</p>
      </div>
    );
  }

  if (isError || !order) {
    return (
      <section className="mx-auto w-full max-w-xl px-6 py-16 text-center md:px-16">
        <ErrorState
          message="Gagal memuat status pesanan."
          onRetry={() => void refetch()}
        />
        <Link
          href="/"
          className="mt-8 inline-flex items-center justify-center rounded-sm bg-stamp px-5 py-3 text-[15px] font-semibold text-paper transition-colors hover:bg-stamp-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp"
        >
          Kembali ke beranda
        </Link>
      </section>
    );
  }

  const info = statusInfo(order.status);

  return (
    <section className="mx-auto w-full max-w-xl px-6 py-16 text-center md:px-16">
      <h1 className="font-display text-[32px] leading-[1.15] text-ink">
        {info.title}
      </h1>
      <p className="mt-4 text-[15px] text-taupe-dark">{info.message}</p>
      <p className="mt-2 font-mono text-sm text-taupe-dark">
        Pesanan #{order.id.slice(0, 8)}
      </p>
      <Link
        href="/orders"
        className="mt-8 inline-flex items-center justify-center rounded-sm bg-stamp px-5 py-3 text-[15px] font-semibold text-paper transition-colors hover:bg-stamp-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp"
      >
        Lihat riwayat pesanan
      </Link>
      <p className="mt-3 text-sm text-taupe-dark">
        <Link href="/" className="underline-offset-2 hover:underline">
          Kembali ke beranda
        </Link>
      </p>
    </section>
  );
}