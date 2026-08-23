"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  buildProductQueryString,
  useCategories,
  useProducts,
  type ProductQuery,
} from "@/lib/products";
import { ProductCard } from "./product-card";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";

const SORTS = [
  { value: "", label: "Terbaru" },
  { value: "price_asc", label: "Harga termurah" },
  { value: "price_desc", label: "Harga termahal" },
  { value: "name_asc", label: "Nama A–Z" },
];

export function ProductListing({ initialParams }: { initialParams: ProductQuery }) {
  const router = useRouter();
  const categories = useCategories();
  const products = useProducts(initialParams);

  // Harga range: state lokal, diterapkan eksplisit ke URL (PRD §K).
  const [minPrice, setMinPrice] = useState(initialParams.min_price ?? "");
  const [maxPrice, setMaxPrice] = useState(initialParams.max_price ?? "");

  const page = initialParams.page ?? 1;
  const totalPages = products.data?.meta.total_pages ?? 1;

  function updateUrl(changes: Partial<ProductQuery>) {
    const next = { ...initialParams, ...changes };
    const qs = buildProductQueryString(next);
    router.replace(qs ? `/products${qs}` : "/products");
  }

  const filterInputClass =
    "min-h-11 w-full border-b border-taupe bg-transparent px-1 py-2 text-[15px] text-ink transition-colors placeholder:text-taupe-dark focus:border-ink focus:border-b-2 focus:outline-none";

  return (
    <section className="mx-auto w-full max-w-7xl px-6 py-12 md:px-16">
      <h1 className="font-display text-[32px] leading-[1.15] text-ink">
        Katalog
      </h1>
      <p className="mt-2 text-[15px] text-taupe-dark">
        {initialParams.search
          ? `Hasil pencarian untuk "${initialParams.search}"`
          : "Alat tulis kertas & kayu."}
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[220px_1fr]">
        {/* Filter sidebar */}
        <aside className="flex flex-col gap-6" aria-label="Filter produk">
          <div className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-taupe-dark">
              Kategori
            </h2>
            <div className="flex flex-col items-start gap-1">
              <button
                type="button"
                onClick={() => updateUrl({ category_id: undefined, page: undefined })}
                aria-pressed={!initialParams.category_id}
                className={`text-[15px] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp ${
                  !initialParams.category_id ? "font-semibold text-ink" : "text-taupe-dark"
                }`}
              >
                Semua
              </button>
              {categories.isLoading && <Skeleton className="h-5 w-32" />}
              {categories.isError && (
                <div className="flex flex-col gap-1">
                  <p className="text-sm text-error">Kategori gagal dimuat.</p>
                  <button
                    type="button"
                    onClick={() => void categories.refetch()}
                    className="self-start text-sm font-medium text-ink underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp"
                  >
                    Coba lagi
                  </button>
                </div>
              )}
              {categories.data?.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => updateUrl({ category_id: c.id, page: undefined })}
                  aria-pressed={initialParams.category_id === c.id}
                  className={`text-[15px] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp ${
                    initialParams.category_id === c.id
                      ? "font-semibold text-ink"
                      : "text-taupe-dark"
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-taupe-dark">
              Harga
            </h2>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                placeholder="Min"
                aria-label="Harga minimum"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                className={filterInputClass}
              />
              <span className="text-taupe-dark">–</span>
              <input
                type="number"
                min={0}
                placeholder="Maks"
                aria-label="Harga maksimum"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                className={filterInputClass}
              />
            </div>
            <button
              type="button"
              onClick={() =>
                updateUrl({
                  min_price: minPrice || undefined,
                  max_price: maxPrice || undefined,
                  page: undefined,
                })
              }
              className="mt-1 self-start text-sm font-medium text-ink underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp"
            >
              Terapkan
            </button>
          </div>

          <label className="flex items-center gap-2 text-[15px] text-ink">
            <input
              type="checkbox"
              checked={initialParams.in_stock === "true"}
              onChange={(e) =>
                updateUrl({
                  in_stock: e.target.checked ? "true" : undefined,
                  page: undefined,
                })
              }
              className="h-4 w-4 accent-stamp"
            />
            Hanya stok tersedia
          </label>
        </aside>

        {/* Hasil */}
        <div>
          <div className="mb-4 flex items-center justify-between gap-4">
            <p className="text-sm text-taupe-dark" aria-live="polite">
              {products.data
                ? `${products.data.meta.total} produk`
                : "Memuat…"}
            </p>
            <label className="flex items-center gap-2 text-sm text-taupe-dark">
              Urutkan
              <select
                value={initialParams.sort ?? ""}
                onChange={(e) => updateUrl({ sort: e.target.value, page: undefined })}
                className={filterInputClass}
              >
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {products.isLoading && (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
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

          {products.data?.data.length === 0 && (
            <EmptyState
              title="Tidak ada produk yang cocok"
              description="Coba ubah filter atau kata kunci pencarian."
              actionLabel="Hapus filter"
              onAction={() => router.replace("/products")}
            />
          )}

          {products.data && products.data.data.length > 0 && (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
              {products.data.data.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <nav
              className="mt-8 flex items-center justify-center gap-4"
              aria-label="Paginasi"
            >
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => updateUrl({ page: page - 1 })}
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
                onClick={() => updateUrl({ page: page + 1 })}
                className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-ink hover:text-paper disabled:pointer-events-none disabled:opacity-40"
              >
                Berikutnya
              </button>
            </nav>
          )}
        </div>
      </div>
    </section>
  );
}