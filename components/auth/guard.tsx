"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth";

// Redirect ke /login bila anonim. Saat loading (sesi dipulihkan) tidak ada
// redirect prematur — render kosong sampai status pasti.
// Param redirect membawa halaman asal agar login kembali ke sana (issue #21);
// pathname selalu path lokal, aman dari open redirect.
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "anonymous") {
      router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
    }
  }, [status, router, pathname]);

  if (status === "loading" || status === "anonymous") return null;
  return <>{children}</>;
}

// Area /admin: wajib login DAN role admin (PRD §B). Anonim → /login;
// bukan admin → beranda.
export function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { user, status } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "anonymous") {
      router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
    } else if (status === "authenticated" && user?.role !== "admin") {
      router.replace("/");
    }
  }, [status, user, router, pathname]);

  if (status === "loading" || status === "anonymous") return null;
  if (user?.role !== "admin") return null;
  return <>{children}</>;
}