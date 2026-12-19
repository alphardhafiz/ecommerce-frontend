import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryProvider } from "@/components/query-provider";
import { ToastProvider } from "@/components/ui/toast";
import { ProductsAdmin } from "./products";
import { setAuthCallbacks, setTokenGetter } from "@/lib/api";
import type { DragEndEvent } from "@dnd-kit/core";
import type { ComponentProps } from "react";
import type { ProductDetail } from "@/lib/products";

let mockDragEnd: ((event: DragEndEvent) => void) | undefined;
jest.mock("@dnd-kit/core", () => {
  const actual = jest.requireActual<typeof import("@dnd-kit/core")>("@dnd-kit/core");
  return {
    ...actual,
    DndContext: (props: ComponentProps<typeof actual.DndContext>) => {
      mockDragEnd = props.onDragEnd;
      return <actual.DndContext {...props} />;
    },
  };
});

const replace = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

const fetchMock = jest.fn();
const category = { id: "c1", name: "Alat tulis", slug: "alat-tulis" };
const product = {
  id: "p1", name: "Notebook", description: "Kertas", price: 12000, stock: 3,
  is_active: true, primary_image: null, category: null, images: [],
};
function ok(data: unknown, meta?: object) {
  return { ok: true, status: 200, json: async () => ({ success: true, data, meta }) };
}
function renderAdmin() {
  return render(<QueryProvider><ToastProvider><ProductsAdmin query={{ page: 1 }} /></ToastProvider></QueryProvider>);
}

beforeEach(() => {
  replace.mockReset();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  setTokenGetter(null);
  setAuthCallbacks({});
  let current = { ...product };
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    if (url === "/api/categories") return ok([category]);
    if (url.includes("/status")) {
      current = { ...current, ...JSON.parse(String(init?.body)) };
      return ok(current);
    }
    if (url.endsWith("/images")) return { ok: false, status: 502, json: async () => ({ success: false, code: "STORAGE_UPLOAD_FAILED" }) };
    if (url === "/api/admin/products" && init?.method === "POST") return ok(current);
    if (url === "/api/admin/products/p1" && init?.method === "PUT") {
      current = { ...current, ...JSON.parse(String(init.body)) };
      return ok(current);
    }
    if (url === "/api/admin/products/p1" && init?.method === "DELETE") return ok(null);
    if (url === "/api/admin/products/p1") return ok(current);
    return ok([current], { page: 1, limit: 12, total: 1, total_pages: 1 });
  });
});

it("requires confirmation before toggling both product statuses", async () => {
  renderAdmin();
  fireEvent.click(await screen.findByRole("button", { name: "Nonaktifkan Notebook" }));
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Batal" }));
  expect(fetchMock).not.toHaveBeenCalledWith("/api/admin/products/p1/status", expect.anything());
  fireEvent.click(screen.getByRole("button", { name: "Nonaktifkan Notebook" }));
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Nonaktifkan" }));
  fireEvent.click(await screen.findByRole("button", { name: "Aktifkan Notebook" }));
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Aktifkan" }));
  expect(await screen.findByText("Produk diaktifkan.")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith("/api/admin/products/p1/status", expect.objectContaining({ method: "PATCH", body: '{"is_active":true}' }));
});

it("validates product form and opens image management after creating a product", async () => {
  renderAdmin();
  await screen.findByText("Notebook");
  fireEvent.click(screen.getByRole("button", { name: "Tambah produk" }));
  const dialog = screen.getByRole("dialog");
  fireEvent.click(await within(dialog).findByRole("button", { name: "Tambah produk" }));
  expect(await within(dialog).findByText("Nama wajib diisi")).toBeInTheDocument();
  fireEvent.change(within(dialog).getByLabelText("Nama"), { target: { value: "Notebook" } });
  expect(within(dialog).queryByRole("option", { name: "Tanpa kategori" })).not.toBeInTheDocument();
  expect(within(dialog).getByRole("option", { name: "Pilih kategori" })).toBeDisabled();
  fireEvent.click(await within(dialog).findByRole("button", { name: "Tambah produk" }));
  expect(await within(dialog).findByText("Kategori wajib dipilih")).toBeInTheDocument();
  expect(fetchMock).not.toHaveBeenCalledWith("/api/admin/products", expect.anything());
  fireEvent.change(within(dialog).getByLabelText("Kategori"), { target: { value: category.id } });
  fireEvent.click(await within(dialog).findByRole("button", { name: "Tambah produk" }));
  expect(await screen.findByText("Belum ada gambar.")).toBeInTheDocument();
  const file = new File(["image"], "photo.png", { type: "image/png" });
  fireEvent.change(screen.getByLabelText(/Unggah gambar/), { target: { files: [file] } });
  fireEvent.click(screen.getByRole("button", { name: "Unggah gambar" }));
  expect(await screen.findByText("Penyimpanan gambar gagal. Produk tetap tersimpan. Coba unggah lagi.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Unggah gambar" })).toBeEnabled();
  const call = fetchMock.mock.calls.find(([url]) => url === "/api/admin/products/p1/images");
  expect(call[1].body.get("image")).toEqual(file);
  expect(call[1].headers.has("Content-Type")).toBe(false);
});

