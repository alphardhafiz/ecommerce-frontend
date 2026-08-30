import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { CategoriesAdmin } from "./categories";
import { QueryProvider } from "@/components/query-provider";
import { ToastProvider } from "@/components/ui/toast";
import { setAuthCallbacks, setTokenGetter } from "@/lib/api";

const fetchMock = jest.fn();

function category(id: string, name: string) {
  return { id, name, slug: name.toLowerCase().replace(/ /g, "-") };
}

function ok(data: unknown, status = 200) {
  return { ok: true, status, json: async () => ({ success: true, data }) };
}

function mockApi(categories: unknown[] = [category("c1", "Buku Tulis")]) {
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    if (url.includes("/categories") && method === "POST") {
      return Promise.resolve(ok(category("c2", "Pena"), 201));
    }
    if (url.includes("/categories/") && method === "PUT") {
      return Promise.resolve(ok(category("c1", "Buku Baru")));
    }
    if (url.includes("/categories/") && method === "DELETE") {
      return Promise.resolve(ok(null));
    }
    if (url.includes("/categories")) {
      return Promise.resolve(ok(categories));
    }
    return Promise.resolve(ok(null));
  });
}

function renderAdmin() {
  return render(
    <ToastProvider>
      <QueryProvider>
        <CategoriesAdmin />
      </QueryProvider>
    </ToastProvider>,
  );
}

describe("CategoriesAdmin", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    setTokenGetter(null);
    setAuthCallbacks({});
  });

  it("renders category table with name and slug", async () => {
    mockApi();
    renderAdmin();

    expect(await screen.findByText("Buku Tulis")).toBeInTheDocument();
    expect(screen.getByText("buku-tulis")).toBeInTheDocument();
  });

  it("creates category via POST then refetches", async () => {
    mockApi([]);
    renderAdmin();

    await screen.findByText("Belum ada kategori");
    fireEvent.click(screen.getAllByRole("button", { name: "Tambah kategori" })[0]);

    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Nama"), {
      target: { value: "Pena" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Tambah kategori" }));

    await waitFor(() => {
      const call = fetchMock.mock.calls.find(
        ([url, init]) =>
          String(url).includes("/categories") && init?.method === "POST",
      );
      expect(call).toBeTruthy();
    });
    const call = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url).includes("/categories") && init?.method === "POST",
    );
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({ name: "Pena" });
  });

  it("edits category via PUT", async () => {
    mockApi();
    renderAdmin();

    fireEvent.click(await screen.findByRole("button", { name: "Edit" }));

    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Nama"), {
      target: { value: "Buku Baru" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Simpan perubahan" }));

    await waitFor(() => {
      const call = fetchMock.mock.calls.find(
        ([url, init]) =>
          String(url).includes("/categories/c1") && init?.method === "PUT",
      );
      expect(call).toBeTruthy();
    });
    const call = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url).includes("/categories/c1") && init?.method === "PUT",
    );
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({ name: "Buku Baru" });
  });

  it("deletes category after confirmation", async () => {
    mockApi();
    renderAdmin();

    await screen.findByText("Buku Tulis");
    fireEvent.click(screen.getByRole("button", { name: "Hapus" }));

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Hapus kategori?");
    fireEvent.click(within(dialog).getByRole("button", { name: "Hapus" }));

    await waitFor(() => {
      const call = fetchMock.mock.calls.find(
        ([url, init]) =>
          String(url).includes("/categories/c1") && init?.method === "DELETE",
      );
      expect(call).toBeTruthy();
    });
  });

  it("shows slug-exists error inline", async () => {
    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      if (url.includes("/categories") && method === "POST") {
        return Promise.resolve({
          ok: false,
          status: 409,
          json: async () => ({
            success: false,
            code: "CATEGORY_SLUG_EXISTS",
            message: "Category with this slug already exists",
            errors: [],
          }),
        });
      }
      if (url.includes("/categories")) {
        return Promise.resolve(ok([category("c1", "Pena")]));
      }
      return Promise.resolve(ok(null));
    });
    renderAdmin();

    await screen.findByText("Pena");
    fireEvent.click(screen.getByRole("button", { name: "Tambah kategori" }));

    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Nama"), {
      target: { value: "Pena" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Tambah kategori" }));

    expect(
      await within(dialog).findByText("Kategori dengan nama ini sudah ada."),
    ).toBeInTheDocument();
  });

  it("shows error state with retry", async () => {
    let calls = 0;
    fetchMock.mockImplementation(() => {
      calls++;
      if (calls <= 2) return Promise.reject(new TypeError("fetch failed"));
      return Promise.resolve(ok([category("c1", "Buku Tulis")]));
    });
    renderAdmin();

    expect(
      await screen.findByText("Gagal memuat kategori.", {}, { timeout: 3000 }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));

    expect(
      await screen.findByText("Buku Tulis", {}, { timeout: 3000 }),
    ).toBeInTheDocument();
  });
});