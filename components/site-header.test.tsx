import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SiteHeader } from "./site-header";
import { AuthProvider } from "@/contexts/auth";
import { QueryProvider } from "@/components/query-provider";
import { setAuthCallbacks, setTokenGetter } from "@/lib/api";

const fetchMock = jest.fn();
const replaceMock = jest.fn();
const pushMock = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock, push: pushMock }),
}));

function sessionResponse(role = "user") {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      success: true,
      data: {
        access_token: "t",
        expires_in: 900,
        user: { id: "1", name: "Budi", role },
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

function cartResponse(items: unknown[], total = 0) {
  return {
    ok: true,
    status: 200,
    json: async () => ({ success: true, data: { items, total }, meta: null }),
  };
}

function renderHeader() {
  return render(
    <QueryProvider>
      <AuthProvider>
        <SiteHeader />
      </AuthProvider>
    </QueryProvider>,
  );
}

describe("SiteHeader auth state", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    replaceMock.mockClear();
    pushMock.mockClear();
    setTokenGetter(null);
    setAuthCallbacks({});
  });

  it("shows Masuk and Daftar links when anonymous", async () => {
    fetchMock.mockResolvedValueOnce(anonymousResponse() as Response);

    renderHeader();

    expect(await screen.findByRole("link", { name: "Daftar" })).toHaveAttribute(
      "href",
      "/register",
    );
    expect(screen.getByRole("link", { name: "Masuk" })).toHaveAttribute(
      "href",
      "/login",
    );
    expect(screen.queryByRole("button", { name: "Keluar" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Keranjang" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Wishlist" })).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(/item di keranjang/),
    ).not.toBeInTheDocument();
  });

  it("shows user name with account menu when authenticated", async () => {
    fetchMock.mockResolvedValueOnce(sessionResponse() as Response); // hydrate
    fetchMock.mockResolvedValueOnce(cartResponse([]) as Response); // cart

    renderHeader();

    const trigger = await screen.findByRole("button", { name: /Budi/ });
    expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    fireEvent.click(trigger);

expect(screen.getByRole("menuitem", { name: "Alamat" })).toHaveAttribute(
      "href",
      "/addresses",
    );
    expect(screen.getByRole("menuitem", { name: "Pesanan" })).toHaveAttribute(
      "href",
      "/orders",
    );
    expect(screen.getByRole("menuitem", { name: "Keluar" })).toBeInTheDocument();
    // Bukan admin → tanpa item Dashboard.
    expect(
      screen.queryByRole("menuitem", { name: "Dashboard" }),
    ).not.toBeInTheDocument();
  });

  it("shows Dashboard menu item for admin role", async () => {
    fetchMock.mockResolvedValueOnce(sessionResponse("admin") as Response); // hydrate
    fetchMock.mockResolvedValueOnce(cartResponse([]) as Response); // cart

    renderHeader();

    fireEvent.click(await screen.findByRole("button", { name: /Budi/ }));
    expect(screen.getByRole("menuitem", { name: "Dashboard" })).toHaveAttribute(
      "href",
      "/admin/dashboard",
    );
  });

  it("calls /auth/logout and returns to anonymous on Keluar", async () => {
    fetchMock.mockResolvedValueOnce(sessionResponse() as Response); // hydrate
    fetchMock.mockResolvedValueOnce(cartResponse([]) as Response); // cart
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ success: true, data: null, meta: null }),
    } as Response); // logout

    renderHeader();
    fireEvent.click(await screen.findByRole("button", { name: /Budi/ }));

    fireEvent.click(screen.getByRole("menuitem", { name: "Keluar" }));

    await waitFor(() =>
      expect(screen.queryByText("Budi")).not.toBeInTheDocument(),
    );
    expect(
      fetchMock.mock.calls.find(([url]) => String(url).includes("/auth/logout")),
    ).toBeTruthy();
    expect(await screen.findByRole("link", { name: "Daftar" })).toBeInTheDocument();
  });

  it("shows wishlist and cart links when authenticated", async () => {
    fetchMock.mockResolvedValueOnce(sessionResponse() as Response); // hydrate
    fetchMock.mockResolvedValueOnce(cartResponse([]) as Response); // cart

    renderHeader();

    expect(await screen.findByRole("link", { name: "Wishlist" })).toHaveAttribute(
      "href",
      "/wishlist",
    );
    expect(screen.getByRole("link", { name: "Keranjang" })).toHaveAttribute(
      "href",
      "/cart",
    );
  });

  it("shows total quantity badge on cart icon when cart has items", async () => {
    fetchMock.mockResolvedValueOnce(sessionResponse() as Response); // hydrate
    fetchMock.mockResolvedValueOnce(
      cartResponse([
        { id: "c1", quantity: 2, is_available: true },
        { id: "c2", quantity: 1, is_available: true },
      ]) as Response,
    ); // cart

    renderHeader();

    const badge = await screen.findByLabelText("3 item di keranjang");
    expect(badge).toHaveTextContent("3");
  });

  it("shows no badge when cart is empty or anonymous", async () => {
    fetchMock.mockResolvedValueOnce(sessionResponse() as Response); // hydrate
    fetchMock.mockResolvedValueOnce(cartResponse([]) as Response); // cart kosong

    renderHeader();

    await screen.findByText("Budi");
    expect(
      screen.queryByLabelText(/item di keranjang/),
    ).not.toBeInTheDocument();
  });

  it("submits search to product listing URL", () => {
    fetchMock.mockReturnValue(new Promise(() => {}));

    renderHeader();
    fireEvent.change(screen.getByLabelText("Cari produk"), {
      target: { value: "pensil kayu" },
    });
    fireEvent.submit(screen.getByRole("search"));

    expect(pushMock).toHaveBeenCalledWith("/products?search=pensil%20kayu");
  });

  // Test loading diletakkan terakhir: fetch yang tak pernah settle mewarisi
  // refreshPromise module-level; diletakkan di akhir agar tidak mengotori
  // test lain (pola sama dengan guard.test.tsx).
  it("shows nothing in the auth slot while hydrating", () => {
    fetchMock.mockReturnValue(new Promise(() => {})); // tidak pernah resolve

    renderHeader();

    expect(screen.queryByRole("link", { name: "Masuk" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Daftar" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Keluar" })).not.toBeInTheDocument();
    expect(screen.queryByText("Budi")).not.toBeInTheDocument();
  });
});