it("stores status filters in the URL", async () => {
  renderAdmin();
  await screen.findByText("Notebook");
  fireEvent.change(screen.getByLabelText("Status"), { target: { value: "inactive" } });
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/admin/products?status=inactive"));
});

it("blocks invalid image types before uploading", async () => {
  renderAdmin();
  fireEvent.click(await screen.findByRole("button", { name: "Gambar Notebook" }));
  const input = await screen.findByLabelText(/Unggah gambar/);
  fireEvent.change(input, { target: { files: [new File(["x"], "bad.txt", { type: "text/plain" })] } });
  expect(screen.getByRole("alert")).toHaveTextContent("maksimal 5 MB");
  expect(screen.getByRole("button", { name: "Unggah gambar" })).toBeDisabled();
});

it("loads product detail and saves form changes including stock", async () => {
  renderAdmin();
  fireEvent.click(await screen.findByRole("button", { name: "Edit Notebook" }));
  const stock = await screen.findByLabelText("Stok");
  expect(stock).toHaveValue(3);
  fireEvent.change(stock, { target: { value: "9" } });
  fireEvent.click(await screen.findByRole("button", { name: "Simpan perubahan" }));
  expect(await screen.findByText("Kategori wajib dipilih")).toBeInTheDocument();
  fireEvent.change(within(screen.getByRole("dialog")).getByLabelText("Kategori"), { target: { value: category.id } });
  fireEvent.click(await screen.findByRole("button", { name: "Simpan perubahan" }));
  expect(await screen.findByText("Produk diperbarui.")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith("/api/admin/products/p1", expect.objectContaining({
    method: "PUT", body: JSON.stringify({ name: "Notebook", description: "Kertas", price: 12000, stock: 9, category_id: category.id }),
  }));
});

it("requires confirmation before deleting a product", async () => {
  renderAdmin();
  fireEvent.click(await screen.findByRole("button", { name: "Hapus Notebook" }));
  expect(fetchMock.mock.calls.some(([url, init]) => url === "/api/admin/products/p1" && init?.method === "DELETE")).toBe(false);
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Hapus" }));
  expect(await screen.findByText("Produk dihapus.")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith("/api/admin/products/p1", expect.objectContaining({ method: "DELETE" }));
});

it("refreshes image detail after confirming deletion and promotes the remaining primary image", async () => {
  const images = [
    { id: "img1", url: "https://example.com/first.png", is_primary: true, order: 0 },
    { id: "img2", url: "https://example.com/second.png", is_primary: false, order: 1 },
  ];
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    if (url === "/api/categories") return ok([category]);
    if (url === "/api/admin/products/p1/images/img1" && init?.method === "DELETE") {
      images.shift();
      images[0].is_primary = true;
      return ok(null);
    }
    if (url === "/api/admin/products/p1") return ok({ ...product, images: images.map(image => ({ ...image })) });
    return ok([product], { page: 1, limit: 12, total: 1, total_pages: 1 });
  });
  renderAdmin();
  fireEvent.click(await screen.findByRole("button", { name: "Gambar Notebook" }));
  const dialog = screen.getByRole("dialog");
  const buttons = await within(dialog).findAllByRole("button", { name: "Hapus" });
  expect(buttons).toHaveLength(2);
  fireEvent.click(buttons[0]);
  expect(fetchMock).not.toHaveBeenCalledWith("/api/admin/products/p1/images/img1", expect.anything());
  fireEvent.click(within(dialog).getByRole("button", { name: "Hapus" }));
  expect(await screen.findByText("Gambar dihapus.")).toBeInTheDocument();
  expect(within(dialog).getAllByRole("button", { name: "Hapus" })).toHaveLength(1);
  expect(within(dialog).getByText("Utama")).toBeInTheDocument();
  expect(within(dialog).getByRole("img")).toHaveAttribute("src", images[0].url);
});

it("replaces the initial zero when entering price and stock", async () => {
  renderAdmin();
  await screen.findByText("Notebook");
  fireEvent.click(screen.getByRole("button", { name: "Tambah produk" }));
  const dialog = screen.getByRole("dialog");
  const price = within(dialog).getByLabelText("Harga (Rp)") as HTMLInputElement;
  const stock = within(dialog).getByLabelText("Stok") as HTMLInputElement;
  expect(price).toHaveValue(0);
  expect(stock).toHaveValue(0);
  fireEvent.focus(price);
  expect(price.value).toBe("");
  fireEvent.blur(price);
  expect(price).toHaveValue(0);
  fireEvent.focus(price);
  fireEvent.input(price, { target: { value: "025000" } });
  expect(price.value).toBe("25000");
  fireEvent.focus(stock);
  expect(stock.value).toBe("");
  fireEvent.input(stock, { target: { value: "05" } });
  expect(stock.value).toBe("5");
  fireEvent.change(within(dialog).getByLabelText("Nama"), { target: { value: "Notebook baru" } });
  fireEvent.change(within(dialog).getByLabelText("Kategori"), { target: { value: category.id } });
  fireEvent.click(await within(dialog).findByRole("button", { name: "Tambah produk" }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/admin/products", expect.objectContaining({
    method: "POST",
    body: JSON.stringify({ name: "Notebook baru", description: null, price: 25000, stock: 5, category_id: category.id }),
  })));
});

