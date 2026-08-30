import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

// Payload GET /admin/dashboard (PRD §C.11). Semua nilai finansial dari
// backend (PRD §C.8); orders_by_status untuk chart distribusi.
export type DashboardData = {
  total_users: number;
  total_products: number;
  total_orders: number;
  orders_by_status: Record<string, number>;
  revenue: number;
  low_stock: { id: string; name: string; stock: number }[];
};

export type DashboardQuery = {
  period?: string;
  start_date?: string;
  end_date?: string;
};

async function fetchDashboard(q: DashboardQuery): Promise<DashboardData> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) {
    if (v) qs.set(k, v);
  }
  const s = qs.toString();
  return api.get<DashboardData>(`/api/admin/dashboard${s ? `?${s}` : ""}`);
}

export function useDashboard(q: DashboardQuery) {
  return useQuery({
    queryKey: ["admin-dashboard", q],
    queryFn: () => fetchDashboard(q),
    retry: 1,
  });
}