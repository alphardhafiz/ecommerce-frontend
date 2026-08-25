"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useWishlist, useRemoveFromWishlist, type WishlistItem } from "@/lib/wishlist";
import { useToast } from "@/components/ui/toast";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";

function formatPrice(price: number): string {
  return new Intl.NumberFormat("id-ID").format(price);
}

function WishlistCard({
  item,
  onRemove,
  removing,
}: {
  item: WishlistItem;
  onRemove: () => void;
  removing: boolean;
}) {
  // Indikator status produk (PRD §C.5): tidak aktif / habis / stok.
  const status = !item.is_active
    ? { text: "Tidak aktif", className: "text-error" }
    : !item.in_stock
      ? { text: "Habis", className: "text-error" }
      : { text: `Stok ${item.stock}`, className: "text-taupe-dark" };

  return (
    <article className="relative border border-taupe bg-paper-raised p-3">
      <span
        aria-hidden
        className="absolute -translate-x-0.5 -translate-y-0.5 h-3 w-3 rounded-full border border-taupe bg-paper"
      />
      <button
        type="button"
        onClick={onRemove}
        disabled={removing}
        aria-label={`Hapus ${item.product_name} dari wishlist`}
        className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-sm border border-taupe bg-paper text-taupe-dark transition-colors hover:bg-ink hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp disabled:opacity-40"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>

      <Link
        href={`/products/${item.product_id}`}
        className="group block transition-colors hover:border-stamp focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp"
      >
        <div className="flex aspect-square items-center justify-center overflow-hidden bg-taupe/30">
          {item.primary_image ? (
            // ponytail: plain <img> — host remote (Supabase) tak ada di
            // next/image remotePatterns (sama dengan ProductCard).
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.primary_image}
              alt={item.product_name}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="font-display text-5xl text-taupe-dark">
              {item.product_name.charAt(0)}
            </span>
          )}
        </div>
        <div className="mt-3 border-t border-dashed border-taupe pt-3">
          <h3 className="text-[15px] font-semibold leading-snug text-ink">
            {item.product_name}
          </h3>
          <p className="mt-1 font-mono text-[15px] font-semibold tabular-nums text-ink">
            Rp {formatPrice(item.price)}
          </p>
          <p className={`mt-1 text-xs ${status.className}`}>{status.text}</p>
        </div>
      </Link>
    </article>
  );
}

export function WishlistGrid() {
  const router = useRouter();
  const toast = useToast();
  const { data: items, isLoading, isError, refetch } = useWishlist();
  const remove = useRemoveFromWishlist();

  function handleRemove(item: WishlistItem) {
    remove.mutate(item.product_id, {
      onSuccess: () => toast.success("Dihapus dari wishlist."),
      onError: () => toast.error("Gagal menghapus dari wishlist. Coba lagi."),
    });
  }

  return (
    <section className="mx-auto w-full max-w-7xl px-6 py-12 md:px-16">
      <h1 className="font-display text-[32px] leading-[1.15] text-ink">
        Wishlist
      </h1>
      <p className="mt-2 text-[15px] text-taupe-dark">
        Produk yang Anda simpan untuk nanti.
      </p>

      {isLoading && (
        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="aspect-3/4" />
          ))}
        </div>
      )}

      {isError && (
        <ErrorState
          message="Gagal memuat wishlist."
          onRetry={() => void refetch()}
        />
      )}

      {items && items.length === 0 && (
        <EmptyState
          title="Wishlist kosong"
          description="Simpan produk yang Anda suka dengan menekan tombol Wishlist di halaman produk."
          actionLabel="Jelajahi produk"
          onAction={() => router.push("/products")}
        />
      )}

      {items && items.length > 0 && (
        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {items.map((item) => (
            <WishlistCard
              key={item.product_id}
              item={item}
              removing={
                remove.isPending && remove.variables === item.product_id
              }
              onRemove={() => handleRemove(item)}
            />
          ))}
        </div>
      )}
    </section>
  );
}