import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { RequireAdmin, RequireAuth } from "./guard";
import { AuthProvider, useAuth } from "@/contexts/auth";
import { setAuthCallbacks, setTokenGetter } from "@/lib/api";
import AdminLayout from "@/app/admin/layout";

const fetchMock = jest.fn();
const replaceMock = jest.fn();
let mockPathname = "/cart";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock }),
  usePathname: () => mockPathname,
}));

function sessionResponse(role: string) {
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

function renderGuarded(node: React.ReactNode) {
  return render(<AuthProvider>{node}</AuthProvider>);
}

describe("RequireAuth", () => {
  beforeEach(() => {
    mockPathname = "/cart";
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    replaceMock.mockClear();
    setTokenGetter(null);
    setAuthCallbacks({});
  });

  it("redirects to /login when anonymous and hides children", async () => {
    fetchMock.mockResolvedValueOnce(anonymousResponse() as Response);

    renderGuarded(
      <RequireAuth>
        <div>rahasia</div>
      </RequireAuth>,
    );

    await waitFor(() =>
      expect(replaceMock).toHaveBeenCalledWith("/login?redirect=%2Fcart"),
    );
    expect(screen.queryByText("rahasia")).not.toBeInTheDocument();
  });

  it("shows children when authenticated without redirect", async () => {
    fetchMock.mockResolvedValueOnce(sessionResponse("user") as Response);

    renderGuarded(
      <RequireAuth>
        <div>rahasia</div>
      </RequireAuth>,
    );

    expect(await screen.findByText("rahasia")).toBeInTheDocument();
    expect(replaceMock).not.toHaveBeenCalled();
  });
});

describe("RequireAdmin", () => {
  beforeEach(() => {
    mockPathname = "/cart";
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    replaceMock.mockClear();
    setTokenGetter(null);
    setAuthCallbacks({});
  });

  it("redirects to /login when anonymous", async () => {
    fetchMock.mockResolvedValueOnce(anonymousResponse() as Response);

    renderGuarded(
      <RequireAdmin>
        <div>admin</div>
      </RequireAdmin>,
    );

    await waitFor(() =>
      expect(replaceMock).toHaveBeenCalledWith("/login?redirect=%2Fcart"),
    );
    expect(screen.queryByText("admin")).not.toBeInTheDocument();
  });

  it("redirects non-admin user to home and hides children", async () => {
    fetchMock.mockResolvedValueOnce(sessionResponse("user") as Response);

    renderGuarded(
      <RequireAdmin>
        <div>admin</div>
      </RequireAdmin>,
    );

    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/"));
    expect(screen.queryByText("admin")).not.toBeInTheDocument();
  });

  it("shows children for admin user without redirect", async () => {
    fetchMock.mockResolvedValueOnce(sessionResponse("admin") as Response);

    renderGuarded(
      <RequireAdmin>
        <div>admin</div>
      </RequireAdmin>,
    );

    expect(await screen.findByText("admin")).toBeInTheDocument();
    expect(replaceMock).not.toHaveBeenCalled();
  });
});

function AdminPage() {
  const { logout } = useAuth();
  useEffect(() => {
    void fetch("/api/admin/dashboard");
  }, []);

  return <><div>Isi dashboard</div><button onClick={() => void logout()}>Logout</button></>;
}

describe("admin layout access", () => {
  beforeEach(() => {
    mockPathname = "/admin/dashboard";
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    replaceMock.mockClear();
    setTokenGetter(null);
    setAuthCallbacks({});
  });

  it("preserves the admin destination for a guest without fetching admin data", async () => {
    fetchMock.mockResolvedValueOnce(anonymousResponse() as Response);
    renderGuarded(<AdminLayout><AdminPage /></AdminLayout>);

    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/login?redirect=%2Fadmin%2Fdashboard"));
    expect(screen.queryByText("Isi dashboard")).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("redirects a regular user before mounting the admin page", async () => {
    fetchMock.mockResolvedValueOnce(sessionResponse("user") as Response);
    renderGuarded(<AdminLayout><AdminPage /></AdminLayout>);

    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/"));
    expect(screen.queryByText("Isi dashboard")).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("shows the admin page and hides it after logout", async () => {
    fetchMock.mockResolvedValueOnce(sessionResponse("admin") as Response);
    fetchMock.mockResolvedValueOnce({ ok: true } as Response);
    fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ success: true, data: null }) } as Response);
    renderGuarded(<AdminLayout><AdminPage /></AdminLayout>);

    expect(await screen.findByText("Isi dashboard")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("/api/admin/dashboard");
    fireEvent.click(screen.getByRole("button", { name: "Logout" }));
    await waitFor(() => expect(screen.queryByText("Isi dashboard")).not.toBeInTheDocument());
    expect(replaceMock).toHaveBeenCalledWith("/login?redirect=%2Fadmin%2Fdashboard");
  });
});

// Test loading diletakkan terakhir: fetch yang tak pernah settle mewarisi
// refreshPromise module-level; diletakkan di akhir agar tidak mengotori test lain.
describe("RequireAuth loading", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    replaceMock.mockClear();
    setTokenGetter(null);
    setAuthCallbacks({});
  });

  it("does not redirect while still loading and hides children", () => {
    fetchMock.mockReturnValue(new Promise(() => {}));

    renderGuarded(
      <>
        <RequireAuth><div>rahasia</div></RequireAuth>
        <RequireAdmin><div>admin</div></RequireAdmin>
      </>,
    );

    expect(screen.queryByText("rahasia")).not.toBeInTheDocument();
    expect(screen.queryByText("admin")).not.toBeInTheDocument();
    expect(replaceMock).not.toHaveBeenCalled();
  });
});
