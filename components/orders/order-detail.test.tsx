import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { OrderDetail } from "./order-detail";
import { QueryProvider } from "@/components/query-provider";
import { AuthProvider } from "@/contexts/auth";
import { ToastProvider } from "@/components/ui/toast";
import { setAuthCallbacks, setTokenGetter } from "@/lib/api";

const fetchMock = jest.fn();
const pushMock = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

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

function orderResponse(
  status: string,
  expiredAt: string | null = null,
  payment: unknown = null,
) {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      success: true,
      data: {
        id: "o1",
        status,
        total_amount: 178000,
        recipient_name: "Budi",
        phone: "08123456789",
        shipping_address: "Jl. Contoh No. 1, Jakarta, DKI Jakarta 12345",
        expired_at: expiredAt,
        created_at: "2026-08-29T10:00:00Z",
        payment,
        items: [
          { id: "i1", product_id: "p1", product_name: "Buku Kas A5", price: 89000, quantity: 2, subtotal: 178000 },
        ],
      },
    }),
  };
}

function mockDetail(status: string) {
  fetchMock.mockImplementation((url: string) => {
    if (url.includes("/auth/refresh")) return Promise.resolve(sessionResponse());
    if (url.includes("/orders/o1/cancel")) {
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ success: true, data: null }) });
    }
    if (url.includes("/orders/")) return Promise.resolve(orderResponse(status));
    return Promise.resolve({ ok: true, status: 200, json: async () => ({ data: null }) });
  });
}

function renderDetail() {
  return render(
    <ToastProvider>
      <QueryProvider>
        <AuthProvider>
          <OrderDetail orderId="o1" />
        </AuthProvider>
      </QueryProvider>
    </ToastProvider>,
  );
}

