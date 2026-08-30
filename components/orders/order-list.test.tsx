import { fireEvent, render, screen } from "@testing-library/react";
import { OrderList } from "./order-list";
import { QueryProvider } from "@/components/query-provider";
import { setAuthCallbacks, setTokenGetter } from "@/lib/api";

const fetchMock = jest.fn();
const replaceMock = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock, push: replaceMock }),
}));

function order(id: string, status: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    status,
    total_amount: 120000,
    recipient_name: "Budi",
    phone: "08123456789",
    shipping_address: "Jl. Contoh No. 1",
    expired_at: null,
    created_at: "2026-08-29T10:00:00Z",
    items: [{ id: "i1", product_id: "p1", product_name: "Buku", price: 120000, quantity: 1, subtotal: 120000 }],
    ...overrides,
  };
}

function mockOrders(orders: unknown[], totalPages = 1) {
  fetchMock.mockImplementation((url: string) => {
    if (url.includes("/orders")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: orders,
          meta: { page: 1, limit: 10, total: orders.length, total_pages: totalPages },
        }),
      });
    }
    return Promise.resolve({ ok: true, status: 200, json: async () => ({ data: null }) });
  });
}

function renderList(page = 1) {
  return render(
    <QueryProvider>
      <OrderList initialPage={page} />
    </QueryProvider>,
  );
}

describe("OrderList", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    setTokenGetter(null);
    setAuthCallbacks({});
    replaceMock.mockClear();
  });

  it("renders orders with status badge, backend total, and detail link", async () => {
    mockOrders([order("o1", "PENDING")]);
    renderList();

    expect(await screen.findByText("#o1")).toBeInTheDocument();
    expect(screen.getByText("Menunggu pembayaran")).toBeInTheDocument();
    expect(screen.getByText("Rp 120.000")).toBeInTheDocument();
    expect(screen.getByText("1 item")).toBeInTheDocument();
    // Tanggal + jam (timezone test environment menentukan angka jam).
    expect(screen.getByText(/29 Agustus 2026/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /#o1/ }),
    ).toHaveAttribute("href", "/orders/o1");
  });

  it("maps every status to its badge label", async () => {
    mockOrders([
      order("o1", "PAID"),
      order("o2", "PROCESSING"),
      order("o3", "SHIPPED"),
      order("o4", "COMPLETED"),
      order("o5", "CANCELLED"),
      order("o6", "EXPIRED"),
    ]);
    renderList();

    expect(await screen.findByText("Dibayar")).toBeInTheDocument();
    expect(screen.getByText("Diproses")).toBeInTheDocument();
    expect(screen.getByText("Dikirim")).toBeInTheDocument();
    expect(screen.getByText("Selesai")).toBeInTheDocument();
    expect(screen.getByText("Dibatalkan")).toBeInTheDocument();
    expect(screen.getByText("Kedaluwarsa")).toBeInTheDocument();
  });

  it("paginates via URL when multiple pages", async () => {
    mockOrders([order("o1", "PENDING")], 2);
    renderList();

    await screen.findByText("#o1");
    fireEvent.click(screen.getByRole("button", { name: "Berikutnya" }));
    expect(replaceMock).toHaveBeenCalledWith("/orders?page=2");
  });

  it("shows empty state", async () => {
    mockOrders([]);
    renderList();

    expect(await screen.findByText("Belum ada pesanan")).toBeInTheDocument();
  });

  it("shows error state with retry", async () => {
    let calls = 0;
    fetchMock.mockImplementation(() => {
      calls++;
      // retry: 1 → error setelah 2 percobaan gagal; refetch ke-3 sukses.
      if (calls <= 2) return Promise.reject(new TypeError("fetch failed"));
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: [order("o1", "PAID")],
          meta: { page: 1, limit: 10, total: 1, total_pages: 1 },
        }),
      });
    });
    renderList();

    expect(
      await screen.findByText("Gagal memuat pesanan.", {}, { timeout: 3000 }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));

    expect(
      await screen.findByText("#o1", {}, { timeout: 3000 }),
    ).toBeInTheDocument();
  });
});