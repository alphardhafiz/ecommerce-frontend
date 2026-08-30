import { fireEvent, render, screen } from "@testing-library/react";
import { AdminDashboard } from "./dashboard";
import { QueryProvider } from "@/components/query-provider";
import { setAuthCallbacks, setTokenGetter } from "@/lib/api";

const fetchMock = jest.fn();
const replaceMock = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock }),
}));

function metrics() {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      success: true,
      data: {
        total_users: 10,
        total_products: 25,
        total_orders: 40,
        orders_by_status: { PENDING: 3, PAID: 7, COMPLETED: 30 },
        revenue: 2500000,
        low_stock: [{ id: "p1", name: "Pensil Kayu", stock: 2 }],
      },
    }),
  };
}

function mockMetrics() {
  fetchMock.mockImplementation((url: string) => {
    if (url.includes("/admin/dashboard")) return Promise.resolve(metrics());
    return Promise.resolve({ ok: true, status: 200, json: async () => ({ data: null }) });
  });
}

function renderDashboard(query: Record<string, string> = {}) {
  return render(
    <QueryProvider>
      <AdminDashboard initialQuery={query} />
    </QueryProvider>,
  );
}

describe("AdminDashboard", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    setTokenGetter(null);
    setAuthCallbacks({});
    replaceMock.mockClear();
  });

  it("renders metric cards and chart from backend", async () => {
    mockMetrics();
    renderDashboard();

    expect(await screen.findByText("10")).toBeInTheDocument();
    expect(screen.getByText("25")).toBeInTheDocument();
    expect(screen.getByText("40")).toBeInTheDocument();
    // Pending dari orders_by_status backend (card + bar chart → dua elemen "3").
    expect(screen.getAllByText("3").length).toBeGreaterThanOrEqual(2);
    // Revenue dari backend.
    expect(screen.getByText("Rp 2.500.000")).toBeInTheDocument();
    // Chart + low stock.
    expect(screen.getByText("Order per status")).toBeInTheDocument();
    expect(screen.getByText("Pensil Kayu")).toBeInTheDocument();
    expect(screen.getByText("30")).toBeInTheDocument();
  });

  it("updates URL when period filter clicked", async () => {
    mockMetrics();
    renderDashboard();

    await screen.findByText("10");
    fireEvent.click(screen.getByRole("button", { name: "7 hari" }));
    expect(replaceMock).toHaveBeenCalledWith("/admin/dashboard?period=7d");
  });

  it("applies custom date range via URL", async () => {
    mockMetrics();
    renderDashboard();

    await screen.findByText("10");
    fireEvent.change(screen.getByLabelText("Dari"), { target: { value: "2026-08-01" } });
    fireEvent.change(screen.getByLabelText("Sampai"), { target: { value: "2026-08-30" } });
    fireEvent.click(screen.getByRole("button", { name: "Terapkan" }));
    expect(replaceMock).toHaveBeenCalledWith(
      "/admin/dashboard?start_date=2026-08-01&end_date=2026-08-30",
    );
  });

  it("shows error state with retry", async () => {
    let calls = 0;
    fetchMock.mockImplementation(() => {
      calls++;
      if (calls <= 2) return Promise.reject(new TypeError("fetch failed"));
      return Promise.resolve(metrics());
    });
    renderDashboard();

    expect(
      await screen.findByText("Gagal memuat metrik dashboard.", {}, { timeout: 3000 }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));

    expect(
      await screen.findByText("10", {}, { timeout: 3000 }),
    ).toBeInTheDocument();
  });
});