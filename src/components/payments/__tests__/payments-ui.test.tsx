import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import en from "../../../../messages/en/payments.json";
import bn from "../../../../messages/bn/payments.json";
import facilityEn from "../../../../messages/en/facility.json";
import playersEn from "../../../../messages/en/players.json";
import commonEn from "../../../../messages/en/common.json";

const push = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());
const simulate = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));
vi.mock("@/lib/payments/actions", () => ({ simulateBookingPayment: simulate, continueBookingPayment: vi.fn(), startBookingCheckout: vi.fn() }));
vi.mock("@/lib/data/services/booking-actions", () => ({ changeAccountBookingStatus: vi.fn() }));

import { CheckoutPanel } from "../CheckoutPanel";
import { DemoPaymentPanel } from "../DemoPaymentPanel";
import { AccountBookingList } from "@/components/dashboards/AccountBookingList";

const wrap = (ui: React.ReactNode, locale: "en" | "bn" = "en") => (
  <NextIntlClientProvider locale={locale} messages={{ payments: locale === "en" ? en : bn, facility: facilityEn, players: playersEn, common: commonEn }}>{ui}</NextIntlClientProvider>
);
beforeEach(() => { vi.clearAllMocks(); });

describe("CheckoutPanel", () => {
  it("offers the four demo methods, labels the payment as simulated and passes the chosen method", async () => {
    const onSubmit = vi.fn(async () => ({ ok: true as const, next: "demo" as const, bookingId: "b", url: "/en/dashboard/bookings/b/pay" }));
    render(wrap(<CheckoutPanel options={{ providers: ["demo_simulated"], defaultProvider: "demo_simulated" }} submitLabel="Pay and book" onSubmit={onSubmit} />));
    for (const name of ["bKash", "Nagad", "Rocket", "Debit/Credit Card"]) expect(screen.getByLabelText(name)).toBeInTheDocument();
    expect(screen.getByTestId("payment-notice")).toHaveTextContent(/simulated university-project payment/i);
    expect(screen.queryByText(/ShurjoPay sandbox checkout/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Rocket"));
    fireEvent.click(screen.getByRole("button", { name: "Pay and book" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith("demo_simulated", "rocket"));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/en/dashboard/bookings/b/pay"));
  });
  it("presents the gateway as a different option and hides the wallet choice for it", async () => {
    const onSubmit = vi.fn(async () => ({ ok: false as const, error: "gateway_unavailable" as const, bookingId: "b" }));
    render(wrap(<CheckoutPanel options={{ providers: ["demo_simulated", "shurjopay_sandbox"], defaultProvider: "shurjopay_sandbox" }} submitLabel="Pay and book" onSubmit={onSubmit} />));
    expect(screen.getByLabelText("ShurjoPay sandbox checkout")).toBeChecked();
    expect(screen.queryByLabelText("bKash")).not.toBeInTheDocument();
    expect(screen.getByTestId("payment-notice")).toHaveTextContent(/depend on the gateway/i);
    fireEvent.click(screen.getByRole("button", { name: "Pay and book" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/gateway is unavailable/i);
    expect(onSubmit).toHaveBeenCalledWith("shurjopay_sandbox", "gateway");
  });
  it("shows slot and overlap errors and ignores a second click while pending", async () => {
    let resolve!: (value: { ok: false; error: "unavailable_slot" }) => void;
    const onSubmit = vi.fn(() => new Promise<{ ok: false; error: "unavailable_slot" }>((r) => { resolve = r; }));
    render(wrap(<CheckoutPanel options={{ providers: ["demo_simulated"], defaultProvider: "demo_simulated" }} submitLabel="Pay and book" onSubmit={onSubmit} />));
    fireEvent.click(screen.getByRole("button", { name: "Pay and book" }));
    fireEvent.click(screen.getByRole("button", { name: /Preparing payment/ }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    resolve({ ok: false, error: "unavailable_slot" });
    expect(await screen.findByRole("alert")).toHaveTextContent(/no longer available/i);
  });
  it("renders in Bengali", () => {
    render(wrap(<CheckoutPanel options={{ providers: ["demo_simulated"], defaultProvider: "demo_simulated" }} submitLabel={bn.pay_cta} onSubmit={vi.fn()} />, "bn"));
    expect(screen.getByLabelText("বিকাশ")).toBeInTheDocument();
    expect(screen.getByTestId("payment-notice")).toHaveTextContent("সিমুলেটেড");
  });
});

describe("DemoPaymentPanel", () => {
  const panel = <DemoPaymentPanel paymentId="p" bookingId="b" method="card" amount="৳1,200" />;
  it("is clearly labelled, asks for no credentials and applies the chosen outcome through the server", async () => {
    simulate.mockResolvedValue("successful");
    render(wrap(panel));
    expect(screen.getByText(/Demo mode — simulated payment/)).toBeInTheDocument();
    expect(document.querySelector("input")).toBeNull();
    fireEvent.click(screen.getByTestId("simulate-success"));
    await waitFor(() => expect(simulate).toHaveBeenCalledWith({ paymentId: "p", outcome: "successful" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/en/dashboard/bookings/b"));
  });
  it("sends failed and cancelled outcomes, and shows an error when the server refuses", async () => {
    simulate.mockResolvedValueOnce("failed");
    const { unmount } = render(wrap(panel));
    fireEvent.click(screen.getByTestId("simulate-fail"));
    await waitFor(() => expect(simulate).toHaveBeenCalledWith({ paymentId: "p", outcome: "failed" }));
    unmount();
    simulate.mockResolvedValueOnce("error");
    render(wrap(panel));
    fireEvent.click(screen.getByTestId("simulate-cancel"));
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not be applied/i);
    expect(push).toHaveBeenCalledTimes(1);
  });
});

describe("My Bookings list", () => {
  const row = (over: object) => ({ bookingId: "11111111-1111-4111-8111-111111111111", facilityName: "Arena", facilitySlug: "arena", startsAt: "2099-01-01T10:00:00Z", bookedPrice: 120000, status: "Confirmed" as const, paymentStatus: "successful" as const, paymentReference: "PF0123456789AB", paymentProvider: "demo_simulated" as const, ...over });
  it("shows payment status and reference, details link, and Find Players only for a confirmed upcoming booking", () => {
    render(wrap(<AccountBookingList role="player" rows={[
      row({}),
      row({ bookingId: "22222222-2222-4222-8222-222222222222", status: "Pending", paymentStatus: "pending", paymentReference: "PFAAAAAAAAAAAA" }),
    ]} />));
    expect(screen.getAllByTestId("booking-payment")[0]).toHaveTextContent("Payment successful · Ref PF0123456789AB");
    expect(screen.getAllByTestId("find-players")).toHaveLength(1);
    expect(screen.getAllByTestId("find-players")[0]).toHaveAttribute("href", "/en/players?booking=11111111-1111-4111-8111-111111111111");
    const links = screen.getAllByTestId("view-booking");
    expect(links[0]).toHaveTextContent("View details");
    expect(links[1]).toHaveTextContent("Continue payment");
    expect(screen.queryByText(/Invite Players/i)).not.toBeInTheDocument();
  });
});
