"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ApiError } from "@/lib/api";
import { addressSchema, type AddressValues } from "@/lib/schemas";
import type { Address } from "@/lib/addresses";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const inputClass =
  "min-h-11 w-full border border-taupe bg-transparent px-3 py-2 text-[15px] text-ink placeholder:text-taupe-dark focus:border-ink focus:outline-none";

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      {children}
      {error && <p className="text-sm text-error">{error}</p>}
    </div>
  );
}

// Satu form untuk tambah & edit (AddressForm, PRD §J). `editing` null → create.
// onCreate mengembalikan Address hasil POST — dipakai checkout (modal) nanti.
// `initialIsDefault`: pre-check "jadikan default" (dipakai checkout saat
// user belum punya alamat — alamat pertama jadi default).
// `hideCancel`: sembunyikan tombol Batal.
// `hideSubmit`: sembunyikan tombol submit (form disubmit dari luar).
// `submitRef`: fungsi submit (handleSubmit) diekspos ke parent untuk memicu
// submit + validasi dari luar (mis. tombol "Bayar" di modal checkout).
// `silent`: tanpa toast sukses internal (parent yang memberi feedback).
export function AddressForm({
  editing,
  onDone,
  onCreate,
  onUpdate,
  initialIsDefault = false,
  hideCancel = false,
  hideSubmit = false,
  silent = false,
  submitRef,
}: {
  editing: Address | null;
  onDone: () => void;
  onCreate: (input: AddressValues) => Promise<Address>;
  onUpdate: (input: AddressValues) => Promise<void>;
  initialIsDefault?: boolean;
  hideCancel?: boolean;
  hideSubmit?: boolean;
  silent?: boolean;
  submitRef?: React.RefObject<() => void>;
}) {
  const toast = useToast();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AddressValues>({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      label: "",
      recipient_name: "",
      phone: "",
      full_address: "",
      city: "",
      province: "",
      postal_code: "",
      is_default: initialIsDefault,
    },
  });

  useEffect(() => {
    reset({
      label: editing?.label ?? "",
      recipient_name: editing?.recipient_name ?? "",
      phone: editing?.phone ?? "",
      full_address: editing?.full_address ?? "",
      city: editing?.city ?? "",
      province: editing?.province ?? "",
      postal_code: editing?.postal_code ?? "",
      is_default: editing?.is_default ?? initialIsDefault,
    });
  }, [editing, reset, initialIsDefault]);

  async function onSubmit(values: AddressValues) {
    try {
      if (editing) {
        await onUpdate(values);
        if (!silent) toast.success("Alamat diperbarui.");
      } else {
        await onCreate(values);
        if (!silent) toast.success("Alamat ditambahkan.");
      }
      onDone();
    } catch (err) {
      // Error per field dari backend (VALIDATION_ERROR, PRD §L) → inline.
      if (err instanceof ApiError && err.errors.length > 0) {
        for (const e of err.errors) {
          setError(e.field as keyof AddressValues, { message: e.message });
        }
        return;
      }
      toast.error("Gagal menyimpan alamat. Coba lagi.");
    }
  }

  // Ekspos submit ke parent (tanpa deps: selalu refresh agar closure terbaru).
  useEffect(() => {
    if (submitRef) submitRef.current = handleSubmit(onSubmit);
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
      <Field id="label" label="Label (opsional)" error={errors.label?.message}>
        <Input id="label" placeholder="Rumah, Kantor, …" {...register("label")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="recipient_name" label="Nama penerima" error={errors.recipient_name?.message}>
          <Input id="recipient_name" {...register("recipient_name")} />
        </Field>
        <Field id="phone" label="No. HP" error={errors.phone?.message}>
          <Input id="phone" type="tel" {...register("phone")} />
        </Field>
      </div>
      <Field id="full_address" label="Alamat lengkap" error={errors.full_address?.message}>
        <textarea
          id="full_address"
          rows={3}
          className={`${inputClass} resize-y`}
          {...register("full_address")}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field id="city" label="Kota" error={errors.city?.message}>
          <Input id="city" {...register("city")} />
        </Field>
        <Field id="province" label="Provinsi" error={errors.province?.message}>
          <Input id="province" {...register("province")} />
        </Field>
        <Field id="postal_code" label="Kode pos" error={errors.postal_code?.message}>
          <Input id="postal_code" inputMode="numeric" {...register("postal_code")} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-[15px] text-ink">
        <input
          type="checkbox"
          className="h-4 w-4 accent-stamp"
          {...register("is_default")}
        />
        Jadikan alamat default
      </label>
      <div className="mt-2 flex gap-3">
        {!hideSubmit && (
          <Button type="submit" disabled={isSubmitting} className="flex-1 sm:flex-none">
            {isSubmitting ? "Menyimpan…" : editing ? "Simpan perubahan" : "Tambah alamat"}
          </Button>
        )}
        {!hideCancel && (
          <Button type="button" variant="secondary" onClick={onDone} disabled={isSubmitting}>
            Batal
          </Button>
        )}
      </div>
    </form>
  );
}