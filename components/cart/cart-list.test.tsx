import { fireEvent, render, screen } from "@testing-library/react";
import { CartList } from "./cart-list";
import { QueryProvider } from "@/components/query-provider";
import { setAuthCallbacks, setTokenGetter } from "@/lib/api";
import { ToastProvider } from "@/components/ui/toast";

const fetchMock = jest.fn();
const pushMock = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

function item(id: string, name: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    product_id: `p-${id}`,
    name,
    price: 89000,
    quantity: 1,
    subtotal: 89000,
    is_available: true,
    primary_image: null,
    ...overrides,
  };
}

function cartResponse(items: unknown[], total: number) {
  return { ok: true, status: 200, json: async () => ({ success: true, data: { items, total } }) };
}

function mockCart(items: unknown[] = [item("c1", "Buku Kas A5")], total = 89000) {
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    if (url.includes("/cart/items/") && init?.method === "DELETE") {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: null }),
      });
    }
    if (url.includes("/cart/items/") && init?.method === "PATCH") {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: null }),
      });
    }
    if (url.includes("/cart")) {
      return Promise.resolve(cartResponse(items, total));
    }
    return Promise.resolve({ ok: true, status: 200, json: async () => ({ data: null }) });
  });
}

function renderCart() {
  return render(
    <ToastProvider>
      <QueryProvider>
        <CartList />
      </QueryProvider>
    </ToastProvider>,
  );
}

describe("CartList", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    setTokenGetter(null);
    setAuthCallbacks({});
    pushMock.mockClear();
  });

  it("renders items with backend subtotal and total", async () => {
    mockCart(
      [item("c1", "Buku Kas A5", { quantity: 2, subtotal: 178000 })],
      178000,
    );
    renderCart();

    expect(await screen.findByText("Buku Kas A5")).toBeInTheDocument();
    expect(screen.getByText("Rp 89.000 × 2")).toBeInTheDocument();
    expect(screen.getAllByText("Rp 178.000").length).toBe(2);
  });

  it("renders primary image thumbnail when provided", async () => {
    mockCart([item("c1", "Buku Kas A5", { primary_image: "https://x/img.jpg" })]);
    renderCart();

    const img = (await screen.findByAltText("Buku Kas A5")) as HTMLImageElement;
    expect(img.src).toContain("img.jpg");
  });

  it("patches quantity on plus click then refetches", async () => {
    let currentQty = 1;
    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (url.includes("/cart/items/") && init?.method === "PATCH") {
        currentQty = JSON.parse(String(init.body)).quantity;
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: null }),
        });
      }
      if (url.includes("/cart")) {
        return Promise.resolve(
          cartResponse(
            [item("c1", "Buku Kas A5", { quantity: currentQty, subtotal: 89000 * currentQty })],
            89000 * currentQty,
          ),
        );
      }
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ data: null }) });
    });
    renderCart();

    await screen.findByText("Buku Kas A5");
    fireEvent.click(screen.getByRole("button", { name: "Tambah jumlah Buku Kas A5" }));

    expect(await screen.findByText("Rp 89.000 × 2")).toBeInTheDocument();
  });

  it("disables minus at quantity 1", async () => {
    mockCart();
    renderCart();

    await screen.findByText("Buku Kas A5");
    expect(
      screen.getByRole("button", { name: "Kurangi jumlah Buku Kas A5" }),
    ).toBeDisabled();
  });

  it("deletes item on remove then refetches", async () => {
    let deleted = false;
    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (url.includes("/cart/items/") && init?.method === "DELETE") {
        deleted = true;
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: null }),
        });
      }
      if (url.includes("/cart")) {
        return Promise.resolve(
          cartResponse(deleted ? [] : [item("c1", "Buku Kas A5")], deleted ? 0 : 89000),
        );
      }
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ data: null }) });
    });
    renderCart();

    await screen.findByText("Buku Kas A5");
    fireEvent.click(screen.getByRole("button", { name: "Hapus Buku Kas A5 dari keranjang" }));

    expect(await screen.findByText("Keranjang kosong")).toBeInTheDocument();
    expect(deleted).toBe(true);
  });

  it("marks unavailable items and excludes them from total", async () => {
    mockCart(
      [
        item("c1", "Buku Kas A5"),
        item("c2", "Pensil Kayu", {
          is_available: false,
          quantity: 1,
          subtotal: 15000,
        }),
      ],
      89000,
    );
    renderCart();

    expect(await screen.findByText("Tidak tersedia")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Tambah jumlah Pensil Kayu" }),
    ).toBeDisabled();
    expect(
      screen.getByText("Item tidak tersedia tidak dihitung dalam subtotal."),
    ).toBeInTheDocument();
  });

  it("shows empty state", async () => {
    mockCart([], 0);
    renderCart();

    expect(await screen.findByText("Keranjang kosong")).toBeInTheDocument();
  });

  it("shows error state with retry", async () => {
    let calls = 0;
    fetchMock.mockImplementation(() => {
      calls++;
      if (calls <= 2) return Promise.reject(new TypeError("fetch failed"));
      return Promise.resolve(cartResponse([item("c1", "Buku Kas A5")], 89000));
    });
    renderCart();

    expect(
      await screen.findByText("Gagal memuat keranjang.", {}, { timeout: 3000 }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));

    expect(
      await screen.findByText("Buku Kas A5", {}, { timeout: 3000 }),
    ).toBeInTheDocument();
  });
});