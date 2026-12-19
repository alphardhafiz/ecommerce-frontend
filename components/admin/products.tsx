"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAdminProducts, useAdminProduct, useProductMutation, type AdminProduct, type AdminProductQuery, type ProductInput } from "@/lib/admin-products";
import { useCategories } from "@/lib/products";
import { ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { ProductForm, adminFieldClass, adminPrimaryClass } from "./product-form";
import { ProductImages, type ReorderResult } from "./product-images";
import { tableAction } from "./table-action";

type Dialog =
  | { type: "create" }
  | { type: "edit" | "images"; id: string }
  | { type: "status" | "delete"; product: AdminProduct };

const actionClass = "min-h-11 px-2 text-sm font-medium text-ledger underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ledger disabled:opacity-40";

function ProductEditor({ id, mode, pending, dragging, onDraggingChange, onSave, onUpload, onDeleteImage, onReorder, onClose }: {
  id: string;
  mode: "edit" | "images";
  pending: boolean;
  dragging: boolean;
  onDraggingChange: (dragging: boolean) => void;
  onReorder: (ids: string[]) => Promise<ReorderResult>;
  onSave: (input: ProductInput) => Promise<void>;
  onUpload: (file: File) => Promise<boolean>;
  onDeleteImage: (id: string) => void;
  onClose: () => void;
}) {
  const detail = useAdminProduct(id);
  const categories = useCategories();
  if (detail.isLoading || (mode === "edit" && categories.isLoading)) return <Skeleton className="h-40 w-full" />;
  if (detail.isError || !detail.data) return <ErrorState message="Gagal memuat detail produk." onRetry={() => void detail.refetch()} />;
  if (mode === "images") return <ProductImages product={detail.data} pending={pending} dragging={dragging} onDraggingChange={onDraggingChange} onUpload={onUpload} onDelete={onDeleteImage} onReorder={onReorder} />;
  if (categories.isError) return <ErrorState message="Gagal memuat kategori." onRetry={() => void categories.refetch()} />;
  return <ProductForm product={detail.data} categories={categories.data ?? []} onSave={onSave} onClose={onClose} />;
}

export function ProductsAdmin({ query }: { query: AdminProductQuery }) {
  const router = useRouter();
  const toast = useToast();
  const products = useAdminProducts(query);
  const categories = useCategories();
  const mutation = useProductMutation();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [imageToDelete, setImageToDelete] = useState<string | null>(null);
  const [imageDragging, setImageDragging] = useState(false);
  const page = query.page ?? 1;
  const totalPages = products.data?.meta.total_pages ?? 0;

  function updateQuery(changes: Partial<AdminProductQuery>) {
    const next = { ...query, ...changes };
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(next)) {
      if (value && !(key === "page" && value === 1)) params.set(key, String(value));
    }
    router.replace(params.size ? `/admin/products?${params}` : "/admin/products");
  }

  function close() {
    if (mutation.isPending || imageDragging) return;
    setImageToDelete(null);
    setDialog(null);
  }

  async function save(input: ProductInput) {
    if (mutation.isPending || !dialog) return;
    try {
      if (dialog.type === "create") {
        const created = await mutation.mutateAsync({ type: "create", input });
        toast.success("Produk ditambahkan.");
        setDialog(created && !Array.isArray(created) ? { type: "images", id: created.id } : null);
      } else if (dialog.type === "edit") {
        await mutation.mutateAsync({ type: "update", id: dialog.id, input });
        toast.success("Produk diperbarui.");
        setDialog(null);
      }
    } catch (error) {
      toast.error("Gagal menyimpan produk. Coba lagi.");
      throw error;
    }
  }

  async function upload(file: File) {
    if (dialog?.type !== "images" || mutation.isPending) return false;
    try {
      await mutation.mutateAsync({ type: "upload", id: dialog.id, file });
      toast.success("Gambar diunggah.");
      return true;
    } catch (error) {
      toast.error(error instanceof ApiError && error.code === "STORAGE_UPLOAD_FAILED"
        ? "Penyimpanan gambar gagal. Produk tetap tersimpan. Coba unggah lagi."
        : "Gagal mengunggah gambar. Coba lagi.");
      return false;
    }
  }

  async function reorder(imageIds: string[]): Promise<ReorderResult> {
    if (dialog?.type !== "images" || mutation.isPending) return "failed";
    try {
      await mutation.mutateAsync({ type: "reorder-images", id: dialog.id, imageIds });
      toast.success("Urutan gambar disimpan.");
      return "saved";
    } catch (error) {
      return error instanceof ApiError && error.code === "IMAGE_ORDER_CONFLICT" ? "conflict" : "failed";
    }
  }

  async function confirm() {
    if (!dialog || mutation.isPending) return;
    try {
      if (dialog.type === "images" && imageToDelete) {
        await mutation.mutateAsync({ type: "delete-image", id: dialog.id, imageId: imageToDelete });
        setImageToDelete(null);
        toast.success("Gambar dihapus.");
        return;
      }
      if (dialog.type !== "delete" && dialog.type !== "status") return;
      const { product } = dialog;
      if (dialog.type === "delete") {
        await mutation.mutateAsync({ type: "delete", id: product.id });
        toast.success("Produk dihapus.");
      } else {
        await mutation.mutateAsync({ type: "status", id: product.id, active: !product.is_active });
        toast.success(product.is_active ? "Produk dinonaktifkan." : "Produk diaktifkan.");
      }
      if (page > 1 && products.data?.data.length === 1 && (dialog.type === "delete" || query.status)) {
        updateQuery({ page: page - 1 });
      }
      setDialog(null);
    } catch {
      toast.error("Gagal melakukan perubahan. Coba lagi.");
    }
  }

  const confirming = dialog?.type === "status" || dialog?.type === "delete" || !!imageToDelete;
  const confirmationLabel = dialog?.type === "status" && !dialog.product.is_active ? "Aktifkan" : dialog?.type === "status" ? "Nonaktifkan" : "Hapus";
  const title = confirming ? `${confirmationLabel} ${imageToDelete ? "gambar" : "produk"}?` : dialog?.type === "create" ? "Tambah produk" : dialog?.type === "edit" ? "Edit produk" : "Gambar produk";

  return (
    <section className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl text-ink">Produk</h1>
        <Button className={adminPrimaryClass} onClick={() => setDialog({ type: "create" })}>Tambah produk</Button>
      </div>

      <div className="mt-6 flex flex-wrap items-end gap-3">
        <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
          event.preventDefault();
          const search = String(new FormData(event.currentTarget).get("search") ?? "").trim();
          updateQuery({ search, page: 1 });
        }}>
          <div className="flex flex-col gap-1 text-sm font-medium">
            <label htmlFor="product-search">Cari produk</label>
            <input id="product-search" name="search" type="search" defaultValue={query.search ?? ""} key={query.search ?? ""} placeholder="Nama atau deskripsi" className={adminFieldClass} />
          </div>
          <Button variant="secondary" type="submit">Cari</Button>
        </form>
        <div className="flex flex-col gap-1 text-sm font-medium">
          <label htmlFor="product-category-filter">Kategori</label>
          <select id="product-category-filter" className={adminFieldClass} value={query.category_id ?? ""} disabled={categories.isLoading || categories.isError} onChange={event => updateQuery({ category_id: event.target.value, page: 1 })}>
            <option value="">Semua kategori</option>
            {categories.data?.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1 text-sm font-medium">
          <label htmlFor="product-status-filter">Status</label>
          <select id="product-status-filter" className={adminFieldClass} value={query.status ?? ""} onChange={event => updateQuery({ status: event.target.value as AdminProductQuery["status"], page: 1 })}>
            <option value="">Semua status</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
          </select>
        </div>
      </div>
      {categories.isError && <button className={actionClass} onClick={() => void categories.refetch()}>Kategori gagal dimuat. Coba lagi.</button>}

      <div className="mt-6">
        {products.isLoading && <div role="status" aria-label="Memuat produk" className="space-y-2">{Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-14 w-full" />)}</div>}
        {products.isError && <ErrorState message="Gagal memuat produk." onRetry={() => void products.refetch()} />}
        {!products.isError && products.data?.data.length === 0 && <EmptyState title="Belum ada produk" description="Tambahkan produk atau ubah filter pencarian." />}
        {!products.isError && !!products.data?.data.length && (
          <div className="overflow-x-auto rounded-sm border border-taupe bg-paper-raised">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-taupe text-xs uppercase tracking-wider text-taupe-dark">
                  <th scope="col" className="px-4 py-3">Produk</th>
                  <th scope="col" className="px-4 py-3">Kategori</th>
                  <th scope="col" className="px-4 py-3 text-right">Harga</th>
                  <th scope="col" className="px-4 py-3 text-right">Stok</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {products.data.data.map(product => (
                  <tr key={product.id} className="border-b border-taupe last:border-b-0">
                    <td className="px-4 py-3">
                      <div className="flex min-w-40 items-center gap-3">
                        {product.primary_image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={product.primary_image} alt="" className="size-12 shrink-0 rounded-sm object-cover" />
                        ) : <span aria-hidden className="size-12 shrink-0 rounded-sm bg-taupe/30" />}
                        <span className="font-medium">{product.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">{product.category?.name ?? "—"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums">Rp {new Intl.NumberFormat("id-ID").format(product.price)}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{product.stock}</td>
                    <td className="px-4 py-3"><Badge color={product.is_active ? "ledger" : "error"}>{product.is_active ? "Aktif" : "Nonaktif"}</Badge></td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        <button className={tableAction.neutral} aria-label={`Edit ${product.name}`} onClick={() => setDialog({ type: "edit", id: product.id })}>Edit</button>
                        <button className={tableAction.neutral} aria-label={`Gambar ${product.name}`} onClick={() => setDialog({ type: "images", id: product.id })}>Gambar</button>
                        <button className={product.is_active ? tableAction.danger : tableAction.primary} aria-label={`${product.is_active ? "Nonaktifkan" : "Aktifkan"} ${product.name}`} onClick={() => setDialog({ type: "status", product })}>{product.is_active ? "Nonaktifkan" : "Aktifkan"}</button>
                        <button className={tableAction.danger} aria-label={`Hapus ${product.name}`} onClick={() => setDialog({ type: "delete", product })}>Hapus</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!products.isError && products.data && (totalPages > 1 || page > 1) && (
          <nav aria-label="Paginasi" className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <span className="font-mono text-sm text-taupe-dark">Halaman {page} dari {Math.max(1, totalPages)} · {products.data.meta.total} produk</span>
            <div className="flex gap-2">
              <Button variant="secondary" disabled={page <= 1} onClick={() => updateQuery({ page: Math.max(1, Math.min(page - 1, totalPages)) })}>Sebelumnya</Button>
              <Button variant="secondary" disabled={page >= totalPages} onClick={() => updateQuery({ page: page + 1 })}>Berikutnya</Button>
            </div>
          </nav>
        )}
      </div>

      <Modal open={!!dialog} onClose={close} title={title}>
        {confirming ? (
          <>
            <p className="text-sm text-ink">{imageToDelete ? "Gambar ini akan dihapus dari produk." : dialog && "product" in dialog ? `${confirmationLabel} produk “${dialog.product.name}”?` : ""}</p>
            <div className="mt-6 flex gap-3">
              <Button variant="secondary" disabled={mutation.isPending} onClick={() => imageToDelete ? setImageToDelete(null) : close()}>Batal</Button>
              <Button className={adminPrimaryClass} disabled={mutation.isPending} onClick={() => void confirm()}>{mutation.isPending ? "Memproses…" : confirmationLabel}</Button>
            </div>
          </>
        ) : dialog?.type === "create" ? (
          categories.isLoading ? <Skeleton className="h-40 w-full" /> : categories.isError ? <ErrorState message="Gagal memuat kategori." onRetry={() => void categories.refetch()} /> : <ProductForm categories={categories.data ?? []} onSave={save} onClose={close} />
        ) : dialog?.type === "edit" || dialog?.type === "images" ? (
          <ProductEditor key={`${dialog.type}-${dialog.id}`} id={dialog.id} mode={dialog.type} pending={mutation.isPending} dragging={imageDragging} onDraggingChange={setImageDragging} onSave={save} onUpload={upload} onDeleteImage={setImageToDelete} onReorder={reorder} onClose={close} />
        ) : null}
      </Modal>
    </section>
  );
}
