import { ProductsAdmin } from "@/components/admin/products";
import type { AdminProductQuery } from "@/lib/admin-products";

export const metadata = { title: "Product Management" };

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const page = Number(params.page);
  const query: AdminProductQuery = {
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
    search: typeof params.search === "string" ? params.search : undefined,
    category_id: typeof params.category_id === "string" ? params.category_id : undefined,
    status: params.status === "active" || params.status === "inactive" ? params.status : undefined,
  };
  return <ProductsAdmin query={query} />;
}
