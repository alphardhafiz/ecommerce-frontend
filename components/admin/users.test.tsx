import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryProvider } from "@/components/query-provider";
import { ToastProvider } from "@/components/ui/toast";
import { setAuthCallbacks, setTokenGetter } from "@/lib/api";
import type { AdminUser } from "@/lib/users";
import { UsersAdmin } from "./users";

const fetchMock = jest.fn();
const user: AdminUser = {
  id: "u1", name: "Budi", email: "budi@example.com",
  role: "user", phone: null, status: "active",
};

function ok(data: unknown, meta?: object) {
  return { ok: true, status: 200, json: async () => ({ success: true, data, meta }) };
}

function mockApi(users: AdminUser[], failUpdate = false) {
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    if (init?.method === "PATCH") {
      if (failUpdate) {
        return Promise.resolve({
          ok: false, status: 500,
          json: async () => ({ success: false, code: "INTERNAL_ERROR" }),
        });
      }
      const id = url.split("/").at(-2);
      const index = users.findIndex((item) => item.id === id);
      const updated = { ...users[index], ...JSON.parse(String(init.body)) };
      users[index] = updated;
      return Promise.resolve(ok(updated));
    }
    const params = new URL(url, "http://localhost").searchParams;
    const page = Number(params.get("page"));
    const limit = Number(params.get("limit"));
    const status = params.get("status");
    const filtered = users.filter((item) => !status || item.status === status);
    return Promise.resolve(ok(filtered.slice((page - 1) * limit, page * limit), {
      page, limit, total: filtered.length, total_pages: Math.ceil(filtered.length / limit),
    }));
  });
}

function renderAdmin() {
  return render(
    <QueryProvider>
      <ToastProvider>
        <UsersAdmin />
      </ToastProvider>
    </QueryProvider>,
  );
}

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  setTokenGetter(null);
  setAuthCallbacks({});
});

it("lists users and toggles their status in both directions", async () => {
  mockApi([{ ...user }]);
  renderAdmin();
  expect(await screen.findByText(user.email)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Nonaktifkan Budi" }));
  const deactivateDialog = screen.getByRole("dialog", { name: "Nonaktifkan user?" });
  expect(deactivateDialog).toHaveTextContent(user.email);
  expect(fetchMock).not.toHaveBeenCalledWith("/api/admin/users/u1/status", expect.anything());
  fireEvent.click(within(deactivateDialog).getByRole("button", { name: "Nonaktifkan" }));
  expect(await screen.findByText("User dinonaktifkan.")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith("/api/admin/users/u1/status", expect.objectContaining({
    method: "PATCH", body: JSON.stringify({ status: "inactive" }),
  }));
  fireEvent.click(await screen.findByRole("button", { name: "Aktifkan Budi" }));
  const activateDialog = screen.getByRole("dialog", { name: "Aktifkan user?" });
  fireEvent.click(within(activateDialog).getByRole("button", { name: "Aktifkan" }));
  expect(await screen.findByText("User diaktifkan.")).toBeInTheDocument();
  expect(await screen.findByRole("button", { name: "Nonaktifkan Budi" })).toBeEnabled();
});

it("paginates and resets the page when filtering by status", async () => {
  mockApi([...Array.from({ length: 12 }, (_, index) => ({
    ...user, id: String(index), name: `User ${index}`,
  })), { ...user, status: "inactive" }]);
  renderAdmin();
  fireEvent.click(await screen.findByRole("button", { name: "Berikutnya" }));
  expect(await screen.findByText("Budi")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Status"), { target: { value: "inactive" } });
  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
    "/api/admin/users?page=1&limit=12&status=inactive", expect.anything(),
  ));
  expect(await screen.findByText("Budi")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Aktifkan Budi" }));
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Aktifkan" }));
  expect(await screen.findByText("Tidak ada user")).toBeInTheDocument();
});

it("shows an error toast and preserves status when update fails", async () => {
  mockApi([{ ...user }], true);
  renderAdmin();
  fireEvent.click(await screen.findByRole("button", { name: "Nonaktifkan Budi" }));
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Nonaktifkan" }));
  expect(await screen.findByText("Gagal mengubah status user. Coba lagi.")).toBeInTheDocument();
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Nonaktifkan Budi" })).toBeEnabled();
});

it.each([
  { status: "active", action: "Nonaktifkan" },
  { status: "inactive", action: "Aktifkan" },
] as const)("cancels the $action confirmation without changing user status", async ({ status, action }) => {
  mockApi([{ ...user, status }]);
  renderAdmin();
  fireEvent.click(await screen.findByRole("button", { name: `${action} Budi` }));
  const dialog = screen.getByRole("dialog");
  expect(dialog).toHaveTextContent(user.email);
  fireEvent.click(within(dialog).getByRole("button", { name: "Batal" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(fetchMock).not.toHaveBeenCalledWith("/api/admin/users/u1/status", expect.anything());
  expect(screen.getByRole("button", { name: `${action} Budi` })).toBeEnabled();
});

it("shows an error state and allows retry", async () => {
  fetchMock.mockRejectedValue(new TypeError("fetch failed"));
  renderAdmin();
  expect(await screen.findByText("Gagal memuat user.", {}, { timeout: 3000 })).toBeInTheDocument();
  mockApi([{ ...user }]);
  fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
  expect(await screen.findByText("Budi")).toBeInTheDocument();
});
