"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/lib/cart";
import { useAddresses, useCreateAddress } from "@/lib/addresses";
import { useCheckout } from "@/lib/orders";
import { ApiError } from "@/lib/api";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { AddressForm } from "@/components/address/address-form";

function formatPrice(price: number): string {
  return new Intl.NumberFormat("id-ID").format(price);
}

// Checkout semua item is_available (tanpa seleksi parsial, issue #25).
// Nilai finansial hanya dari backend (PRD §C.8) — total = cart.total.
export function CheckoutModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const { data: cart } = useCart();
  // Alamat hanya di-fetch saat modal terbuka (enabled gating, pola
  // useCart/useWishlist) — tidak membebani halaman /cart.
  const { data: addresses } = useAddresses({ enabled: open });
  const createAddress = useCreateAddress();
  const checkout = useCheckout();

  const [addressId, setAddressId] = useState<string>("");
  const addressSubmitRef = useRef<() => void>(() => {});

  const availableItems =
    cart?.items.filter((i) => i.is_available) ?? [];
  const addressList = addresses ?? [];
  const defaultAddress = addressList.find((a) => a.is_default) ?? addressList[0];

  function doCheckout(targetAddressId: string) {
    checkout.mutate(
      {
        cartItemIds: availableItems.map((i) => i.id),
        addressId: targetAddressId,
      },
      {
        onSuccess: (res) => {
          onClose();
          // Handoff ke halaman Payment (Fase 5 T3): redirect_url dari
          // response checkout; payment null → halaman tampilkan state
          // informatif. Status order TIDAK diubah di frontend (PRD §C.10).
          router.push(
            `/payment?order_id=${encodeURIComponent(res.order_id)}&redirect_url=${encodeURIComponent(res.payment?.redirect_url ?? "")}`,
          );
        },
        onError: (err) => {
          if (err instanceof ApiError) {
            const name = err.message.split(" is ")[0];
            const messages: Record<string, string> = {
              CART_EMPTY: "Keranjang kosong.",
              INVALID_ADDRESS: "Alamat tidak valid. Coba pilih alamat lain.",
              PRODUCT_OUT_OF_STOCK: `"${name}" stok habis. Hapus item dari keranjang atau tunggu restok.`,
              PRODUCT_INACTIVE: `"${name}" tidak tersedia lagi. Hapus item dari keranjang.`,
            };
            const msg = messages[err.code];
            if (msg) {
              toast.error(msg);
              return;
            }
          }
          toast.error("Checkout gagal. Coba lagi.");
        },
      },
    );
  }

  // Dipanggil AddressForm saat user belum punya alamat: simpan alamat
  // (pertama → default) lalu langsung checkout dengan id-nya.
  async function handleCreateAddress(
    input: Parameters<typeof createAddress.mutateAsync>[0],
  ) {
    const created = await createAddress.mutateAsync({
      ...input,
      is_default: true,
    });
    doCheckout(created.id);
    return created;
  }

  function handlePay() {
    if (availableItems.length === 0) return;
    if (addressList.length === 0) {
      // Belum ada alamat → submit form alamat → onCreate → save + checkout.
      addressSubmitRef.current();
      return;
    }
    const selected = addressId || defaultAddress?.id;
    if (selected) doCheckout(selected);
  }

  const selectedAddressId = addressId || defaultAddress?.id;

  return (
    <Modal open={open} onClose={onClose} title="Checkout">
      <div className="flex flex-col gap-6">
        {/* Ringkasan order — item tersedia + total dari backend */}
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-taupe-dark">
            Ringkasan pesanan
          </h3>
          <ul className="mt-3 flex flex-col gap-2">
            {availableItems.map((item) => (
              <li
                key={item.id}
                className="flex items-baseline justify-between gap-4 text-[15px]"
              >
                <span className="text-ink">
                  {item.name}{" "}
                  <span className="text-taupe-dark">× {item.quantity}</span>
                </span>
                <span className="font-mono tabular-nums text-ink">
                  Rp {formatPrice(item.subtotal)}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-baseline justify-between gap-4 border-t border-dashed border-taupe pt-3">
            <span className="text-[15px] text-taupe-dark">Total</span>
            {/* Total dari backend (GET /cart), bukan hitungan frontend (PRD §C.8) */}
            <span className="font-mono text-2xl font-semibold tabular-nums text-ink">
              Rp {formatPrice(cart?.total ?? 0)}
            </span>
          </div>
        </div>

        {/* Alamat: dropdown bila ada, form inline + auto-save bila belum ada */}
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-taupe-dark">
            Alamat pengiriman
          </h3>
          {addressList.length > 0 ? (
            <label className="mt-3 flex flex-col gap-2">
              <select
                value={selectedAddressId ?? ""}
                onChange={(e) => setAddressId(e.target.value)}
                className="min-h-11 w-full border border-taupe bg-transparent px-3 py-2 text-[15px] text-ink focus:border-ink focus:outline-none"
              >
                {addressList.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label ?? a.recipient_name} — {a.city}, {a.province}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <div className="mt-3">
              <AddressForm
                editing={null}
                onDone={() => {}}
                onCreate={handleCreateAddress}
                onUpdate={async () => {}}
                initialIsDefault
                hideCancel
                hideSubmit
                silent
                submitRef={addressSubmitRef}
              />
            </div>
          )}
        </div>

        <Button
          type="button"
          onClick={handlePay}
          disabled={
            checkout.isPending ||
            createAddress.isPending ||
            availableItems.length === 0 ||
            (addressList.length > 0 && !selectedAddressId)
          }
          className="w-full"
        >
          {checkout.isPending || createAddress.isPending ? "Memproses…" : "Bayar"}
        </Button>
      </div>
    </Modal>
  );
}