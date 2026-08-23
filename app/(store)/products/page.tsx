import { ProductListing } from "@/components/product/product-listing";
import type { ProductQuery } from "@/lib/products";

function toNumber(v: string | undefined): number | undefined {
  const n = v ? Number(v) : undefined;
  return n !== undefined && Number.isFinite(n) ? n : undefined;
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;

  // URL query string = sumber kebenaran (PRD §K).
  const params: ProductQuery = {
    page: toNumber(sp.page),
    category_id: sp.category_id,
    search: sp.search,
    sort: sp.sort,
    min_price: sp.min_price,
    max_price: sp.max_price,
    in_stock: sp.in_stock,
  };

  return <ProductListing initialParams={params} />;
}