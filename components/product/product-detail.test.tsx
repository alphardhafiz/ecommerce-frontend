import { fireEvent, render, screen } from "@testing-library/react";
import { ProductDetail } from "./product-detail";
import { QueryProvider } from "@/components/query-provider";
import { AuthProvider } from "@/contexts/auth";
import { ToastProvider } from "@/components/ui/toast";
import { setAuthCallbacks, setTokenGetter } from "@/lib/api";

const fetchMock = jest.fn();
const pushMock = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

function detailResponse(overrides: Record<string, unknown> = {}) {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      success: true,
      data: {
        id: "p1",
        name: "Buku Kas A5",
        description: "Jahit tangan, sampul kraft.",
        price: 89000,
        stock: 12,
        in_stock: true,
        is_active: true,
        category: { id: "c1", name: "Buku Tulis & Notebook" },
        images: [
          { id: "i1", url: "https://x/img1.jpg", is_primary: true, order: 0 },
          { id: "i2", url: "https://x/img2.jpg", is_primary: false, order: 1 },
        ],
        ...overrides,
      },
      meta: null,
    }),
  };
}

function anonymousResponse() {
  return {
    ok: false,
    status: 401,
    json: async () => ({
      success: false,
      code: "INVALID_REFRESH_TOKEN",
      message: "gagal",
      errors: [],
    }),
  };
}

function sessionResponse() {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      success: true,
      data: {
        access_token: "t",
        expires_in: 900,
        user: { id: "1", name: "Budi", role: "user" },
      },
      meta: null,
    }),
  };
}

function renderDetail(detail: unknown, hydrate: unknown = anonymousResponse()) {
  fetchMock.mockImplementation((url: string) => {
    if (url.includes("/auth/refresh")) return Promise.resolve(hydrate as Response);
    if (url.includes("/api/products/")) return Promise.resolve(detail as Response);
    return Promise.resolve({ ok: true, status: 200, json: async () => ({ data: null }) });
  });
  return render(
    <QueryProvider>
      <AuthProvider>
        <ToastProvider>
          <ProductDetail productId="p1" />
        </ToastProvider>
      </AuthProvider>
    </QueryProvider>,
  );
}

describe("ProductDetail", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    pushMock.mockClear();
    setTokenGetter(null);
    setAuthCallbacks({});
  });

  it("renders name, price, description, and gallery", async () => {
    renderDetail(detailResponse());

    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent(
      "Buku Kas A5",
    );
    expect(screen.getByText("Rp 89.000")).toBeInTheDocument();
    expect(screen.getByText("Jahit tangan, sampul kraft.")).toBeInTheDocument();
    expect(screen.getByText("Buku Tulis & Notebook")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Gambar 1" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Gambar 2" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Tambah ke keranjang" }),
    ).not.toBeDisabled();
  });

  it("disables add-to-cart and marks sold out when stock is 0", async () => {
    renderDetail(detailResponse({ stock: 0, in_stock: false }));

    expect(await screen.findByText("Habis")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Stok habis" }),
    ).toBeDisabled();
  });

  it("redirects anonymous user to login on add-to-cart", async () => {
    renderDetail(detailResponse());

    fireEvent.click(
      await screen.findByRole("button", { name: "Tambah ke keranjang" }),
    );
    expect(pushMock).toHaveBeenCalledWith("/login");
  });

  it("shows placeholder info toast when authenticated", async () => {
    renderDetail(detailResponse(), sessionResponse());

    fireEvent.click(
      await screen.findByRole("button", { name: "Tambah ke keranjang" }),
    );
    expect(
      await screen.findByText("Keranjang akan tersedia di fase berikutnya."),
    ).toBeInTheDocument();
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("switches main image when thumbnail clicked", async () => {
    renderDetail(detailResponse());

    const img = (await screen.findAllByRole("img"))[0] as HTMLImageElement;
    fireEvent.click(screen.getByRole("button", { name: "Gambar 2" }));
    expect(img.src).toContain("img2.jpg");
  });

  it("shows error state on 404", async () => {
    renderDetail({
      ok: false,
      status: 404,
      json: async () => ({
        success: false,
        code: "PRODUCT_NOT_FOUND",
        message: "Product not found",
        errors: [],
      }),
    });

    expect(
      await screen.findByText("Produk tidak ditemukan atau gagal dimuat."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Coba lagi" })).toBeInTheDocument();
  });
});