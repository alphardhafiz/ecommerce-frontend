"use client";

import { useState } from "react";
import { useAdminUsers, useUpdateUserStatus, type AdminUser, type UserStatus } from "@/lib/users";
import { ApiError } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";

export function UsersAdmin() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<UserStatus | "">("");
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const { data, isLoading, isError, isFetching, refetch } = useAdminUsers(page, status);
  const updateStatus = useUpdateUserStatus();
  const toast = useToast();

  function closeConfirmation() {
    if (!updateStatus.isPending) setSelectedUser(null);
  }

  function confirmStatus() {
    if (!selectedUser || updateStatus.isPending) return;
    const user = selectedUser;
    const nextStatus = user.status === "active" ? "inactive" : "active";
    updateStatus.mutate({ id: user.id, status: nextStatus }, {
      onSuccess: () => {
        if (status && data?.data.length === 1 && page > 1) {
          setPage(page - 1);
        }
        setSelectedUser(null);
        toast.success(nextStatus === "active" ? "User diaktifkan." : "User dinonaktifkan.");
      },
      onError: (error) => toast.error(
        error instanceof ApiError && error.code === "USER_NOT_FOUND"
          ? "User tidak ditemukan. Muat ulang daftar user."
          : "Gagal mengubah status user. Coba lagi.",
      ),
    });
  }

  const totalPages = data?.meta.total_pages ?? 0;
  const deactivating = selectedUser?.status === "active";
  const actionLabel = deactivating ? "Nonaktifkan" : "Aktifkan";

  return (
    <section className="min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-2xl text-ink">User</h1>
        <div className="flex items-center gap-3">
          <label htmlFor="user-status-filter" className="text-sm font-medium text-ink">
            Status
          </label>
          <select
            id="user-status-filter"
            value={status}
            disabled={updateStatus.isPending}
            onChange={(event) => {
              setStatus(event.target.value as UserStatus | "");
              setPage(1);
            }}
            className="min-h-11 rounded-sm border border-taupe bg-paper-raised px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ledger"
          >
            <option value="">Semua status</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
          </select>
        </div>
      </div>

      <Modal
        open={selectedUser !== null}
        onClose={closeConfirmation}
        title={`${actionLabel} user?`}
      >
        <p className="text-[15px] text-ink">
          Akun <strong>{selectedUser?.name}</strong> ({selectedUser?.email}) akan
          {deactivating
            ? " dinonaktifkan dan tidak dapat login."
            : " diaktifkan kembali dan dapat login."}
        </p>
        <div className="mt-6 flex gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={closeConfirmation}
            disabled={updateStatus.isPending}
          >
            Batal
          </Button>
          <Button type="button" onClick={confirmStatus} disabled={updateStatus.isPending}>
            {updateStatus.isPending ? "Menyimpan…" : actionLabel}
          </Button>
        </div>
      </Modal>

      <div className="mt-6">
        {isLoading && (
          <div role="status" aria-label="Memuat user" className="flex flex-col gap-2">
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        )}

        {isError && (
          <ErrorState message="Gagal memuat user." onRetry={() => void refetch()} />
        )}

        {!isError && data && data.data.length === 0 && (
          <EmptyState
            title="Tidak ada user"
            description={status ? "Tidak ada user dengan status ini." : "Belum ada user terdaftar."}
          />
        )}

        {!isError && data && data.data.length > 0 && (
          <div className="overflow-x-auto rounded-sm border border-taupe bg-paper-raised">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-taupe text-xs uppercase tracking-wider text-taupe-dark">
                  <th scope="col" className="px-5 py-3">Nama</th>
                  <th scope="col" className="px-5 py-3">Email</th>
                  <th scope="col" className="px-5 py-3">Role</th>
                  <th scope="col" className="px-5 py-3">Status</th>
                  <th scope="col" className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((user) => (
                  <tr key={user.id} className="border-b border-taupe last:border-b-0">
                    <td className="px-5 py-3 font-medium text-ink">{user.name}</td>
                    <td className="px-5 py-3 text-ink">{user.email}</td>
                    <td className="px-5 py-3 text-ink">{user.role}</td>
                    <td className="px-5 py-3">
                      <Badge color={user.status === "active" ? "ledger" : "error"}>
                        {user.status === "active" ? "Aktif" : "Nonaktif"}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <button
                        type="button"
                        aria-label={`${user.status === "active" ? "Nonaktifkan" : "Aktifkan"} ${user.name}`}
                        disabled={updateStatus.isPending || isFetching}
                        onClick={() => setSelectedUser(user)}
                        className="min-h-11 rounded-sm px-2 text-sm font-medium text-ledger underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ledger disabled:opacity-40"
                      >
                        {updateStatus.isPending && updateStatus.variables?.id === user.id
                          ? "Menyimpan…"
                          : user.status === "active" ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!isError && data && (page > 1 || totalPages > 1) && (
          <nav aria-label="Paginasi" className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <span className="font-mono text-sm text-taupe-dark">
              Halaman {page} dari {Math.max(totalPages, 1)} · {data.meta.total} user
            </span>
            <div className="flex gap-2">
              <Button variant="secondary" disabled={page <= 1 || updateStatus.isPending} onClick={() => setPage(Math.max(1, Math.min(page - 1, totalPages)))}>
                Sebelumnya
              </Button>
              <Button variant="secondary" disabled={page >= totalPages || updateStatus.isPending} onClick={() => setPage(page + 1)}>
                Berikutnya
              </Button>
            </div>
          </nav>
        )}
      </div>
    </section>
  );
}
