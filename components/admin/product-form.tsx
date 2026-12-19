import type { FocusEvent, FormEvent } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import type { Category, ProductDetail } from "@/lib/products";
import type { ProductInput } from "@/lib/admin-products";

const schema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi").max(200, "Maksimal 200 karakter"),
  description: z.string().trim(),
  price: z.number().int("Harga harus bilangan bulat").min(0, "Harga minimal 0").max(9999999999),
  stock: z.number().int("Stok harus bilangan bulat").min(0, "Stok minimal 0").max(2147483647),
  category_id: z.string().min(1, "Kategori wajib dipilih"),
});
type Values = z.infer<typeof schema>;

export const adminFieldClass = "min-h-11 w-full rounded-sm border border-taupe bg-paper-raised px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ledger";
export const adminPrimaryClass = "!bg-ledger not-disabled:hover:!bg-ledger/90 focus-visible:!outline-ledger";

export function ProductForm({
  product, categories, onSave, onClose,
}: {
  product?: ProductDetail;
  categories: Category[];
  onSave: (input: ProductInput) => Promise<void>;
  onClose: () => void;
}) {
  const { register, getValues, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: product?.name ?? "",
      description: product?.description ?? "",
      price: product?.price ?? 0,
      stock: product?.stock ?? 0,
      category_id: product?.category?.id ?? "",
    },
  });

  function registerNumber(name: "price" | "stock") {
    const field = register(name, { valueAsNumber: true });

    return {
      ...field,
      onFocus(event: FocusEvent<HTMLInputElement>) {
        if (event.currentTarget.value === "0") {
          event.currentTarget.value = "";
        }
      },
      onInput(event: FormEvent<HTMLInputElement>) {
        const input = event.currentTarget;
        const normalized = input.value.replace(/^0+(?=\d)/, "");
        if (normalized !== input.value) {
          input.value = normalized;
        }
      },
      onBlur(event: FocusEvent<HTMLInputElement>) {
        if (event.currentTarget.value === "" && getValues(name) === 0) {
          event.currentTarget.value = "0";
        }
        return field.onBlur(event);
      },
    };
  }

  async function submit(values: Values) {
    try {
      await onSave({
        ...values,
        description: values.description || null,
      });
    } catch (error) {
      if (error instanceof ApiError) {
        for (const field of error.errors) {
          if (field.field in schema.shape) {
            setError(field.field as keyof Values, { message: field.message });
          }
        }
        if (error.code === "CATEGORY_NOT_FOUND") {
          setError("category_id", { message: "Kategori tidak ditemukan." });
        }
      }
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit(submit)} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm font-medium">
        Nama
        <input className={adminFieldClass} aria-label="Nama" aria-describedby={errors.name ? "product-error-name" : undefined} {...register("name")} aria-invalid={!!errors.name} />
        {errors.name && <span id="product-error-name" className="text-error">{errors.name.message}</span>}
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Deskripsi
        <textarea rows={3} className={adminFieldClass} aria-label="Deskripsi" aria-describedby={errors.description ? "product-error-description" : undefined} {...register("description")} />
        {errors.description && <span id="product-error-description" className="text-error">{errors.description.message}</span>}
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Kategori
        <select required className={adminFieldClass} aria-label="Kategori" aria-describedby={errors.category_id ? "product-error-category_id" : undefined} {...register("category_id")} aria-invalid={!!errors.category_id}>
          <option value="" disabled>Pilih kategori</option>
          {product?.category && !categories.some(c => c.id === product.category?.id) && (
            <option value={product.category.id}>{product.category.name}</option>
          )}
          {categories.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}
        </select>
        {categories.length === 0 && !product?.category && (
          <span className="text-taupe-dark">Tambahkan kategori terlebih dahulu.</span>
        )}
        {errors.category_id && <span id="product-error-category_id" className="text-error">{errors.category_id.message}</span>}
      </label>
      <div className="grid grid-cols-2 gap-4">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Harga (Rp)
          <input type="number" min={0} step={1} className={adminFieldClass} aria-label="Harga (Rp)" aria-describedby={errors.price ? "product-error-price" : undefined} {...registerNumber("price")} aria-invalid={!!errors.price} />
          {errors.price && <span id="product-error-price" className="text-error">{errors.price.message}</span>}
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Stok
          <input type="number" min={0} step={1} className={adminFieldClass} aria-label="Stok" aria-describedby={errors.stock ? "product-error-stock" : undefined} {...registerNumber("stock")} aria-invalid={!!errors.stock} />
          {errors.stock && <span id="product-error-stock" className="text-error">{errors.stock.message}</span>}
        </label>
      </div>
      <div className="mt-2 flex gap-3">
        <Button className={adminPrimaryClass} type="submit" disabled={isSubmitting}>{isSubmitting ? "Menyimpan…" : product ? "Simpan perubahan" : "Tambah produk"}</Button>
        <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>Batal</Button>
      </div>
    </form>
  );
}
