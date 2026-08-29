import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { AddressList } from "./address-list";
import { QueryProvider } from "@/components/query-provider";
import { setAuthCallbacks, setTokenGetter } from "@/lib/api";
import { ToastProvider } from "@/components/ui/toast";

const fetchMock = jest.fn();

function address(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    label: null,
    recipient_name: "Budi",
    phone: "08123456789",
    full_address: "Jl. Contoh No. 1",
    city: "Jakarta",
    province: "DKI Jakarta",
    postal_code: "12345",
    is_default: false,
    ...overrides,
  };
}

function ok(data: unknown, status = 200) {
  return { ok: true, status, json: async () => ({ success: true, data }) };
}

function mockApi(addresses: unknown[] = [address("a1")]) {
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    if (url.includes("/addresses") && method === "POST") {
      return Promise.resolve(ok(address("a2"), 201));
    }
    if (url.includes("/addresses/") && method === "PUT") {
      return Promise.resolve(ok(null));
    }
    if (url.includes("/addresses/") && method === "PATCH") {
      return Promise.resolve(ok(null));
    }
    if (url.includes("/addresses/") && method === "DELETE") {
      return Promise.resolve(ok(null));
    }
    if (url.includes("/addresses")) {
      return Promise.resolve(ok(addresses));
    }
    return Promise.resolve(ok(null));
  });
}

function renderList() {
  return render(
    <ToastProvider>
      <QueryProvider>
        <AddressList />
      </QueryProvider>
    </ToastProvider>,
  );
}

function fillForm(name: string) {
  fireEvent.change(screen.getByLabelText("Nama penerima"), { target: { value: name } });
  fireEvent.change(screen.getByLabelText("No. HP"), { target: { value: "08123456789" } });
  fireEvent.change(screen.getByLabelText("Alamat lengkap"), {
    target: { value: "Jl. Contoh No. 1" },
  });
  fireEvent.change(screen.getByLabelText("Kota"), { target: { value: "Jakarta" } });
  fireEvent.change(screen.getByLabelText("Provinsi"), { target: { value: "DKI Jakarta" } });
  fireEvent.change(screen.getByLabelText("Kode pos"), { target: { value: "12345" } });
}

describe("AddressList", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    setTokenGetter(null);
    setAuthCallbacks({});
  });

  it("renders addresses with default badge", async () => {
    mockApi([
      address("a1", { label: "Rumah", is_default: true }),
      address("a2", { label: "Kantor", recipient_name: "Siti" }),
    ]);
    renderList();

    expect(await screen.findByText("Rumah")).toBeInTheDocument();
    expect(screen.getByText("Default")).toBeInTheDocument();
    expect(screen.getByText("Kantor")).toBeInTheDocument();
    expect(
      screen.getAllByText("Jakarta, DKI Jakarta 12345").length,
    ).toBe(2);
  });

  it("creates address via POST then refetches list", async () => {
    mockApi([]);
    renderList();

    await screen.findByText("Belum ada alamat");
    fireEvent.click(screen.getAllByRole("button", { name: "Tambah alamat" })[0]);

    const dialog = await screen.findByRole("dialog");
    fillForm("Andi");
    fireEvent.click(within(dialog).getByRole("button", { name: "Tambah alamat" }));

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
    const body = JSON.parse(String(postCall?.[1]?.body));
    expect(body.recipient_name).toBe("Andi");
    expect(body.is_default).toBe(false);
  });

  it("shows validation error for empty required fields", async () => {
    mockApi([]);
    renderList();

    await screen.findByText("Belum ada alamat");
    fireEvent.click(screen.getAllByRole("button", { name: "Tambah alamat" })[0]);

    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Tambah alamat" }));

    expect(
      await screen.findByText("Nama penerima wajib diisi"),
    ).toBeInTheDocument();
  });

  it("checks is_default when editing a default address", async () => {
    mockApi([address("a1", { is_default: true })]);
    renderList();

    await screen.findAllByText("Budi");
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));

    expect(await screen.findByLabelText("Jadikan alamat default")).toBeChecked();
  });

  it("sets default via PATCH", async () => {
    mockApi([address("a1")]);
    renderList();

    await screen.findAllByText("Budi");
    fireEvent.click(screen.getByRole("button", { name: "Jadikan default" }));

    await waitFor(() => {
      const patchCall = fetchMock.mock.calls.find(
        ([url, init]) =>
          String(url).includes("/addresses/a1/default") && init?.method === "PATCH",
      );
      expect(patchCall).toBeTruthy();
    });
  });

  it("deletes address via DELETE after confirmation", async () => {
    mockApi([address("a1")]);
    renderList();

    await screen.findAllByText("Budi");
    fireEvent.click(screen.getByRole("button", { name: "Hapus" }));

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Hapus alamat?");
    fireEvent.click(within(dialog).getByRole("button", { name: "Hapus" }));

    await waitFor(() => {
      const delCall = fetchMock.mock.calls.find(
        ([url, init]) =>
          String(url).includes("/addresses/a1") && init?.method === "DELETE",
      );
      expect(delCall).toBeTruthy();
    });
  });

  it("does not delete when cancel is clicked", async () => {
    mockApi([address("a1")]);
    renderList();

    await screen.findAllByText("Budi");
    fireEvent.click(screen.getByRole("button", { name: "Hapus" }));

    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Batal" }));

    expect(
      fetchMock.mock.calls.some(
        ([url, init]) =>
          String(url).includes("/addresses/a1") && init?.method === "DELETE",
      ),
    ).toBe(false);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows empty and error states", async () => {
    mockApi([]);
    renderList();

    expect(await screen.findByText("Belum ada alamat")).toBeInTheDocument();
  });

  it("shows error state with retry", async () => {
    let calls = 0;
    fetchMock.mockImplementation(() => {
      calls++;
      if (calls <= 2) return Promise.reject(new TypeError("fetch failed"));
      return Promise.resolve(ok([address("a1")]));
    });
    renderList();

    expect(
      await screen.findByText("Gagal memuat alamat.", {}, { timeout: 3000 }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));

    expect(
      await screen.findAllByText("Budi", {}, { timeout: 3000 }),
    ).toHaveLength(2);
  });
});