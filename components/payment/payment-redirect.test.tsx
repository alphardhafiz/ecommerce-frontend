import { render, screen } from "@testing-library/react";
import { PaymentRedirect } from "./payment-redirect";

const redirectMock = jest.fn();

function renderPage(redirectUrl: string) {
  return render(
    <PaymentRedirect
      orderId="o1"
      redirectUrl={redirectUrl}
      redirect={redirectMock}
    />,
  );
}

describe("PaymentRedirect", () => {
  beforeEach(() => redirectMock.mockClear());

  it("redirects to snap and shows full-page spinner when redirect_url exists", () => {
    renderPage(
      encodeURIComponent("https://app.sandbox.midtrans.com/snap/v3/redirection/tok123"),
    );

    expect(redirectMock).toHaveBeenCalledWith(
      "https://app.sandbox.midtrans.com/snap/v3/redirection/tok123",
    );
    expect(screen.getByText("Mengarahkan ke pembayaran…")).toBeInTheDocument();
  });

  it("shows informative state when payment is not available (null)", () => {
    renderPage("");

    expect(screen.getByText("Menunggu pembayaran")).toBeInTheDocument();
    expect(screen.getByText(/Pesanan #o1 berhasil dibuat/)).toBeInTheDocument();
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it("shows error with retry for invalid redirect url", () => {
    renderPage("not-a-url");

    expect(screen.getByText("Pembayaran gagal dimuat")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Coba lagi" })).toBeInTheDocument();
    expect(redirectMock).not.toHaveBeenCalled();
  });
});