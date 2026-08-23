"use client";

import Link from "next/link";
import { useCategories, useFeaturedProducts } from "@/lib/products";
import { ProductCard } from "@/components/product/product-card";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";

export default function Home() {
  const categories = useCategories();
  const products = useFeaturedProducts();
  // Hero: foto produk unggulan yang masih tersedia (bukan yang stok habis).
  const heroImage = products.data?.find((p) => p.stock > 0)?.primary_image;

  return (
    <>
      <section className="mx-auto w-full max-w-7xl px-6 pt-16 md:px-16">
        <div className="flex flex-col gap-10 md:flex-row md:items-center">
          <div className="max-w-xl flex-1">
            <h1 className="font-display text-5xl leading-[1.1] text-ink">
              Alat tulis dari kertas &amp; kayu.
            </h1>
            <p className="mt-4 max-w-md text-[15px] text-taupe-dark">
              Notebook jahit tangan, pensil kayu, dan perlengkapan meja —
              dikemas seperti katalog harga fisik.
            </p>
            <div className="mt-8">
              <Link href="/products" className={buttonClasses("primary")}>
                Lihat katalog
              </Link>
            </div>
          </div>
          {heroImage && (
            <div className="flex-1">
              {/* ponytail: host remote (Supabase/Unsplash) tak ada di remotePatterns */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={heroImage}
                alt="Produk unggulan"
                className="aspect-[4/3] w-full border border-taupe object-cover"
              />
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 pt-16 md:px-16">
        <h2 className="font-display text-[32px] leading-[1.15] text-ink">
          Kategori
        </h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {categories.isLoading && <Skeleton className="h-10 w-32" />}
          {categories.isError && (
            <div className="flex items-center gap-3">
              <p className="text-sm text-error">Kategori gagal dimuat.</p>
              <button
                type="button"
                onClick={() => void categories.refetch()}
                className="text-sm font-medium text-ink underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp"
              >
                Coba lagi
              </button>
            </div>
          )}
          {categories.data?.map((c) => (
            <Link
              key={c.id}
              href={`/products?category_id=${c.id}`}
              className="rounded-sm border border-taupe px-4 py-2 text-sm text-ink transition-colors hover:border-stamp hover:text-stamp focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp"
            >
              {c.name}
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-6 py-16 md:px-16">
        <h2 className="font-display text-[32px] leading-[1.15] text-ink">
          Produk pilihan
        </h2>
        <div className="mt-6">
          {products.isLoading && (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="aspect-[3/4]" />
              ))}
            </div>
          )}
          {products.isError && (
            <ErrorState
              message="Gagal memuat produk."
              onRetry={() => void products.refetch()}
            />
          )}
          {products.data?.length === 0 && (
            <EmptyState
              title="Belum ada produk"
              description="Produk akan segera hadir."
            />
          )}
          {products.data && products.data.length > 0 && (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
              {products.data.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}