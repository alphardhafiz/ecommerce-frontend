import { forwardRef, type ButtonHTMLAttributes } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "saved";
};

const styles = {
  primary: "bg-stamp text-paper not-disabled:hover:bg-stamp-dark",
  secondary: "border border-ink bg-transparent text-ink not-disabled:hover:bg-ink not-disabled:hover:text-paper",
  // State aktif wishlist: tinta cap (DESIGN §5 — stamp untuk status penting).
  saved: "border border-stamp bg-stamp/10 text-stamp not-disabled:hover:bg-stamp/20 not-disabled:hover:text-stamp",
} as const;

type ButtonVariant = keyof typeof styles;

// Dipakai juga oleh Link yang bergaya tombol (header auth) — menghindari
// nesting <button> di dalam <a> yang invalid.
export function buttonClasses(variant: ButtonVariant = "primary"): string {
  return `inline-flex min-h-11 items-center justify-center rounded-sm px-5 py-3 text-[15px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp disabled:opacity-40 ${styles[variant]}`;
}

// ponytail: darken 8% on hover (DESIGN §5), no scale/glow, no shadow.
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "primary", className = "", ...props }, ref) => (
    <button
      ref={ref}
      className={`${buttonClasses(variant)} ${className}`}
      {...props}
    />
  ),
);

Button.displayName = "Button";
