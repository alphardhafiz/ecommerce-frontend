"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { hardRedirect } from "@/lib/navigation";
import { Button } from "@/components/ui/button";

// Halaman Payment (PRD §J): redirect ke Midtrans Snap. Redirect hanya UX —
// status order tidak pernah diubah dari frontend (PRD §C.10).
// redirect_url kosong → payment server Fase 6 belum tersedia → state
// informatif (order tetap PENDING, pantau di riwayat order).
export function PaymentRedirect({
  orderId,
  redirectUrl,
  // ponytail: injectable untuk test (jsdom tanpa navigasi; jest.mock
  // path "@/..." tidak didukung next/jest).
  redirect = hardRedirect,
}: {
  orderId: string;
  redirectUrl: string;
  redirect?: (url: string) => void;
}) {
  const [attempt, setAttempt] = useState(0);
  const url = decodeURIComponent(redirectUrl);
  const invalid = url !== "" && !url.startsWith("http");

  useEffect(() => {
    if (invalid || url === "") return;
    redirect(url);
  }, [url, invalid, attempt, redirect]);

  if (url === "") {
    return (
      <section className="mx-auto w-full max-w-xl px-6 py-16 text-center md:px-16">
        <h1 className="font-display text-[32px] leading-[1.15] text-ink">
          Menunggu pembayaran
        </h1>
        <p className="mt-4 text-[15px] text-taupe-dark">
          Pesanan #{orderId} berhasil dibuat. Pembayaran belum tersedia saat
          ini — pantau statusnya di riwayat order.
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

  if (invalid) {
    return (
      <section className="mx-auto w-full max-w-xl px-6 py-16 text-center md:px-16">
        <h1 className="font-display text-[32px] leading-[1.15] text-ink">
          Pembayaran gagal dimuat
        </h1>
        <p className="mt-4 text-[15px] text-error">
          Tautan pembayaran tidak valid.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Button type="button" variant="secondary" onClick={() => setAttempt((a) => a + 1)}>
            Coba lagi
          </Button>
          <Link
            href="/"
            className={`inline-flex items-center justify-center rounded-sm bg-stamp px-5 py-3 text-[15px] font-semibold text-paper transition-colors hover:bg-stamp-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp`}
          >
            Kembali ke beranda
          </Link>
        </div>
      </section>
    );
  }

  // Full-page spinner saat menunggu redirect ke Midtrans (PRD §J).
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4">
      <div
        aria-hidden
        className="h-10 w-10 animate-spin rounded-full border-2 border-taupe border-t-ink motion-reduce:animate-none"
      />
      <p className="text-[15px] text-taupe-dark">Mengarahkan ke pembayaran…</p>
    </div>
  );
}