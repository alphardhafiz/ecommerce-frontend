import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

export type UserStatus = "active" | "inactive";
export type AdminUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: "admin" | "user";
  status: UserStatus;
};

type UsersResponse = {
  data: AdminUser[];
  meta: { page: number; limit: number; total: number; total_pages: number };
};

export function useAdminUsers(page: number, status: UserStatus | "") {
  const params = new URLSearchParams({ page: String(page), limit: "12" });
  if (status) params.set("status", status);

  return useQuery({
    queryKey: ["admin-users", page, status],
    queryFn: () => api.getRaw<UsersResponse>(`/api/admin/users?${params}`),
  });
}

export function useUpdateUserStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: UserStatus }) =>
      api.patch<AdminUser>(`/api/admin/users/${id}/status`, { status }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["admin-users"] }),
  });
}
