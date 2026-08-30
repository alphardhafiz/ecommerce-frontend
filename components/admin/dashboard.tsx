"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useDashboard, type DashboardQuery } from "@/lib/dashboard";
import { STATUS_LABELS } from "@/components/ui/status-badge";
import { ErrorState, Skeleton } from "@/components/ui/states";

function formatPrice(price: number): string {
  return new Intl.NumberFormat("id-ID").format(price);
}

const PERIODS = [
  { value: "", label: "Semua" },
  { value: "today", label: "Hari ini" },
  { value: "7d", label: "7 hari" },
  { value: "30d", label: "30 hari" },
];

// Metric besar dashboard: Fraunces 36px, label kecil uppercase (DESIGN §2).
function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-sm border border-taupe bg-paper-raised p-5">
      <p className="text-xs uppercase tracking-wider text-taupe-dark">{label}</p>
      <p className="mt-2 font-display text-4xl tabular-nums text-ink">{value}</p>
    </div>
  );
}

// Bar chart CSS flat (DESIGN: tanpa gradient/library) — distribusi status.
function StatusChart({ data }: { data: Record<string, number> }) {
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) {
    return <p className="text-[15px] text-taupe-dark">Belum ada data order.</p>;
  }
  const max = Math.max(1, ...entries.map(([, n]) => n));
  return (
    <div className="flex flex-col gap-3">
      {entries.map(([status, count]) => (
        <div key={status}>
          <div className="flex items-baseline justify-between gap-4 text-sm">
            <span className="text-ink">{STATUS_LABELS[status] ?? status}</span>
            <span className="font-mono tabular-nums text-taupe-dark">{count}</span>
          </div>
          <div className="mt-1 h-2 w-full rounded-sm bg-taupe/40">
            <div
              className="h-full rounded-sm bg-ledger"
              style={{ width: `${(count / max) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function AdminDashboard({ initialQuery }: { initialQuery: DashboardQuery }) {
  const router = useRouter();
  const { data, isLoading, isError, refetch } = useDashboard(initialQuery);
  const [startDate, setStartDate] = useState(initialQuery.start_date ?? "");
  const [endDate, setEndDate] = useState(initialQuery.end_date ?? "");

  function updateUrl(next: DashboardQuery) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) {
      if (v) qs.set(k, v);
    }
    const s = qs.toString();
    router.replace(s ? `/admin/dashboard?${s}` : "/admin/dashboard");
  }

  const pending = data?.orders_by_status.PENDING ?? 0;

  return (
    <div>
      <h1 className="font-display text-3xl text-ink">Dashboard</h1>
      <p className="mt-1 text-[15px] text-taupe-dark">
        Ringkasan bisnis Ledger &amp; Tag.
      </p>

      {/* Filter periode (URL query, PRD §K) */}
      <div className="mt-6 flex flex-wrap items-end gap-3">
        <div className="flex gap-2" role="group" aria-label="Filter periode">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => updateUrl({ period: p.value })}
              aria-pressed={initialQuery.period === p.value}
              className={`rounded-sm border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ledger ${
                initialQuery.period === p.value
                  ? "border-ledger bg-ledger text-paper"
                  : "border-taupe text-ink hover:border-ink"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex items-end gap-2">
          <label className="flex flex-col gap-1 text-xs text-taupe-dark">
            Dari
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="min-h-10 border border-taupe bg-transparent px-2 text-sm text-ink focus:border-ledger focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-taupe-dark">
            Sampai
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="min-h-10 border border-taupe bg-transparent px-2 text-sm text-ink focus:border-ledger focus:outline-none"
            />
          </label>
          <button
            type="button"
            onClick={() =>
              updateUrl({
                period: initialQuery.period,
                start_date: startDate || undefined,
                end_date: endDate || undefined,
              })
            }
            className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-ink hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ledger"
          >
            Terapkan
          </button>
        </div>
      </div>

      <div className="mt-6">
        {isLoading && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-28 w-full" />
            ))}
          </div>
        )}

        {isError && (
          <ErrorState
            message="Gagal memuat metrik dashboard."
            onRetry={() => void refetch()}
          />
        )}

        {data && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <MetricCard label="User" value={String(data.total_users)} />
              <MetricCard label="Produk" value={String(data.total_products)} />
              <MetricCard label="Order" value={String(data.total_orders)} />
              <MetricCard label="Pending" value={String(pending)} />
              <MetricCard label="Revenue" value={`Rp ${formatPrice(data.revenue)}`} />
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <div className="rounded-sm border border-taupe bg-paper-raised p-6">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-taupe-dark">
                  Order per status
                </h2>
                <div className="mt-4">
                  <StatusChart data={data.orders_by_status} />
                </div>
              </div>

              <div className="rounded-sm border border-taupe bg-paper-raised p-6">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-taupe-dark">
                  Stok menipis
                </h2>
                {data.low_stock.length === 0 ? (
                  <p className="mt-4 text-[15px] text-taupe-dark">
                    Tidak ada produk dengan stok menipis.
                  </p>
                ) : (
                  <ul className="mt-4 flex flex-col">
                    {data.low_stock.map((p) => (
                      <li
                        key={p.id}
                        className="flex items-baseline justify-between gap-4 border-b border-taupe py-2 last:border-b-0"
                      >
                        <span className="text-[15px] text-ink">{p.name}</span>
                        <span className="font-mono tabular-nums text-taupe-dark">
                          {p.stock}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}