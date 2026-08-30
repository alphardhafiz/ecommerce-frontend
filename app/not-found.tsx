"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// 404 pintar: route tak dikenal di bawah /admin tampil dengan gaya admin
// (link ke dashboard); sisanya gaya storefront. Segment not-found admin
// tidak dipakai untuk route yang sama sekali tidak ada, jadi ditangani di
// sini (usePathname).
export default function NotFound() {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");

  return (
    <section className="mx-auto w-full max-w-xl px-6 py-16 text-center md:px-16">
      <p className="font-mono text-sm text-taupe-dark">404</p>
      <h1 className="mt-2 font-display text-[32px] leading-[1.15] text-ink">
        Halaman tidak ditemukan
      </h1>
      <p className="mt-4 text-[15px] text-taupe-dark">
        {isAdmin
          ? "Alamat yang Anda buka tidak ada di area admin."
          : "Alamat yang Anda buka tidak ada atau telah dipindahkan."}
      </p>
      <Link
        href={isAdmin ? "/admin/dashboard" : "/"}
        className={`mt-8 inline-flex items-center justify-center rounded-sm px-5 py-3 text-[15px] font-semibold text-paper transition-colors hover:bg-stamp-dark focus-visible:outline-2 focus-visible:outline-offset-2 ${
          isAdmin
            ? "bg-ledger hover:bg-ink focus-visible:outline-ledger"
            : "bg-stamp focus-visible:outline-stamp"
        }`}
      >
        {isAdmin ? "Kembali ke dashboard" : "Kembali ke beranda"}
      </Link>
    </section>
  );
}