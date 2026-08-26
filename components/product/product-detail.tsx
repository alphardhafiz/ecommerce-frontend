"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useProductDetail } from "@/lib/products";
import { useAddToCart } from "@/lib/cart";
import { useAddToWishlist, useRemoveFromWishlist, useWishlist } from "@/lib/wishlist";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/contexts/auth";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { ErrorState, Skeleton } from "@/components/ui/states";

function formatPrice(price: number): string {
  return new Intl.NumberFormat("id-ID").format(price);
}

export function ProductDetail({ productId }: { productId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const { user } = useAuth();
  const { data: product, isLoading, isError, refetch } = useProductDetail(productId);
  const addToCart = useAddToCart();
  const addToWishlist = useAddToWishlist();
  const removeFromWishlist = useRemoveFromWishlist();
  // Keanggotaan wishlist ditentukan dari query wishlist (source of truth
  // backend, PRD §C.5) — hanya dipanggil saat login.
  const { data: wishlist } = useWishlist({ enabled: !!user });
  const [activeImage, setActiveImage] = useState(0);

  if (isLoading) {
    return (
      <section className="mx-auto w-full max-w-7xl px-6 py-12 md:px-16">
        <div className="grid gap-10 md:grid-cols-2">
          <Skeleton className="aspect-square" />
          <div className="flex flex-col gap-4">
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-6 w-24" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        </div>
      </section>
    );
  }

  if (isError || !product) {
    return (
      <section className="mx-auto w-full max-w-7xl px-6 py-12 md:px-16">
        <ErrorState
          message="Produk tidak ditemukan atau gagal dimuat."
          onRetry={() => void refetch()}
        />
      </section>
    );
  }

  const soldOut = !product.in_stock;
  const images = product.images;
  const mainImage = images[activeImage] ?? images[0];
  // ponytail: const lokal agar narrowing tipe product bertahan di dalam
  // function declaration (hoisting me-reset narrowing variabel luar).
  const pid = product.id;
  // Guard !!user: query wishlist disabled saat anonim tapi data cache lama
  // masih ada — tanpa guard, tombol tetap "Di wishlist" setelah logout.
  const inWishlist =
    !!user && (wishlist?.some((i) => i.product_id === pid) ?? false);

  function handleCart() {
    if (!user) {
      router.push(`/login?redirect=${encodeURIComponent(pathname)}`);
      return;
    }
    addToCart.mutate(
      { productId: pid, quantity: 1 },
      {
        onSuccess: () => toast.success("Ditambahkan ke keranjang."),
        onError: (err) => {
          if (err instanceof ApiError && err.code === "NOT_FOUND") {
            toast.error("Produk tidak tersedia.");
          } else {
            toast.error("Gagal menambah ke keranjang. Coba lagi.");
          }
        },
      },
    );
  }

  function handleWishlist() {
    if (!user) {
      router.push(`/login?redirect=${encodeURIComponent(pathname)}`);
      return;
    }
    if (inWishlist) {
      removeFromWishlist.mutate(pid, {
        onSuccess: () => toast.success("Dihapus dari wishlist."),
        onError: () => toast.error("Gagal menghapus dari wishlist. Coba lagi."),
      });
      return;
    }
    addToWishlist.mutate(pid, {
      onSuccess: () => toast.success("Ditambahkan ke wishlist."),
      onError: (err) => {
        if (err instanceof ApiError && err.code === "PRODUCT_ALREADY_IN_WISHLIST") {
          toast.info("Sudah ada di wishlist.");
        } else {
          toast.error("Gagal menambah ke wishlist. Coba lagi.");
        }
      },
    });
  }

  return (
    <section className="mx-auto w-full max-w-7xl px-6 py-12 md:px-16">
      <div className="grid gap-10 md:grid-cols-2">
        <div>
          <div className="aspect-square overflow-hidden border border-taupe bg-paper-raised">
            {/* host remote (Supabase/Unsplash) tak ada di remotePatterns */}
            {mainImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={mainImage.url}
                alt={product.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full bg-taupe/30" />
            )}
          </div>
          {images.length > 1 && (
            <div className="mt-3 flex gap-2" aria-label="Galeri produk">
              {images.map((img, i) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImage(i)}
                  aria-label={`Gambar ${i + 1}`}
                  aria-pressed={i === activeImage}
                  className={`h-16 w-16 overflow-hidden border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp ${
                    i === activeImage ? "border-stamp" : "border-taupe"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col">
          {product.category && (
            <p className="text-xs uppercase tracking-wide text-taupe-dark">
              {product.category.name}
            </p>
          )}
          <h1 className="mt-2 font-display text-3xl leading-[1.15] text-ink">
            {product.name}
          </h1>
          <p className="mt-3 font-mono text-2xl font-semibold tabular-nums text-ink">
            Rp {formatPrice(product.price)}
          </p>
          <p className={`mt-1 text-sm ${soldOut ? "text-error" : "text-taupe-dark"}`}>
            {soldOut ? "Habis" : `Stok tersedia (${product.stock})`}
          </p>

          {product.description && (
            <p className="mt-6 text-[15px] leading-relaxed text-ink">
              {product.description}
            </p>
          )}

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button
              type="button"
              onClick={handleCart}
              disabled={soldOut || addToCart.isPending}
              className="sm:flex-1"
            >
              {soldOut ? "Stok habis" : "Tambah ke keranjang"}
            </Button>
            <Button
              type="button"
              variant={inWishlist ? "saved" : "secondary"}
              onClick={handleWishlist}
              disabled={addToWishlist.isPending || removeFromWishlist.isPending}
              aria-pressed={inWishlist}
              aria-label={inWishlist ? "Hapus dari wishlist" : "Tambahkan ke wishlist"}
              className="sm:flex-1"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill={inWishlist ? "currentColor" : "none"}
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="mr-2"
              >
                <path d="M12 21C8 17.5 4 14 4 9.5A4.5 4.5 0 0 1 12 6.5a4.5 4.5 0 0 1 8 3C20 14 16 17.5 12 21z" />
              </svg>
              {inWishlist ? "Di wishlist" : "Wishlist"}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}