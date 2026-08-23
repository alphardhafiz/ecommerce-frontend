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

async function fetchCategories(): Promise<Category[]> {
  return api.get<Category[]>("/categories");
}

async function fetchFeaturedProducts(): Promise<ProductSummary[]> {
  return api.get<ProductSummary[]>("/products?limit=8&sort=newest");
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