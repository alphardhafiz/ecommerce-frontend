import type { NextConfig } from "next";

const API_PROXY_TARGET =
  process.env.API_PROXY_TARGET ?? "http://localhost:8080";

// ponytail: server backend punya no CORS + CSRF double-submit butuh cookie
// same-origin (PRD §C.1, §S.14). Proxy lewat origin frontend; ganti
// API_PROXY_TARGET bila backend pindah.
// - /auth/* TIDAK diprefix: cookie refresh_token punya Path=/auth (server),
//   request ke /api/auth/* tidak akan membawa cookie itu.
// - Group API lain diprefix /api/: path API yang sama dengan halaman (mis.
//   /products) tidak boleh bertabrakan dengan route Next (rewrites default
//   kalah dari page).
const apiRoutes = [
  { source: "/auth/:path*", destination: `${API_PROXY_TARGET}/auth/:path*` },
  { source: "/api/:path*", destination: `${API_PROXY_TARGET}/:path*` },
];

const nextConfig: NextConfig = {
  rewrites: async () => apiRoutes,
};

export default nextConfig;
