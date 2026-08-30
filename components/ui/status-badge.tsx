// Badge status order gaya cap stempel (DESIGN §4 signature #4):
// miring -4deg, border 2px, warna sesuai status. Dipakai storefront
// (order history/detail) dan nanti dashboard admin.
// STATUS_LABELS diekspor agar timeline order detail memakai label yang sama.
export const STATUS_LABELS: Record<string, string> = {
  PENDING: "Menunggu pembayaran",
  PAID: "Dibayar",
  PROCESSING: "Diproses",
  SHIPPED: "Dikirim",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
  EXPIRED: "Kedaluwarsa",
};

const STATUS_STYLES: Record<string, { className: string }> = {
  PENDING: { className: "border-mustard text-mustard" },
  PAID: { className: "border-ledger text-ledger" },
  PROCESSING: { className: "border-mustard text-mustard" },
  SHIPPED: { className: "border-ledger text-ledger" },
  COMPLETED: { className: "border-ledger text-ledger" },
  CANCELLED: { className: "border-error text-error" },
  EXPIRED: { className: "border-error text-error" },
};

export function StatusBadge({ status }: { status: string }) {
  const s = STATUS_STYLES[status] ?? {
    className: "border-taupe text-taupe-dark",
  };
  return (
    <span
      className={`inline-block -rotate-4 rounded-sm border-2 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${s.className}`}
    >
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}