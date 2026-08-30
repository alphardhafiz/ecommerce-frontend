import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CheckoutModal } from "./checkout-modal";
import { QueryProvider } from "@/components/query-provider";
import { setAuthCallbacks, setTokenGetter } from "@/lib/api";
import { ToastProvider } from "@/components/ui/toast";

const fetchMock = jest.fn();
const pushMock = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

function cartItem(id: string, name: string, overrides: Record<string, unknown> = {}) {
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

function address(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    label: "Rumah",
    recipient_name: "Budi",
    phone: "08123456789",
    full_address: "Jl. Contoh No. 1",
    city: "Jakarta",
    province: "DKI Jakarta",
    postal_code: "12345",
    is_default: true,
    ...overrides,
  };
}

function ok(data: unknown, status = 200) {
  return { ok: true, status, json: async () => ({ success: true, data }) };
}

function mockApi({
  items = [cartItem("c1", "Buku Kas A5")],
  total = 89000,
  addresses = [address("a1")],
}: {
  items?: unknown[];
  total?: number;
  addresses?: unknown[];
} = {}) {
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    if (url.includes("/orders/checkout")) {
      return Promise.resolve(
        ok(
          { order_id: "o1", total_amount: total, status: "PENDING", payment: null },
          201,
        ),
      );
    }
    if (url.includes("/addresses") && method === "POST") {
      return Promise.resolve(ok(address("a-new"), 201));
    }
    if (url.includes("/cart")) {
      return Promise.resolve(ok({ items, total }));
    }
    if (url.includes("/addresses")) {
      return Promise.resolve(ok(addresses));
    }
    return Promise.resolve(ok(null));
  });
}

function renderModal() {
  return render(
    <ToastProvider>
      <QueryProvider>
        <CheckoutModal open onClose={() => {}} />
      </QueryProvider>
    </ToastProvider>,
  );
}

