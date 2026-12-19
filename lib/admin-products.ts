import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, api } from "@/lib/api";
import type { ProductDetail, ProductMeta, ProductSummary } from "@/lib/products";

export type AdminProduct = ProductSummary & { is_active: boolean };
export type AdminProductQuery = {
  page?: number;
  search?: string;
  category_id?: string;
  status?: "active" | "inactive";
};
export type ProductInput = {
  name: string;
  description: string | null;
  price: number;
  stock: number;
  category_id: string;
};

const path = "/api/admin/products";

export function useAdminProducts(query: AdminProductQuery) {
  const params = new URLSearchParams({ page: String(query.page ?? 1), limit: "12" });
  if (query.search) params.set("search", query.search);
  if (query.category_id) params.set("category_id", query.category_id);
  if (query.status) params.set("status", query.status);
  return useQuery({
    queryKey: ["admin-products", query],
    queryFn: () => api.getRaw<{ data: AdminProduct[]; meta: ProductMeta }>(`${path}?${params}`),
  });
}

export function useAdminProduct(id: string) {
  return useQuery({
    queryKey: ["admin-product", id],
    queryFn: () => api.get<ProductDetail>(`${path}/${id}`),
    retry: false,
  });
}

type ProductAction =
  | { type: "create"; input: ProductInput }
  | { type: "update"; id: string; input: ProductInput }
  | { type: "status"; id: string; active: boolean }
  | { type: "delete"; id: string }
  | { type: "upload"; id: string; file: File }
  | { type: "delete-image"; id: string; imageId: string }
  | { type: "reorder-images"; id: string; imageIds: string[] };

export function useProductMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (action: ProductAction): Promise<{ id: string } | ProductDetail["images"] | null> => {
      switch (action.type) {
        case "create":
          return api.post<{ id: string }>(path, action.input);
        case "update":
          return api.put<{ id: string }>(`${path}/${action.id}`, action.input);
        case "status":
          return api.patch<{ id: string }>(`${path}/${action.id}/status`, { is_active: action.active });
        case "delete":
          return api.delete<null>(`${path}/${action.id}`);
        case "upload": {
          const body = new FormData();
          body.append("image", action.file);
          return api.post<{ id: string }>(`${path}/${action.id}/images`, body);
        }
        case "delete-image":
          return api.delete<null>(`${path}/${action.id}/images/${action.imageId}`);
        case "reorder-images":
          return api.put<ProductDetail["images"]>(`${path}/${action.id}/images/order`, { image_ids: action.imageIds });
      }
    },
    onSuccess: async (result, action) => {
      if (action.type === "reorder-images" && Array.isArray(result)) {
        client.setQueryData<ProductDetail>(["admin-product", action.id], product =>
          product ? { ...product, images: result } : product,
        );
      }
      const id = "id" in action ? action.id : undefined;
      await Promise.all([
        client.invalidateQueries({ queryKey: ["admin-products"] }),
        client.invalidateQueries({ queryKey: ["products"] }),
        client.invalidateQueries({ queryKey: ["featured-products"] }),
        client.invalidateQueries({ queryKey: ["admin-dashboard"] }),
        ...(["upload", "delete-image", "reorder-images"].includes(action.type) ? [
          client.invalidateQueries({ queryKey: ["cart"] }),
          client.invalidateQueries({ queryKey: ["wishlist"] }),
        ] : []),
        ...(id ? [
          client.invalidateQueries({
            queryKey: ["admin-product", id],
            // Image confirmation temporarily unmounts the detail query.
            // Refresh it before the image manager is shown again.
            refetchType: action.type === "delete-image" ? "all" : "active",
          }),
          client.invalidateQueries({ queryKey: ["product", id] }),
        ] : []),
      ]);
    },
    onError: async (error, action) => {
      if (action.type === "reorder-images" && error instanceof ApiError && error.code === "IMAGE_ORDER_CONFLICT") {
        await Promise.all([
          client.invalidateQueries({ queryKey: ["admin-product", action.id] }),
          client.invalidateQueries({ queryKey: ["admin-products"] }),
        ]);
      }
    },
  });
}
