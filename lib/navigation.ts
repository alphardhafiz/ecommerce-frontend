// Seam navigasi penuh (bukan router SPA) untuk redirect eksternal ke
// Midtrans Snap. Dipisah agar mudah di-mock di test (jsdom tak punya
// navigasi).
export function hardRedirect(url: string): void {
  window.location.assign(url);
}