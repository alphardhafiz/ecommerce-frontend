"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCart,
  useUpdateCartQuantity,
  useRemoveCartItem,
  type CartItem,
} from "@/lib/cart";
import { ApiError } from "@/lib/api";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { CheckoutModal } from "./checkout-modal";

function formatPrice(price: number): string {
  return new Intl.NumberFormat("id-ID").format(price);
}

const stepperClass =
  "flex h-9 w-9 items-center justify-center border border-ink text-ink transition-colors hover:bg-ink hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp disabled:pointer-events-none disabled:opacity-40";

function CartRow({
  item,
  onQuantity,
  onRemove,
  updating,
  removing,
}: {
  item: CartItem;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
  updating: boolean;
  removing: boolean;
}) {
  return (
    <li className="flex flex-col gap-3 border-b border-taupe py-4 last:border-b-0 sm:flex-row sm:items-center sm:gap-6">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <div className="h-16 w-16 shrink-0 overflow-hidden border border-taupe bg-taupe/30">
          {item.primary_image ? (
            // ponytail: plain <img> — host remote (Supabase) tak ada di
            // next/image remotePatterns (sama dengan wishlist/ProductCard).
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.primary_image}
              alt={item.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center font-display text-xl text-taupe-dark">
              {item.name.charAt(0)}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Link
              href={`/products/${item.product_id}`}
              className="text-[15px] font-semibold text-ink underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp"
            >
              {item.name}
            </Link>
            {!item.is_available && (
              <span className="rounded-sm border border-error px-2 py-0.5 text-xs text-error">
                Tidak tersedia
              </span>
            )}
          </div>
          <p className="mt-1 font-mono text-[15px] tabular-nums text-ink">
            Rp {formatPrice(item.price)} × {item.quantity}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div
          className="flex items-center gap-2"
          role="group"
          aria-label={`Ubah jumlah ${item.name}`}
        >
          <button
            type="button"
            aria-label={`Kurangi jumlah ${item.name}`}
            disabled={item.quantity <= 1 || updating || removing || !item.is_available}
            onClick={() => onQuantity(item.quantity - 1)}
            className={stepperClass}
          >
            −
          </button>
          <span
            className="w-8 text-center text-[15px] tabular-nums text-ink"
            aria-live="polite"
          >
            {item.quantity}
          </span>
          <button
            type="button"
            aria-label={`Tambah jumlah ${item.name}`}
            disabled={updating || removing || !item.is_available}
            onClick={() => onQuantity(item.quantity + 1)}
            className={stepperClass}
          >
            +
          </button>
        </div>

        <p className="w-28 text-right font-mono text-[15px] font-semibold tabular-nums text-ink">
          Rp {formatPrice(item.subtotal)}
        </p>

        <button
          type="button"
          aria-label={`Hapus ${item.name} dari keranjang`}
          disabled={removing}
          onClick={onRemove}
          className="flex h-9 w-9 items-center justify-center rounded-sm text-taupe-dark transition-colors hover:bg-ink hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp disabled:opacity-40"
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
      </div>
    </li>
  );
}

export function CartList() {
  const router = useRouter();
  const toast = useToast();
  const { data: cart, isLoading, isError, refetch } = useCart();
  const updateQty = useUpdateCartQuantity();
  const removeItem = useRemoveCartItem();
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const hasUnavailable = cart?.items.some((i) => !i.is_available) ?? false;
  const availableCount =
    cart?.items.filter((i) => i.is_available).length ?? 0;

  function handleQuantity(item: CartItem, quantity: number) {
    updateQty.mutate(
      { itemId: item.id, quantity },
      {
        onSuccess: () => toast.success("Jumlah diperbarui."),
        onError: (err) => {
          // Stock soft-validation backend (PRD §C.6) → pesan jelas.
          if (err instanceof ApiError && err.code === "VALIDATION_ERROR") {
            toast.error("Kuantitas melebihi stok tersedia.");
          } else {
            toast.error("Gagal memperbarui jumlah. Coba lagi.");
          }
        },
      },
    );
  }

  function handleRemove(item: CartItem) {
    removeItem.mutate(item.id, {
      onSuccess: () => toast.success("Dihapus dari keranjang."),
      onError: () => toast.error("Gagal menghapus item. Coba lagi."),
    });
  }

  const busyItem = updateQty.variables?.itemId ?? removeItem.variables;

  return (
    <section className="mx-auto w-full max-w-7xl px-6 py-12 md:px-16">
      <h1 className="font-display text-[32px] leading-[1.15] text-ink">
        Keranjang
      </h1>
      <p className="mt-2 text-[15px] text-taupe-dark">
        Tinjau belanjaan Anda sebelum checkout.
      </p>

      {isLoading && (
        <div className="mt-8 flex flex-col gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      )}

      {isError && (
        <ErrorState
          message="Gagal memuat keranjang."
          onRetry={() => void refetch()}
        />
      )}

      {cart && cart.items.length === 0 && (
        <EmptyState
          title="Keranjang kosong"
          description="Tambahkan produk favorit Anda ke keranjang."
          actionLabel="Jelajahi produk"
          onAction={() => router.push("/products")}
        />
      )}

      {cart && cart.items.length > 0 && (
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
          <ul aria-label="Daftar belanja">
            {cart.items.map((item) => (
              <CartRow
                key={item.id}
                item={item}
                updating={updateQty.isPending && busyItem === item.id}
                removing={removeItem.isPending && busyItem === item.id}
                onQuantity={(q) => handleQuantity(item, q)}
                onRemove={() => handleRemove(item)}
              />
            ))}
          </ul>

          <aside className="h-fit rounded-sm border border-taupe bg-paper-raised p-6">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-taupe-dark">
              Ringkasan
            </h2>
            <div className="mt-4 flex items-baseline justify-between gap-4">
              <span className="text-[15px] text-taupe-dark">Subtotal</span>
              {/* Nilai finansial dari backend, bukan hitungan frontend (PRD §C.8) */}
              <span className="font-mono text-2xl font-semibold tabular-nums text-ink">
                Rp {formatPrice(cart.total)}
              </span>
            </div>
            {hasUnavailable && (
              <p className="mt-3 text-xs text-error">
                Item tidak tersedia tidak dihitung dalam subtotal.
              </p>
            )}
            <Button
              type="button"
              onClick={() => setCheckoutOpen(true)}
              disabled={availableCount === 0}
              className="mt-6 w-full"
            >
              Checkout
            </Button>
          </aside>
        </div>
      )}

      <CheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
      />
    </section>
  );
}