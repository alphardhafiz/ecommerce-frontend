import { RequireAuth } from "@/components/auth/guard";
import { CartList } from "@/components/cart/cart-list";

export const metadata = { title: "Keranjang" };

export default function CartPage() {
  return (
    <RequireAuth>
      <CartList />
    </RequireAuth>
  );
}