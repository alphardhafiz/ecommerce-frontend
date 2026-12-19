import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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

// Payload GET /orders/:id (PRD §J Order Detail). Dipakai halaman
// /payment/finish untuk menampilkan status otoritatif (PRD §C.10).
// `payment` hanya untuk order PENDING (token "bayar sekarang", backend #51);
// null untuk status lain — token tidak pernah bocor.
export type OrderDetail = {
  id: string;
  status: string;
  total_amount: number;
  recipient_name: string;
  phone: string;
  shipping_address: string;
  expired_at: string | null;
  created_at: string;
  payment: { snap_token?: string; redirect_url?: string } | null;
  items: {
    id: string;
    product_id: string;
    product_name: string;
    price: number;
    quantity: number;
    subtotal: number;
  }[];
};

async function fetchOrderDetail(id: string): Promise<OrderDetail> {
  return api.get<OrderDetail>(`/api/orders/${id}`);
}

export function useOrderDetail(id: string, options?: { enabled?: boolean }) {
  // retry: 0 — 403/404 (bukan milik user / tidak ada) tidak perlu diulang.
  return useQuery({
    queryKey: ["order", id],
    queryFn: () => fetchOrderDetail(id),
    // enabled: dipanggil setelah auth siap (query tanpa token → 401
    // UNAUTHORIZED yang tidak memicu silent refresh).
    enabled: options?.enabled ?? id !== "",
    retry: 0,
  });
}

// Response GET /orders (PRD §J Order History) — payload order sama dengan
// OrderDetail; meta untuk pagination.
export type OrdersResponse = {
  data: OrderDetail[];
  meta: { page: number; limit: number; total: number; total_pages: number };
};

async function fetchOrders(page: number): Promise<OrdersResponse> {
  return api.getRaw<OrdersResponse>(`/api/orders?page=${page}&limit=10`);
}

export function useOrders(page: number) {
  // retry: 1 — satu kali ulang untuk error jaringan sesaat; error lainnya
  // langsung tampil (ErrorState + Coba lagi).
  return useQuery({
    queryKey: ["orders", page],
    queryFn: () => fetchOrders(page),
    retry: 1,
  });
}

export type OrderStatus = "PENDING" | "PAID" | "PROCESSING" | "SHIPPED" | "COMPLETED" | "CANCELLED" | "EXPIRED";

export function useAdminOrders(page: number, status: OrderStatus | "") {
  const params = new URLSearchParams({ page: String(page), limit: "12" });
  if (status) params.set("status", status);
  return useQuery({
    queryKey: ["admin-orders", page, status],
    queryFn: () => api.getRaw<OrdersResponse>(`/api/admin/orders?${params}`),
    retry: 1,
  });
}

export function useUpdateOrderStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: OrderStatus }) =>
      api.patch<null>(`/api/admin/orders/${id}/status`, { status }),
    onSuccess: (_data, variables) => Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-orders"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] }),
      queryClient.invalidateQueries({ queryKey: ["orders"] }),
      queryClient.invalidateQueries({ queryKey: ["order", variables.id] }),
    ]),
  });
}

// Cancel order PENDING (PRD §C.9). 409 ORDER_CANNOT_BE_CANCELLED bila status
// sudah bukan PENDING — ditangani pemanggil via ApiError.
export function useCancelOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (orderId: string) =>
      api.post(`/api/orders/${orderId}/cancel`),
    onSuccess: (_data, orderId) => {
      queryClient.invalidateQueries({ queryKey: ["order", orderId] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}
