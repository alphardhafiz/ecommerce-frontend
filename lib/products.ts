import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export type Category = { id: string; name: string; slug: string };

export type ProductSummary = {
  id: string;
  name: string;
  price: number;
  stock: number;
  primary_image: string | null;
  category: { id: string; name: string } | null;
};

export type ProductMeta = {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
};

export type ProductListResponse = {
  data: ProductSummary[];
  meta: ProductMeta;
};

// State listing seluruhnya dari URL (PRD §K) — query string adalah
// sumber kebenaran tunggal.
export type ProductQuery = {
  page?: number;
  category_id?: string;
  search?: string;
  sort?: string;
  min_price?: string;
  max_price?: string;
  in_stock?: string;
};

// Normalisasi ke query string: buang value kosong & page=1 (URL bersih).
export function buildProductQueryString(query: ProductQuery): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === "") continue;
    if (key === "page" && value === 1) continue;
    qs.set(key, String(value));
  }
  const s = qs.toString();
  return s ? `?${s}` : "";
}

async function fetchCategories(): Promise<Category[]> {
  return api.get<Category[]>("/api/categories");
}

async function fetchFeaturedProducts(): Promise<ProductSummary[]> {
  return api.get<ProductSummary[]>("/api/products?limit=8&sort=newest");
}

async function fetchProducts(query: ProductQuery): Promise<ProductListResponse> {
  // limit=8 agar pagination terlihat dengan stok katalog kecil (12 item saat ini).
  const qs = buildProductQueryString(query).slice(1); // tanpa "?"
  return api.getRaw<ProductListResponse>(
    `/api/products?limit=8${qs ? `&${qs}` : ""}`,
  );
}

export function useCategories() {
  return useQuery({ queryKey: ["categories"], queryFn: fetchCategories });
}

export function useFeaturedProducts() {
  return useQuery({
    queryKey: ["featured-products"],
    queryFn: fetchFeaturedProducts,
  });
}

export function useProducts(query: ProductQuery) {
  return useQuery({
    queryKey: ["products", query],
    queryFn: () => fetchProducts(query),
  });
}