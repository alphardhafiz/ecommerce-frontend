import { fireEvent, render, screen } from "@testing-library/react";
import Home from "./page";
import { QueryProvider } from "@/components/query-provider";
import { setAuthCallbacks, setTokenGetter } from "@/lib/api";

const fetchMock = jest.fn();

function category(id: string, name: string) {
  return { id, name, slug: name.toLowerCase() };
}

function product(id: string, name: string, price: number, stock: number) {
  return {
    id,
    name,
    price,
    stock,
    primary_image: null,
    category: { id: "c1", name: "Buku Tulis & Notebook" },
  };
}

function mockApi() {
  fetchMock.mockImplementation((url: string) => {
    if (url.includes("/categories")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: [
            category("c1", "Buku Tulis & Notebook"),
            category("c2", "Pena & Pensil"),
          ],
          meta: null,
        }),
      });
    }
    if (url.includes("/products")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: [
            product("p1", "Buku Kas A5", 89000, 12),
            product("p2", "Pensil kayu set 6", 35000, 0),
          ],
          meta: { page: 1, limit: 8, total: 2, total_pages: 1 },
        }),
      });
    }
    return Promise.resolve({ ok: true, status: 200, json: async () => ({ data: null }) });
  });
}

function renderHome() {
  return render(
    <QueryProvider>
      <Home />
    </QueryProvider>,
  );
}

describe("Home", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    setTokenGetter(null);
    setAuthCallbacks({});
  });

  it("renders hero headline, category chips, and product cards", async () => {
    mockApi();
    renderHome();

    expect(
      screen.getByRole("heading", { level: 1 }),
    ).toHaveTextContent("kertas & kayu");

    expect(
      await screen.findByRole("link", { name: "Buku Tulis & Notebook" }),
    ).toHaveAttribute("href", "/products?category_id=c1");

    const card = await screen.findByRole("link", { name: /Buku Kas A5/ });
    expect(card).toHaveAttribute("href", "/products/p1");
    expect(screen.getByText("Rp 89.000")).toBeInTheDocument();
    expect(screen.getByText("Habis")).toBeInTheDocument();
  });

  it("shows error state with retry when products fail", async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url.includes("/categories")) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: [], meta: null }),
        });
      }
      return Promise.reject(new TypeError("fetch failed"));
    });

    renderHome();

    // React Query retry:1 — isError baru muncul setelah retry (~1s).
    expect(
      await screen.findByText("Gagal memuat produk.", {}, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Coba lagi" }),
    ).toBeInTheDocument();
  });

  it("shows empty state when no products", async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url.includes("/categories")) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: [], meta: null }),
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: [],
          meta: { page: 1, limit: 8, total: 0, total_pages: 0 },
        }),
      });
    });

    renderHome();

    expect(await screen.findByText("Belum ada produk")).toBeInTheDocument();
  });

  it("shows category error with retry on home", async () => {
    let catCalls = 0;
    fetchMock.mockImplementation((url: string) => {
      if (url.includes("/categories")) {
        catCalls++;
        if (catCalls <= 2) {
          return Promise.reject(new TypeError("fetch failed"));
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: [category("c1", "Buku Tulis & Notebook")],
            meta: null,
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: [],
          meta: { page: 1, limit: 8, total: 0, total_pages: 0 },
        }),
      });
    });

    renderHome();

    expect(
      await screen.findByText("Kategori gagal dimuat.", {}, { timeout: 3000 }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));

    expect(
      await screen.findByRole("link", { name: "Buku Tulis & Notebook" }, { timeout: 3000 }),
    ).toBeInTheDocument();
  });
});