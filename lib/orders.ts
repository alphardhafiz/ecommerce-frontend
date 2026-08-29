import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

// Response POST /orders/checkout (PRD §C.9). payment masih null — integrasi
// Midtrans di Fase 6 server; halaman Payment (T3) menyusul.
export type CheckoutResult = {
  order_id: string;
  total_amount: number;
  status: string;
  payment: { snap_token?: string; redirect_url?: string } | null;
};

export function useCheckout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      cartItemIds,
      addressId,
    }: {
      cartItemIds: string[];
      addressId: string;
    }) =>
      api.post<CheckoutResult>("/api/orders/checkout", {
        cart_item_ids: cartItemIds,
        address_id: addressId,
      }),
    // Item yang di-checkout dihapus dari cart oleh server → refresh.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["cart"] }),
  });
}