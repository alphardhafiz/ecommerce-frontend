"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api";
import { useAdminOrders, useUpdateOrderStatus, type OrderDetail, type OrderStatus } from "@/lib/orders";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { tableAction } from "./table-action";

const statuses: OrderStatus[] = ["PENDING", "PAID", "PROCESSING", "SHIPPED", "COMPLETED", "CANCELLED", "EXPIRED"];
const nextStatuses: Partial<Record<OrderStatus, OrderStatus[]>> = {
  PAID: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED"],
  SHIPPED: ["COMPLETED"],
};
const actionLabels: Partial<Record<OrderStatus, string>> = {
  PROCESSING: "Proses",
  SHIPPED: "Kirim",
  COMPLETED: "Selesaikan",
  CANCELLED: "Batalkan",
};
const money = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const date = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" });

function statusColor(status: string): "ledger" | "mustard" | "error" {
  if (status === "PAID" || status === "SHIPPED" || status === "COMPLETED") return "ledger";
  if (status === "CANCELLED" || status === "EXPIRED") return "error";
  return "mustard";
}

export function OrdersAdmin() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<OrderStatus | "">("");
  const [detail, setDetail] = useState<OrderDetail | null>(null);
  const [selected, setSelected] = useState<{ order: OrderDetail; target: OrderStatus } | null>(null);
  const { data, isLoading, isError, isFetching, refetch } = useAdminOrders(page, status);
  const update = useUpdateOrderStatus();
  const toast = useToast();

  function confirm() {
    if (!selected || update.isPending) return;
    const { order, target } = selected;
    update.mutate({ id: order.id, status: target }, {
      onSuccess: () => {
        setSelected(null);
        setDetail(null);
        if (status && data?.data.length === 1 && page > 1) setPage(page - 1);
        toast.success(`Status order diperbarui menjadi ${target}.`);
      },
      onError: (error) => {
        if (error instanceof ApiError && error.code === "INVALID_STATUS_TRANSITION") {
          setSelected(null);
          setDetail(null);
          void refetch();
          toast.error("Status order sudah berubah. Daftar diperbarui.");
          return;
        }
        toast.error("Gagal mengubah status order. Coba lagi.");
      },
    });
  }

  return (
    <section className="min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-2xl text-ink">Order</h1>
        <div className="flex items-center gap-3">
          <label htmlFor="order-status-filter" className="text-sm font-medium text-ink">Status</label>
          <select id="order-status-filter" value={status} onChange={(event) => { setStatus(event.target.value as OrderStatus | ""); setPage(1); }} className="min-h-11 rounded-sm border border-taupe bg-paper-raised px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ledger">
            <option value="">Semua status</option>
            {statuses.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
      </div>

      <Modal open={detail !== null} onClose={() => setDetail(null)} title="Detail order">
        {detail && <div className="space-y-4 text-sm text-ink">
          <p className="break-all font-mono">{detail.id}</p>
          <p><strong>Penerima</strong><br />{detail.recipient_name}<br />{detail.phone}</p>
          <p><strong>Alamat pengiriman</strong><br />{detail.shipping_address}</p>
          <div><strong>Barang</strong>
            <ul className="mt-2 divide-y divide-taupe border-y border-taupe">
              {detail.items.map((item) => <li key={item.id} className="flex justify-between gap-4 py-2"><span>{item.product_name} × {item.quantity}</span><span className="shrink-0 font-mono">{money.format(item.subtotal)}</span></li>)}
            </ul>
          </div>
          <p className="text-right font-mono font-semibold">Total {money.format(detail.total_amount)}</p>
          <Button variant="secondary" onClick={() => setDetail(null)}>Tutup</Button>
        </div>}
      </Modal>

      <Modal open={selected !== null} onClose={() => { if (!update.isPending) setSelected(null); }} title="Ubah status order?">
        {selected && <div className="space-y-5 text-sm text-ink">
          <p>Order <span className="font-mono">{selected.order.id}</span> akan diubah dari <strong>{selected.order.status}</strong> menjadi <strong>{selected.target}</strong>.</p>
          {selected.target === "CANCELLED" && <p className="text-error">Pembatalan order yang sudah dibayar memerlukan refund manual.</p>}
          <div className="flex gap-3">
            <Button variant="secondary" disabled={update.isPending} onClick={() => setSelected(null)}>Batal</Button>
            <Button disabled={update.isPending} onClick={confirm}>{update.isPending ? "Menyimpan…" : "Konfirmasi"}</Button>
          </div>
        </div>}
      </Modal>

      <div className="mt-6">
        {isLoading && <div role="status" aria-label="Memuat order" className="space-y-2">{Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-12 w-full" />)}</div>}
        {isError && <ErrorState message="Gagal memuat order." onRetry={() => void refetch()} />}
        {!isError && data?.data.length === 0 && <EmptyState title="Tidak ada order" description={status ? "Tidak ada order dengan status ini." : "Belum ada order masuk."} />}
        {!isError && data && data.data.length > 0 && <div className="overflow-x-auto rounded-sm border border-taupe bg-paper-raised">
          <table className="w-full text-left text-sm">
            <thead><tr className="border-b border-taupe text-xs uppercase tracking-wider text-taupe-dark">
              <th scope="col" className="px-5 py-3">Order</th><th scope="col" className="px-5 py-3">Tanggal</th><th scope="col" className="px-5 py-3">Penerima</th><th scope="col" className="px-5 py-3 text-right">Total</th><th scope="col" className="px-5 py-3">Status</th><th scope="col" className="px-5 py-3">Aksi</th>
            </tr></thead>
            <tbody>{data.data.map((order) => <tr key={order.id} className="border-b border-taupe last:border-b-0">
              <td className="max-w-40 truncate px-5 py-3 font-mono" title={order.id}>{order.id}</td>
              <td className="whitespace-nowrap px-5 py-3">{date.format(new Date(order.created_at))}</td>
              <td className="px-5 py-3">{order.recipient_name}</td>
              <td className="whitespace-nowrap px-5 py-3 text-right font-mono">{money.format(order.total_amount)}</td>
              <td className="px-5 py-3"><Badge color={statusColor(order.status)}>{order.status}</Badge></td>
              <td className="px-5 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDetail(order)}
                    className={tableAction.neutral}
                  >
                    Detail
                  </button>
                  {(nextStatuses[order.status as OrderStatus] ?? []).map((target) => (
                    <button
                      key={target}
                      type="button"
                      disabled={update.isPending || isFetching}
                      onClick={() => setSelected({ order, target })}
                      className={target === "CANCELLED" ? tableAction.danger : tableAction.primary}
                    >
                      {actionLabels[target]}
                    </button>
                  ))}
                </div>
              </td>
            </tr>)}</tbody>
          </table>
        </div>}
        {!isError && data && (page > 1 || data.meta.total_pages > 1) && <nav aria-label="Paginasi" className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <span className="font-mono text-sm text-taupe-dark">Halaman {page} dari {Math.max(data.meta.total_pages, 1)} · {data.meta.total} order</span>
          <div className="flex gap-2"><Button variant="secondary" disabled={page <= 1 || update.isPending} onClick={() => setPage(page - 1)}>Sebelumnya</Button><Button variant="secondary" disabled={page >= data.meta.total_pages || update.isPending} onClick={() => setPage(page + 1)}>Berikutnya</Button></div>
        </nav>}
      </div>
    </section>
  );
}