describe("OrderDetail", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    setTokenGetter(null);
    setAuthCallbacks({});
    pushMock.mockClear();
  });

  it("renders items, total, address, and timeline for PENDING", async () => {
    mockDetail("PENDING");
    renderDetail();

    expect(await screen.findByText("Detail Pesanan")).toBeInTheDocument();
    expect(screen.getByText(/Buku Kas A5/)).toBeInTheDocument();
    // Subtotal item + total = 178.000 dua kali (sama-sama dari backend).
    expect(screen.getAllByText("Rp 178.000").length).toBe(2);
    expect(screen.getByText("Budi")).toBeInTheDocument();
    expect(screen.getByText(/Jl\. Contoh No\. 1/)).toBeInTheDocument();
    // Timeline: semua langkah tampil, status berjalan ditandai.
    // "Menunggu pembayaran" muncul 2×: badge + langkah timeline.
    expect(screen.getAllByText("Menunggu pembayaran").length).toBe(2);
    expect(screen.getByText("Dibayar")).toBeInTheDocument();
    expect(screen.getByText("Selesai")).toBeInTheDocument();
  });

  it("shows cancel button only for PENDING and cancels after confirmation", async () => {
    let currentStatus = "PENDING";
    fetchMock.mockImplementation((url: string) => {
      if (url.includes("/auth/refresh")) return Promise.resolve(sessionResponse());
      if (url.includes("/orders/o1/cancel")) {
        currentStatus = "CANCELLED";
        return Promise.resolve({ ok: true, status: 200, json: async () => ({ success: true, data: null }) });
      }
      if (url.includes("/orders/")) return Promise.resolve(orderResponse(currentStatus));
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ data: null }) });
    });
    renderDetail();

    fireEvent.click(await screen.findByRole("button", { name: "Batalkan pesanan" }));

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Batalkan pesanan?");
    fireEvent.click(within(dialog).getByRole("button", { name: "Batalkan pesanan" }));

    // Badge + judul terminal "Dibatalkan".
    await waitFor(() =>
      expect(screen.getAllByText("Dibatalkan").length).toBeGreaterThan(0),
    );
    expect(
      screen.queryByRole("button", { name: "Batalkan pesanan" }),
    ).not.toBeInTheDocument();
  });

  it("does not show cancel button when not PENDING", async () => {
    mockDetail("PAID");
    renderDetail();

    await screen.findByText("Detail Pesanan");
    expect(
      screen.queryByRole("button", { name: "Batalkan pesanan" }),
    ).not.toBeInTheDocument();
    // Badge + langkah timeline "Dibayar" (dua elemen).
    expect(screen.getAllByText("Dibayar").length).toBeGreaterThan(0);
  });

  it("shows terminal status info instead of empty card for EXPIRED", async () => {
    mockDetail("EXPIRED");
    renderDetail();

    await screen.findByText("Detail Pesanan");
    // Badge + judul status di card Status.
    expect(screen.getAllByText("Kedaluwarsa").length).toBeGreaterThan(0);
    expect(
      screen.getByText(
        "Waktu pembayaran telah habis dan stok produk dikembalikan.",
      ),
    ).toBeInTheDocument();
    // Tidak ada langkah alur progresif (mis. "Dibayar") di card status.
    expect(screen.queryByText("Dibayar")).not.toBeInTheDocument();
  });

  it("shows payment deadline from backend for PENDING order", async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url.includes("/auth/refresh")) return Promise.resolve(sessionResponse());
      if (url.includes("/orders/")) {
        return Promise.resolve(
          orderResponse("PENDING", "2026-08-30T23:59:00Z", {
            snap_token: "tok",
            redirect_url: "https://app.sandbox.midtrans.com/snap/v3/redirection/tok",
          }),
        );
      }
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ data: null }) });
    });
    renderDetail();

    await screen.findByText("Detail Pesanan");
    // Deadline dari backend (expired_at), bukan dihitung frontend.
    expect(screen.getByText(/Batasi pembayaran/)).toBeInTheDocument();
    // Header (created_at) + deadline → dua elemen berisi "Agustus 2026".
    expect(screen.getAllByText(/Agustus 2026/).length).toBeGreaterThanOrEqual(2);
  });

  it("shows Bayar sekarang for PENDING with payment and navigates to /payment", async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url.includes("/auth/refresh")) return Promise.resolve(sessionResponse());
      if (url.includes("/orders/")) {
        return Promise.resolve(
          orderResponse("PENDING", null, {
            snap_token: "tok",
            redirect_url: "https://app.sandbox.midtrans.com/snap/v3/redirection/tok",
          }),
        );
      }
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ data: null }) });
    });
    renderDetail();

    const pay = await screen.findByRole("button", { name: "Bayar sekarang" });
    fireEvent.click(pay);

    expect(pushMock).toHaveBeenCalledWith(
      "/payment?order_id=o1&redirect_url=" +
        encodeURIComponent("https://app.sandbox.midtrans.com/snap/v3/redirection/tok"),
    );
  });

  it("hides Bayar sekarang when payment is missing", async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url.includes("/auth/refresh")) return Promise.resolve(sessionResponse());
      if (url.includes("/orders/")) {
        return Promise.resolve(orderResponse("PENDING", null, null));
      }
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ data: null }) });
    });
    renderDetail();

    await screen.findByText("Detail Pesanan");
    expect(
      screen.queryByRole("button", { name: "Bayar sekarang" }),
    ).not.toBeInTheDocument();
    // Tombol cancel tetap ada.
    expect(
      screen.getByRole("button", { name: "Batalkan pesanan" }),
    ).toBeInTheDocument();
  });

  it("does not show payment deadline when order is not PENDING", async () => {
    mockDetail("PAID");
    renderDetail();

    await screen.findByText("Detail Pesanan");
    expect(
      screen.queryByText(/Batasi pembayaran/),
    ).not.toBeInTheDocument();
  });

  it("shows error with retry for missing/forbidden order", async () => {
    let calls = 0;
    fetchMock.mockImplementation((url: string) => {
      if (url.includes("/auth/refresh")) return Promise.resolve(sessionResponse());
      calls++;
      if (calls <= 1) {
        return Promise.resolve({
          ok: false,
          status: 403,
          json: async () => ({ success: false, code: "FORBIDDEN", message: "Forbidden", errors: [] }),
        });
      }
      return Promise.resolve(orderResponse("PENDING"));
    });
    renderDetail();

    // waitFor: tahan node yang sempat di-replace re-render (race).
    await waitFor(() =>
      expect(
        screen.getByText("Order tidak ditemukan atau gagal dimuat."),
      ).toBeInTheDocument(),
    );

    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));

    await waitFor(() =>
      expect(screen.getByText("Detail Pesanan")).toBeInTheDocument(),
    );
  });
});