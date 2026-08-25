import { fireEvent, render, screen } from "@testing-library/react";
import { WishlistGrid } from "./wishlist-grid";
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
    product_id: id,
    product_name: name,
    price: 89000,
    stock: 5,
    in_stock: true,
    is_active: true,
    primary_image: null,
    added_at: "2026-08-24T10:00:00Z",
    ...overrides,
  };
}

function mockApi(items: unknown[] = [item("p1", "Buku Kas A5")]) {
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    if (url.includes("/wishlist") && init?.method === "DELETE") {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: null }),
      });
    }
    if (url.includes("/wishlist")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: items }),
      });
    }
    return Promise.resolve({ ok: true, status: 200, json: async () => ({ data: null }) });
  });
}

function renderGrid() {
  return render(
    <ToastProvider>
      <QueryProvider>
        <WishlistGrid />
      </QueryProvider>
    </ToastProvider>,
  );
}

describe("WishlistGrid", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    setTokenGetter(null);
    setAuthCallbacks({});
  });

  it("renders wishlist items with link to product", async () => {
    mockApi([item("p1", "Buku Kas A5")]);
    renderGrid();

    const card = await screen.findByRole("link", { name: /Buku Kas A5/ });
    expect(card).toHaveAttribute("href", "/products/p1");
    expect(screen.getByText("Rp 89.000")).toBeInTheDocument();
  });

  it("renders primary image when provided", async () => {
    mockApi([item("p1", "Buku Kas A5", { primary_image: "https://x/img.jpg" })]);
    renderGrid();

    const img = (await screen.findByAltText("Buku Kas A5")) as HTMLImageElement;
    expect(img.src).toContain("img.jpg");
  });

  it("shows out-of-stock indicator", async () => {
    mockApi([item("p1", "Buku Kas A5", { stock: 0, in_stock: false })]);
    renderGrid();

    expect(await screen.findByText("Habis")).toBeInTheDocument();
  });

  it("shows inactive indicator", async () => {
    mockApi([item("p1", "Buku Kas A5", { is_active: false })]);
    renderGrid();

    expect(await screen.findByText("Tidak aktif")).toBeInTheDocument();
  });

  it("removes item via DELETE then refetches list", async () => {
    let deleted = false;
    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (url.includes("/wishlist") && init?.method === "DELETE") {
        deleted = true;
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: null }),
        });
      }
      if (url.includes("/wishlist")) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: deleted ? [] : [item("p1", "Buku Kas A5")],
          }),
        });
      }
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ data: null }) });
    });
    renderGrid();

    await screen.findByRole("link", { name: /Buku Kas A5/ });
    fireEvent.click(screen.getByRole("button", { name: "Hapus Buku Kas A5 dari wishlist" }));

    expect(await screen.findByText("Wishlist kosong")).toBeInTheDocument();
    expect(deleted).toBe(true);
  });

  it("shows empty state", async () => {
    mockApi([]);
    renderGrid();

    expect(await screen.findByText("Wishlist kosong")).toBeInTheDocument();
  });

  it("shows error state with retry", async () => {
    let calls = 0;
    fetchMock.mockImplementation(() => {
      calls++;
      if (calls <= 2) return Promise.reject(new TypeError("fetch failed"));
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: [item("p1", "Buku Kas A5")] }),
      });
    });
    renderGrid();

    expect(
      await screen.findByText("Gagal memuat wishlist.", {}, { timeout: 3000 }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));

    expect(
      await screen.findByRole("link", { name: /Buku Kas A5/ }, { timeout: 3000 }),
    ).toBeInTheDocument();
  });
});