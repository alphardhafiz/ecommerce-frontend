import { RequireAuth } from "@/components/auth/guard";
import { AddressList } from "@/components/address/address-list";

export const metadata = { title: "Alamat" };

export default function AddressesPage() {
  return (
    <RequireAuth>
      <AddressList />
    </RequireAuth>
  );
}