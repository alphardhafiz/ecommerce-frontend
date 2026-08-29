"use client";

import { useState } from "react";
import {
  useAddresses,
  useCreateAddress,
  useUpdateAddress,
  useDeleteAddress,
  useSetDefaultAddress,
  type Address,
  type AddressInput,
} from "@/lib/addresses";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { AddressForm } from "./address-form";

function AddressCard({
  address,
  onEdit,
  onDelete,
  onSetDefault,
  busy,
}: {
  address: Address;
  onEdit: () => void;
  onDelete: () => void;
  onSetDefault: () => void;
  busy: boolean;
}) {
  return (
    <li className="flex flex-col gap-3 border border-taupe bg-paper-raised p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-lg text-ink">
            {address.label ?? address.recipient_name}
          </h3>
          {address.is_default && (
            <span className="rounded-sm border border-stamp px-2 py-0.5 text-xs text-stamp">
              Default
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onEdit}
            className="text-sm font-medium text-ink underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={onDelete}
            disabled={busy}
            className="text-sm font-medium text-error underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp disabled:opacity-40"
          >
            Hapus
          </button>
        </div>
      </div>
      <div className="text-[15px] text-ink">
        <p className="font-medium">{address.recipient_name}</p>
        <p className="mt-0.5 text-taupe-dark">{address.phone}</p>
        <p className="mt-2">{address.full_address}</p>
        <p className="mt-0.5 text-taupe-dark">
          {address.city}, {address.province} {address.postal_code}
        </p>
      </div>
      {!address.is_default && (
        <Button
          type="button"
          variant="secondary"
          onClick={onSetDefault}
          disabled={busy}
          className="self-start"
        >
          Jadikan default
        </Button>
      )}
    </li>
  );
}

export function AddressList() {
  const toast = useToast();
  const { data: addresses, isLoading, isError, refetch } = useAddresses();
  const createAddress = useCreateAddress();
  const updateAddress = useUpdateAddress();
  const deleteAddress = useDeleteAddress();
  const setDefault = useSetDefaultAddress();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Address | null>(null);
  const [deleting, setDeleting] = useState<Address | null>(null);

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(address: Address) {
    setEditing(address);
    setFormOpen(true);
  }

  // onCreate mengembalikan Address hasil POST (dipakai checkout nanti);
  // daftar tetap ter-refresh lewat invalidate di hook.
  function handleCreate(input: AddressInput): Promise<Address> {
    return createAddress.mutateAsync(input);
  }

  async function handleUpdate(input: AddressInput): Promise<void> {
    if (!editing) return;
    await updateAddress.mutateAsync({ id: editing.id, input });
  }

  function confirmDelete() {
    if (!deleting) return;
    deleteAddress.mutate(deleting.id, {
      onSuccess: () => {
        toast.success("Alamat dihapus.");
        setDeleting(null);
      },
      onError: () => toast.error("Gagal menghapus alamat. Coba lagi."),
    });
  }

  function handleSetDefault(address: Address) {
    setDefault.mutate(address.id, {
      onSuccess: () => toast.success("Alamat default diperbarui."),
      onError: () => toast.error("Gagal mengubah alamat default. Coba lagi."),
    });
  }

  const busy =
    deleteAddress.isPending || setDefault.isPending || updateAddress.isPending;

  return (
    <section className="mx-auto w-full max-w-3xl px-6 py-12 md:px-16">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[32px] leading-[1.15] text-ink">
            Alamat
          </h1>
          <p className="mt-2 text-[15px] text-taupe-dark">
            Kelola alamat pengiriman Anda.
          </p>
        </div>
        <Button type="button" onClick={openCreate}>
          Tambah alamat
        </Button>
      </div>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "Edit alamat" : "Tambah alamat"}
      >
        <AddressForm
          editing={editing}
          onDone={() => setFormOpen(false)}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
        />
      </Modal>

      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Hapus alamat?"
      >
        <p className="text-[15px] text-ink">
          Alamat &quot;{deleting?.label ?? deleting?.recipient_name}&quot; akan
          dihapus permanen.
        </p>
        <div className="mt-6 flex gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setDeleting(null)}
            disabled={deleteAddress.isPending}
            className="flex-1 sm:flex-none"
          >
            Batal
          </Button>
          <Button
            type="button"
            onClick={confirmDelete}
            disabled={deleteAddress.isPending}
            className="flex-1 sm:flex-none"
          >
            {deleteAddress.isPending ? "Menghapus…" : "Hapus"}
          </Button>
        </div>
      </Modal>

      <div className="mt-8">
        {isLoading && (
          <div className="flex flex-col gap-4">
            {Array.from({ length: 2 }).map((_, i) => (
              <Skeleton key={i} className="h-40 w-full" />
            ))}
          </div>
        )}

        {isError && (
          <ErrorState
            message="Gagal memuat alamat."
            onRetry={() => void refetch()}
          />
        )}

        {addresses && addresses.length === 0 && (
          <EmptyState
            title="Belum ada alamat"
            description="Tambahkan alamat pengiriman untuk checkout."
            actionLabel="Tambah alamat"
            onAction={openCreate}
          />
        )}

        {addresses && addresses.length > 0 && (
          <ul className="flex flex-col gap-4">
            {addresses.map((address) => (
              <AddressCard
                key={address.id}
                address={address}
                busy={busy}
                onEdit={() => openEdit(address)}
                onDelete={() => setDeleting(address)}
                onSetDefault={() => handleSetDefault(address)}
              />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}