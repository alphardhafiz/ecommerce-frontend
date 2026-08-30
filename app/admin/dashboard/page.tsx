import { AdminDashboard } from "@/components/admin/dashboard";

function toDate(v: string | undefined): string | undefined {
  // Hanya terima YYYY-MM-DD valid; selain itu biarkan undefined.
  if (v && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  return undefined;
}

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;

  return (
    <AdminDashboard
      initialQuery={{
        period: sp.period,
        start_date: toDate(sp.start_date),
        end_date: toDate(sp.end_date),
      }}
    />
  );
}