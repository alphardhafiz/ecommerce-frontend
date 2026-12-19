import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryProvider } from "@/components/query-provider";
import { ToastProvider } from "@/components/ui/toast";
import { setAuthCallbacks, setTokenGetter } from "@/lib/api";
import type { OrderDetail } from "@/lib/orders";
import { OrdersAdmin } from "./orders";

const fetchMock = jest.fn();
const order: OrderDetail = {
  id: "order-1", status: "PAID", total_amount: 50000, recipient_name: "Budi",
  phone: "08123456789", shipping_address: "Jalan Melati 1", created_at: "2026-12-19T09:00:00Z",
  expired_at: null, payment: null,
  items: [{ id: "item-1", product_id: "p1", product_name: "Notebook", price: 50000, quantity: 1, subtotal: 50000 }],
};

function mockApi(orders: OrderDetail[], conflict = false) {
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    if (init?.method === "PATCH") {
      if (conflict) return Promise.resolve({ ok: false, status: 409, json: async () => ({ code: "INVALID_STATUS_TRANSITION" }) });
      const target = JSON.parse(String(init.body)).status;
      orders.find((item) => item.id === url.split("/").at(-2))!.status = target;
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ success: true, data: null }) });
    }
    const params = new URL(url, "http://localhost").searchParams;
    const page = Number(params.get("page"));
    const status = params.get("status");
    const filtered = orders.filter((item) => !status || item.status === status);
    return Promise.resolve({ ok: true, status: 200, json: async () => ({
      success: true, data: filtered.slice((page - 1) * 12, page * 12),
      meta: { page, limit: 12, total: filtered.length, total_pages: Math.ceil(filtered.length / 12) },
    }) });
  });
}

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  setTokenGetter(null);
  setAuthCallbacks({});
});

function renderAdmin() {
  return render(<QueryProvider><ToastProvider><OrdersAdmin /></ToastProvider></QueryProvider>);
}

it("filters and paginates orders, then resets to page one", async () => {
  mockApi([...Array.from({ length: 12 }, (_, index) => ({ ...order, id: `paid-${index}` })), { ...order, id: "pending", status: "PENDING" }]);
  renderAdmin();
  fireEvent.click(await screen.findByRole("button", { name: "Berikutnya" }));
  expect(await screen.findByText("pending")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Status"), { target: { value: "PAID" } });
  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/admin/orders?page=1&limit=12&status=PAID", expect.anything()));
  expect(await screen.findByText("paid-0")).toBeInTheDocument();
});

it("shows details and confirms a valid transition", async () => {
  mockApi([{ ...order }]);
  renderAdmin();
  fireEvent.click(await screen.findByRole("button", { name: "Detail" }));
  expect(screen.getByRole("dialog")).toHaveTextContent("Jalan Melati 1");
  expect(screen.getByRole("dialog")).toHaveTextContent("Notebook");
  fireEvent.click(within(screen.getByRole("dialog")).getAllByRole("button", { name: "Tutup" })[1]);
  fireEvent.click(screen.getByRole("button", { name: "Proses" }));
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Batal" }));
  expect(fetchMock).not.toHaveBeenCalledWith("/api/admin/orders/order-1/status", expect.anything());
  fireEvent.click(screen.getByRole("button", { name: "Proses" }));
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Konfirmasi" }));
  expect(await screen.findByText("Status order diperbarui menjadi PROCESSING.")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith("/api/admin/orders/order-1/status", expect.objectContaining({ method: "PATCH", body: JSON.stringify({ status: "PROCESSING" }) }));
});

it("hides actions for final statuses and refreshes on conflict", async () => {
  mockApi([{ ...order, status: "COMPLETED" }, { ...order, id: "order-2" }], true);
  renderAdmin();
  expect(await screen.findByText("order-2")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "COMPLETED" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Batalkan" }));
  expect(screen.getByRole("dialog")).toHaveTextContent("refund manual");
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Konfirmasi" }));
  expect(await screen.findByText("Status order sudah berubah. Daftar diperbarui.")).toBeInTheDocument();
  await waitFor(() => expect(fetchMock.mock.calls.filter(([url]) => String(url).startsWith("/api/admin/orders?"))).toHaveLength(2));
});
