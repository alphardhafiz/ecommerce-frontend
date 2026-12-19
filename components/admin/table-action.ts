const base = "inline-flex min-h-9 items-center justify-center rounded-sm border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-40";

export const tableAction = {
  neutral: `${base} border-taupe text-ink hover:border-ink hover:bg-paper focus-visible:outline-ledger`,
  primary: `${base} border-ledger bg-ledger text-paper hover:bg-ink focus-visible:outline-ledger`,
  danger: `${base} border-error text-error hover:bg-error hover:text-paper focus-visible:outline-error`,
};
