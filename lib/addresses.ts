import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

// Payload GET /addresses (PRD §C.7).
export type Address = {
  id: string;
  label: string | null;
  recipient_name: string;
  phone: string;
  full_address: string;
  city: string;
  province: string;
  postal_code: string;
  is_default: boolean;
};

// Body POST/PUT — miror addressSchema (label opsional, sisanya wajib).
export type AddressInput = {
  label?: string;
  recipient_name: string;
  phone: string;
  full_address: string;
  city: string;
  province: string;
  postal_code: string;
  is_default: boolean;
};

async function fetchAddresses(): Promise<Address[]> {
  return api.get<Address[]>("/api/addresses");
}

export function useAddresses(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ["addresses"],
    queryFn: fetchAddresses,
    enabled: options?.enabled,
  });
}

// ponytail: satu helper invalidate — semua mutasi address memanggilnya.
function useInvalidateAddresses() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ["addresses"] });
}

export function useCreateAddress() {
  const invalidate = useInvalidateAddresses();
  return useMutation({
    mutationFn: (input: AddressInput) =>
      api.post<Address>("/api/addresses", input),
    onSuccess: invalidate,
  });
}

export function useUpdateAddress() {
  const invalidate = useInvalidateAddresses();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: AddressInput }) =>
      api.put(`/api/addresses/${id}`, input),
    onSuccess: invalidate,
  });
}

export function useDeleteAddress() {
  const invalidate = useInvalidateAddresses();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/addresses/${id}`),
    onSuccess: invalidate,
  });
}

export function useSetDefaultAddress() {
  const invalidate = useInvalidateAddresses();
  return useMutation({
    mutationFn: (id: string) => api.patch(`/api/addresses/${id}/default`),
    onSuccess: invalidate,
  });
}