describe("CheckoutModal", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    setTokenGetter(null);
    setAuthCallbacks({});
    pushMock.mockClear();
  });

  it("renders available items summary and backend total", async () => {
    mockApi({ items: [cartItem("c1", "Buku Kas A5", { quantity: 2, subtotal: 178000 })], total: 178000 });
    renderModal();

    expect(await screen.findByText("Buku Kas A5")).toBeInTheDocument();
    expect(screen.getByText("× 2")).toBeInTheDocument();
    expect(screen.getAllByText("Rp 178.000").length).toBe(2);
    expect(screen.getByRole("combobox")).toBeInTheDocument();
  });

  it("posts checkout with available item ids and default address", async () => {
    mockApi();
    renderModal();

    // Tunggu address & cart termuat (button "Bayar" baru aktif setelah itu).
    await screen.findByRole("combobox");
    fireEvent.click(screen.getByRole("button", { name: "Bayar" }));

    await waitFor(() => {
      const call = fetchMock.mock.calls.find(([url, init]) =>
        String(url).includes("/orders/checkout") && init?.method === "POST",
      );
      expect(call).toBeTruthy();
    });
    const call = fetchMock.mock.calls.find(([url, init]) =>
      String(url).includes("/orders/checkout") && init?.method === "POST",
    );
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({
      cart_item_ids: ["c1"],
      address_id: "a1",
    });

    // Handoff ke halaman Payment dengan order_id dari response.
    expect(pushMock).toHaveBeenCalledWith(
      expect.stringContaining("/payment?order_id=o1"),
    );
  });

  it("excludes unavailable items from checkout payload", async () => {
    mockApi({
      items: [
        cartItem("c1", "Buku Kas A5"),
        cartItem("c2", "Pensil Kayu", { is_available: false, subtotal: 15000 }),
      ],
    });
    renderModal();

    await screen.findByRole("combobox");
    fireEvent.click(screen.getByRole("button", { name: "Bayar" }));

    await waitFor(() => {
      const call = fetchMock.mock.calls.find(([url, init]) =>
        String(url).includes("/orders/checkout") && init?.method === "POST",
      );
      expect(call).toBeTruthy();
    });
    const call = fetchMock.mock.calls.find(([url, init]) =>
      String(url).includes("/orders/checkout") && init?.method === "POST",
    );
    expect(JSON.parse(String(call?.[1]?.body)).cart_item_ids).toEqual(["c1"]);
  });

  it("shows inline address form and auto-saves then checks out when no addresses", async () => {
    mockApi({ addresses: [] });
    renderModal();

    // Form alamat muncul di modal
    const form = await screen.findByLabelText("Nama penerima");
    expect(screen.getByLabelText("Jadikan alamat default")).toBeChecked();

    fireEvent.change(form, { target: { value: "Siti" } });
    fireEvent.change(screen.getByLabelText("No. HP"), { target: { value: "08123456789" } });
    fireEvent.change(screen.getByLabelText("Alamat lengkap"), { target: { value: "Jl. Baru 1" } });
    fireEvent.change(screen.getByLabelText("Kota"), { target: { value: "Bandung" } });
    fireEvent.change(screen.getByLabelText("Provinsi"), { target: { value: "Jawa Barat" } });
    fireEvent.change(screen.getByLabelText("Kode pos"), { target: { value: "40111" } });

    // Tunggu item cart termuat (button "Bayar" baru aktif setelah availableItems > 0).
    await screen.findByText("Buku Kas A5");
    fireEvent.click(screen.getByRole("button", { name: "Bayar" }));

    await waitFor(() => {
      const postCall = fetchMock.mock.calls.find(
        ([url, init]) =>
          String(url).includes("/addresses") && init?.method === "POST",
      );
      expect(postCall).toBeTruthy();
    });
    const postCall = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url).includes("/addresses") && init?.method === "POST",
    );
    // Alamat pertama otomatis jadi default
    expect(JSON.parse(String(postCall?.[1]?.body)).is_default).toBe(true);

    // Lanjut checkout dengan address_id hasil save
    await waitFor(() => {
      const coCall = fetchMock.mock.calls.find(
        ([url, init]) =>
          String(url).includes("/orders/checkout") && init?.method === "POST",
      );
      expect(coCall).toBeTruthy();
    });
  });

  it("shows stock error toast with product name", async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url.includes("/orders/checkout")) {
        return Promise.resolve({
          ok: false,
          status: 409,
          json: async () => ({
            success: false,
            code: "PRODUCT_OUT_OF_STOCK",
            message: "Buku Kas A5 is PRODUCT_OUT_OF_STOCK",
            errors: [{ field: "product_id", message: "p1" }],
          }),
        });
      }
      if (url.includes("/cart")) return Promise.resolve(ok({ items: [cartItem("c1", "Buku Kas A5")], total: 89000 }));
      if (url.includes("/addresses")) return Promise.resolve(ok([address("a1")]));
      return Promise.resolve(ok(null));
    });
    renderModal();

    await screen.findByRole("combobox");
    fireEvent.click(screen.getByRole("button", { name: "Bayar" }));

    expect(
      await screen.findByText('"Buku Kas A5" stok habis. Hapus item dari keranjang atau tunggu restok.'),
    ).toBeInTheDocument();
  });

  it("does not show Batal or submit button in inline address form", async () => {
    mockApi({ addresses: [] });
    renderModal();

    await screen.findByLabelText("Nama penerima");
    expect(screen.queryByRole("button", { name: "Batal" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Tambah alamat" }),
    ).not.toBeInTheDocument();
    // Satu-satunya tombol aksi adalah "Bayar".
    expect(screen.getByRole("button", { name: "Bayar" })).toBeInTheDocument();
  });

  it("disables pay button when there are no available items", async () => {
    mockApi({ items: [cartItem("c1", "Pensil Kayu", { is_available: false })], total: 0 });
    renderModal();

    expect(await screen.findByRole("button", { name: "Bayar" })).toBeDisabled();
  });
});