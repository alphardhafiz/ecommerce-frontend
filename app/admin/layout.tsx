import Link from "next/link";
import { RequireAdmin } from "@/components/auth/guard";
import { ToastProvider } from "@/components/ui/toast";

// Layout admin terpisah dari storefront (DESIGN §11): sidebar ink + aksen
// ledger, judul Fraunces — kepribadian "buku kas", bukan header paper/stamp.
const NAV = [
  { href: "/admin/dashboard", label: "Dashboard" },
  { href: "/admin/products", label: "Produk" },
  { href: "/admin/categories", label: "Kategori" },
  { href: "/admin/users", label: "User" },
  { href: "/admin/orders", label: "Order" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAdmin>
      {/* ToastProvider milik area admin — layout storefront tidak menjangkau /admin */}
      <ToastProvider>
        <div className="flex min-h-dvh bg-paper">
          <aside className="w-56 shrink-0 bg-ink p-5">
            <Link href="/admin/dashboard" className="font-display text-xl text-paper">
              Ledger <span className="italic text-ledger">&</span> Tag
            </Link>
            <nav className="mt-6 flex flex-col gap-1" aria-label="Admin">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-sm px-3 py-2 text-[15px] font-medium text-paper/80 transition-colors hover:bg-paper/10 hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ledger"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </aside>
          <main className="min-w-0 flex-1 px-8 py-8">{children}</main>
        </div>
      </ToastProvider>
    </RequireAdmin>
  );
}