type Image = ProductDetail["images"][number];

function mockGallery(failure?: "failed" | "conflict") {
  let images: Image[] = [
    { id: "img1", url: "https://example.com/first.png", is_primary: true, order: 0 },
    { id: "img2", url: "https://example.com/second.png", is_primary: false, order: 1 },
  ];
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    if (url === "/api/categories") return ok([category]);
    if (url === "/api/admin/products/p1/images/order" && init?.method === "PUT") {
      if (failure === "failed") {
        failure = undefined;
        return { ok: false, status: 500, json: async () => ({ code: "INTERNAL_ERROR" }) };
      }
      if (failure === "conflict") {
        failure = undefined;
        images.push({ id: "img3", url: "https://example.com/third.png", is_primary: false, order: 2 });
        return { ok: false, status: 409, json: async () => ({ code: "IMAGE_ORDER_CONFLICT" }) };
      }
      const ids: string[] = JSON.parse(String(init.body)).image_ids;
      images = ids.map((id, order) => ({ ...images.find(image => image.id === id)!, order, is_primary: order === 0 }));
      return ok(images.map(image => ({ ...image })));
    }
    if (url === "/api/admin/products/p1") return ok({ ...product, images: images.map(image => ({ ...image })) });
    return ok([{ ...product, primary_image: images[0]?.url }], { page: 1, limit: 12, total: 1, total_pages: 1 });
  });
}

async function openGallery() {
  renderAdmin();
  fireEvent.click(await screen.findByRole("button", { name: "Gambar Notebook" }));
  const gallery = await screen.findByRole("list", { name: "Urutan gambar produk" });
  await within(gallery).findByRole("button", { name: "Geser gambar 2" });
  return gallery;
}

function dropSecondImageFirst() {
  act(() => mockDragEnd?.({
    active: { id: "img2" },
    over: { id: "img1" },
  } as DragEndEvent));
}

function expectPrimary(gallery: HTMLElement, url: string) {
  const first = within(gallery).getAllByRole("listitem")[0];
  expect(within(first).getByRole("img")).toHaveAttribute("src", url);
  expect(within(first).getByText("Utama")).toBeInTheDocument();
  expect(within(gallery).getAllByText("Utama")).toHaveLength(1);
}

it("saves drag order and refreshes the product primary thumbnail", async () => {
  mockGallery();
  const gallery = await openGallery();
  expectPrimary(gallery, "https://example.com/first.png");
  dropSecondImageFirst();
  expectPrimary(gallery, "https://example.com/second.png");
  expect(within(gallery).getByRole("button", { name: "Geser gambar 1" })).toHaveAttribute("aria-disabled", "true");
  expect(await screen.findByText("Urutan gambar disimpan.")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith("/api/admin/products/p1/images/order", expect.objectContaining({
    method: "PUT", body: JSON.stringify({ image_ids: ["img2", "img1"] }),
  }));
  expectPrimary(gallery, "https://example.com/second.png");
  expect(within(screen.getByRole("table")).getByRole("presentation")).toHaveAttribute("src", "https://example.com/second.png");
  fireEvent.click(screen.getByRole("button", { name: "Tutup" }));
  fireEvent.click(screen.getByRole("button", { name: "Gambar Notebook" }));
  expectPrimary(await screen.findByRole("list", { name: "Urutan gambar produk" }), "https://example.com/second.png");
});

it("rolls back a failed reorder and retries the requested order", async () => {
  mockGallery("failed");
  const gallery = await openGallery();
  dropSecondImageFirst();
  expect(await screen.findByText("Gagal menyimpan urutan gambar.")).toBeInTheDocument();
  expectPrimary(gallery, "https://example.com/first.png");
  fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
  expect(await screen.findByText("Urutan gambar disimpan.")).toBeInTheDocument();
  expectPrimary(gallery, "https://example.com/second.png");
  expect(fetchMock.mock.calls.filter(([url]) => url === "/api/admin/products/p1/images/order")).toHaveLength(2);
});

it("reloads gallery membership on reorder conflict without retrying a stale order", async () => {
  mockGallery("conflict");
  const gallery = await openGallery();
  dropSecondImageFirst();
  expect(await screen.findByText("Daftar gambar berubah. Urutan terbaru dimuat ulang. Atur kembali gambar.")).toBeInTheDocument();
  expect(within(gallery).getAllByRole("listitem")).toHaveLength(3);
  expectPrimary(gallery, "https://example.com/first.png");
  expect(screen.queryByRole("button", { name: "Coba lagi" })).not.toBeInTheDocument();
});
