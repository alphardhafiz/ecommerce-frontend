import { RequireAuth } from "@/components/auth/guard";
import { WishlistGrid } from "@/components/wishlist/wishlist-grid";

export const metadata = { title: "Wishlist" };

export default function WishlistPage() {
  return (
    <RequireAuth>
      <WishlistGrid />
    </RequireAuth>
  );
}