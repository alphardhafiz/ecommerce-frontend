"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useCategories, type Category } from "@/lib/products";
import {
  useCreateCategory,
  useUpdateCategory,
  useDeleteCategory,
} from "@/lib/categories";
import { ApiError } from "@/lib/api";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";

const nameSchema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi"),
});
type NameValues = z.infer<typeof nameSchema>;

function CategoryForm({
  editing,
  onDone,
  onCreate,
  onUpdate,
}: {
  editing: Category | null;
  onDone: () => void;
  onCreate: (name: string) => Promise<unknown>;
  onUpdate: (name: string) => Promise<unknown>;
}) {
  const toast = useToast();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<NameValues>({
    resolver: zodResolver(nameSchema),
    defaultValues: { name: "" },
  });

  useEffect(() => {
    reset({ name: editing?.name ?? "" });
  }, [editing, reset]);

  async function onSubmit(values: NameValues) {
    try {
      if (editing) {
        await onUpdate(values.name);
        toast.success("Kategori diperbarui.");
      } else {
        await onCreate(values.name);
        toast.success("Kategori ditambahkan.");
      }
      onDone();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.errors.length > 0) {
          for (const e of err.errors) {
            setError(e.field as keyof NameValues, { message: e.message });
          }
          return;
        }
        if (err.code === "CATEGORY_SLUG_EXISTS") {
          setError("name", { message: "Kategori dengan nama ini sudah ada." });
          return;
        }
      }
      toast.error("Gagal menyimpan kategori. Coba lagi.");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label htmlFor="category-name" className="text-sm font-medium text-ink">
          Nama
        </label>
        <Input id="category-name" {...register("name")} aria-invalid={!!errors.name} />
        {errors.name?.message && (
          <p className="text-sm text-error">{errors.name.message}</p>
        )}
      </div>
      <div className="mt-2 flex gap-3">
        <Button type="submit" disabled={isSubmitting} className="flex-1 sm:flex-none">
          {isSubmitting ? "Menyimpan…" : editing ? "Simpan perubahan" : "Tambah kategori"}
        </Button>
        <Button type="button" variant="secondary" onClick={onDone} disabled={isSubmitting}>
          Batal
        </Button>
      </div>
    </form>
  );
}

// Manajemen kategori admin — tabel gaya buku kas (DESIGN §3 dashboard).
export function CategoriesAdmin() {
  const toast = useToast();
  const { data: categories, isLoading, isError, refetch } = useCategories();
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const deleteCategory = useDeleteCategory();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);

  function confirmDelete() {
    if (!deleting) return;
    deleteCategory.mutate(deleting.id, {
      onSuccess: () => {
        toast.success("Kategori dihapus.");
        setDeleting(null);
      },
      onError: () => toast.error("Gagal menghapus kategori. Coba lagi."),
    });
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-ink">Kategori</h1>
          <p className="mt-1 text-[15px] text-taupe-dark">
            Kelola kategori produk.
          </p>
        </div>
        <Button type="button" onClick={() => { setEditing(null); setFormOpen(true); }}>
          Tambah kategori
        </Button>
      </div>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "Edit kategori" : "Tambah kategori"}
      >
        <CategoryForm
          editing={editing}
          onDone={() => setFormOpen(false)}
          onCreate={(name) => createCategory.mutateAsync(name)}
          onUpdate={(name) =>
            updateCategory.mutateAsync({ id: editing!.id, name })
          }
        />
      </Modal>

      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Hapus kategori?"
      >
        <p className="text-[15px] text-ink">
          Kategori &quot;{deleting?.name}&quot; akan disembunyikan. Produk
          terkait tetap tersedia.
        </p>
        <div className="mt-6 flex gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setDeleting(null)}
            disabled={deleteCategory.isPending}
            className="flex-1 sm:flex-none"
          >
            Batal
          </Button>
          <Button
            type="button"
            onClick={confirmDelete}
            disabled={deleteCategory.isPending}
            className="flex-1 sm:flex-none"
          >
            {deleteCategory.isPending ? "Menghapus…" : "Hapus"}
          </Button>
        </div>
      </Modal>

      <div className="mt-6">
        {isLoading && (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        )}

        {isError && (
          <ErrorState
            message="Gagal memuat kategori."
            onRetry={() => void refetch()}
          />
        )}

        {categories && categories.length === 0 && (
          <EmptyState
            title="Belum ada kategori"
            description="Tambahkan kategori untuk mengelompokkan produk."
            actionLabel="Tambah kategori"
            onAction={() => { setEditing(null); setFormOpen(true); }}
          />
        )}

        {categories && categories.length > 0 && (
          <div className="rounded-sm border border-taupe bg-paper-raised">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-taupe">
                  <th className="px-5 py-3 text-xs uppercase tracking-wider text-taupe-dark">
                    Nama
                  </th>
                  <th className="px-5 py-3 text-xs uppercase tracking-wider text-taupe-dark">
                    Slug
                  </th>
                  <th className="px-5 py-3 text-right text-xs uppercase tracking-wider text-taupe-dark">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={c.id} className="border-b border-taupe last:border-b-0">
                    <td className="px-5 py-3 text-[15px] text-ink">{c.name}</td>
                    <td className="px-5 py-3 font-mono text-sm text-taupe-dark">
                      {c.slug}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => { setEditing(c); setFormOpen(true); }}
                        className="text-sm font-medium text-ink underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ledger"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(c)}
                        className="ml-4 text-sm font-medium text-error underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ledger"
                      >
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}