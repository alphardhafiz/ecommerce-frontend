// Badge status order gaya cap stempel (DESIGN §4 signature #4):
// miring -4deg, border 2px, warna sesuai status. Dipakai storefront
// (order history/detail) dan nanti dashboard admin.
const STATUS_STYLES: Record<string, { label: string; className: string }> = {
  PENDING: { label: "Menunggu pembayaran", className: "border-mustard text-mustard" },
  PAID: { label: "Dibayar", className: "border-ledger text-ledger" },
  PROCESSING: { label: "Diproses", className: "border-mustard text-mustard" },
  SHIPPED: { label: "Dikirim", className: "border-ledger text-ledger" },
  COMPLETED: { label: "Selesai", className: "border-ledger text-ledger" },
  CANCELLED: { label: "Dibatalkan", className: "border-error text-error" },
  EXPIRED: { label: "Kedaluwarsa", className: "border-error text-error" },
};

export function StatusBadge({ status }: { status: string }) {
  const s =
    STATUS_STYLES[status] ?? {
      label: status,
      className: "border-taupe text-taupe-dark",
    };
  return (
    <span
      className={`inline-block -rotate-4 rounded-sm border-2 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${s.className}`}
    >
      {s.label}
    </span>
  );
}