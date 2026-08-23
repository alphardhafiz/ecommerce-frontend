import Link from "next/link";
import type { ProductSummary } from "@/lib/products";

// Format harga dari backend — hanya formatting, bukan perhitungan (PRD §C.8).
function formatPrice(price: number): string {
  return new Intl.NumberFormat("id-ID").format(price);
}

// Card gaya price tag (DESIGN §4 signature #2): lubang gantungan + perforasi.
export function ProductCard({ product }: { product: ProductSummary }) {
  const soldOut = product.stock === 0;
  return (
    <Link
      href={`/products/${product.id}`}
      className="group relative block border border-taupe bg-paper-raised p-3 transition-colors hover:border-stamp focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp"
    >
      <span
        aria-hidden
        className="absolute -translate-x-0.5 -translate-y-0.5 h-3 w-3 rounded-full border border-taupe bg-paper"
      />
      <div className="aspect-square overflow-hidden">
        {product.primary_image ? (
          // ponytail: plain <img> — host gambar remote (Supabase/Unsplash) tidak
          // didaftarkan di next/image remotePatterns.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.primary_image}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none"
          />
        ) : (
          <div className="h-full w-full bg-taupe/30" />
        )}
      </div>
      <div className="mt-3 border-t border-dashed border-taupe pt-3">
        <h3 className="text-[15px] font-semibold leading-snug text-ink">
          {product.name}
        </h3>
        <p className="mt-1 font-mono text-[15px] font-semibold tabular-nums text-ink">
          Rp {formatPrice(product.price)}
        </p>
        <p className={`mt-1 text-xs ${soldOut ? "text-error" : "text-taupe-dark"}`}>
          {soldOut ? "Habis" : `Stok ${product.stock}`}
        </p>
      </div>
    </Link>
  );
}