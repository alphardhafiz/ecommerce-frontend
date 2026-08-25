import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

// Payload GET /wishlist (PRD §C.5): status produk terkini untuk indikator UI.
// Catatan: server tidak mengirim gambar produk — grid memakai placeholder.
export type WishlistItem = {
  product_id: string;
  product_name: string;
  price: number;
  stock: number;
  in_stock: boolean;
  is_active: boolean;
  primary_image: string | null;
  added_at: string;
};

async function fetchWishlist(): Promise<WishlistItem[]> {
  return api.get<WishlistItem[]>("/api/wishlist");
}

export function useWishlist(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ["wishlist"],
    queryFn: fetchWishlist,
    enabled: options?.enabled,
  });
}

export function useAddToWishlist() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (productId: string) =>
      api.post("/api/wishlist", { product_id: productId }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["wishlist"] }),
  });
}

export function useRemoveFromWishlist() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (productId: string) =>
      api.delete(`/api/wishlist/${productId}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["wishlist"] }),
  });
}