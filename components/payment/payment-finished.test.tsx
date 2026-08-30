import { act, fireEvent, render, screen } from "@testing-library/react";
import { PaymentFinished } from "./payment-finished";
import { QueryProvider } from "@/components/query-provider";
import { AuthProvider } from "@/contexts/auth";
import { setAuthCallbacks, setTokenGetter } from "@/lib/api";

const fetchMock = jest.fn();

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
    }),
  };
}

function orderResponse(status: string) {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      success: true,
      data: {
        id: "o1",
        status,
        total_amount: 120000,
        recipient_name: "Budi",
        phone: "08123456789",
        shipping_address: "Jl. Contoh No. 1",
        expired_at: null,
        created_at: "2026-08-29T10:00:00Z",
        items: [],
      },
    }),
  };
}

function mockOrder(status: string) {
  fetchMock.mockImplementation((url: string) => {
    if (url.includes("/auth/refresh")) return Promise.resolve(sessionResponse());
    if (url.includes("/orders/")) return Promise.resolve(orderResponse(status));
    return Promise.resolve({ ok: true, status: 200, json: async () => ({ data: null }) });
  });
}

function renderPage(orderId = "o1") {
  return render(
    <QueryProvider>
      <AuthProvider>
        <PaymentFinished orderId={orderId} />
      </AuthProvider>
    </QueryProvider>,
  );
}

describe("PaymentFinished", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    setTokenGetter(null);
    setAuthCallbacks({});
  });

  it("shows success for PAID", async () => {
    mockOrder("PAID");
    renderPage();

    expect(await screen.findByText("Pembayaran berhasil")).toBeInTheDocument();
    expect(screen.getByText(/Pesanan #o1/)).toBeInTheDocument();
  });

  it("shows success for PROCESSING too", async () => {
    mockOrder("PROCESSING");
    renderPage();

    expect(await screen.findByText("Pembayaran berhasil")).toBeInTheDocument();
  });

  it("shows pending for PENDING", async () => {
    mockOrder("PENDING");
    renderPage();

    expect(await screen.findByText("Menunggu pembayaran")).toBeInTheDocument();
  });

  it("shows expired for EXPIRED", async () => {
    mockOrder("EXPIRED");
    renderPage();

    expect(
      await screen.findByText("Pembayaran kedaluwarsa"),
    ).toBeInTheDocument();
  });

  it("shows not found when order id is missing", async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url.includes("/auth/refresh")) {
        return Promise.resolve(sessionResponse());
      }
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ data: null }) });
    });
    renderPage("");

    expect(screen.getByText("Status tidak ditemukan")).toBeInTheDocument();
    // Flush auth hydrate — refreshPromise module-level tidak boleh bocor
    // (rejected) ke test berikutnya.
    await act(async () => {});
  });

  it("shows error state with retry", async () => {
    let calls = 0;
    fetchMock.mockImplementation((url: string) => {
      if (url.includes("/auth/refresh")) {
        return Promise.resolve(sessionResponse());
      }
      calls++;
      if (calls <= 1) return Promise.reject(new TypeError("fetch failed"));
      return Promise.resolve(orderResponse("PAID"));
    });
    renderPage();

    expect(
      await screen.findByText("Gagal memuat status pesanan.", {}, { timeout: 3000 }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));

    expect(
      await screen.findByText("Pembayaran berhasil", {}, { timeout: 3000 }),
    ).toBeInTheDocument();
  });
});