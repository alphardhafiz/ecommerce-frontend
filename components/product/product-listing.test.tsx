import { fireEvent, render, screen } from "@testing-library/react";
import { ProductListing } from "./product-listing";
import { QueryProvider } from "@/components/query-provider";
import { setAuthCallbacks, setTokenGetter } from "@/lib/api";

const fetchMock = jest.fn();
const replaceMock = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock }),
}));

function category(id: string, name: string) {
  return { id, name, slug: name.toLowerCase() };
}

function product(id: string, name: string, price: number) {
  return {
    id,
    name,
    price,
    stock: 5,
    primary_image: null,
    category: { id: "c1", name: "Buku Tulis & Notebook" },
  };
}

function mockApi(totalPages = 2, data = [product("p1", "Buku Kas A5", 89000)]) {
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
          data,
          meta: { page: 1, limit: 12, total: data.length, total_pages: totalPages },
        }),
      });
    }
    return Promise.resolve({ ok: true, status: 200, json: async () => ({ data: null }) });
  });
}

function renderListing(params: Record<string, unknown> = {}) {
  return render(
    <QueryProvider>
      <ProductListing initialParams={params} />
    </QueryProvider>,
  );
}

describe("ProductListing", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    replaceMock.mockClear();
    setTokenGetter(null);
    setAuthCallbacks({});
  });

  it("renders product grid with pagination info", async () => {
    mockApi();
    renderListing();

    const card = await screen.findByRole("link", { name: /Buku Kas A5/ });
    expect(card).toHaveAttribute("href", "/products/p1");
    expect(screen.getByText("1 produk")).toBeInTheDocument();
    expect(screen.getByText("Halaman 1 dari 2")).toBeInTheDocument();
  });

  it("updates URL when sort changes", async () => {
    mockApi();
    renderListing();

    await screen.findByRole("link", { name: /Buku Kas A5/ });
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "price_asc" },
    });

    expect(replaceMock).toHaveBeenCalledWith("/products?sort=price_asc");
  });

  it("updates URL when paginating next", async () => {
    mockApi();
    renderListing();

    await screen.findByRole("link", { name: /Buku Kas A5/ });
    fireEvent.click(screen.getByRole("button", { name: "Berikutnya" }));

    expect(replaceMock).toHaveBeenCalledWith("/products?page=2");
  });

  it("updates URL when toggling stock filter", async () => {
    mockApi();
    renderListing();

    await screen.findByRole("link", { name: /Buku Kas A5/ });
    fireEvent.click(screen.getByRole("checkbox", { name: "Hanya stok tersedia" }));

    expect(replaceMock).toHaveBeenCalledWith("/products?in_stock=true");
  });

  it("shows empty state with clear filter action", async () => {
    mockApi(0, []);
    renderListing({ category_id: "c1" });

    expect(await screen.findByText("Tidak ada produk yang cocok")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Hapus filter" }));
    expect(replaceMock).toHaveBeenCalledWith("/products");
  });

  it("shows category error with retry in sidebar", async () => {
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
      if (url.includes("/products")) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: [product("p1", "Buku Kas A5", 89000)],
            meta: { page: 1, limit: 9, total: 1, total_pages: 1 },
          }),
        });
      }
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ data: null }) });
    });

    renderListing();

    expect(
      await screen.findByText("Kategori gagal dimuat.", {}, { timeout: 3000 }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));

    expect(
      await screen.findByRole("button", { name: "Buku Tulis & Notebook" }, { timeout: 3000 }),
    ).toBeInTheDocument();
  });
});