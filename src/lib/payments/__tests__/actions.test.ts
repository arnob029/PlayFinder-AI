// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
const role = vi.hoisted(() => ({ value: "player" }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => ({ rpc }) }));
vi.mock("@/lib/auth/account-session", () => ({ readAccountSession: async () => ({ role: role.value }) }));
vi.mock("@/lib/supabase/service", () => ({ createSupabaseServiceClient: () => null }));

import { continueBookingPayment, getMyBookingPayment, simulateBookingPayment, startBookingCheckout } from "../actions";

const slot = "44444444-4444-4444-8444-444444444444";
const booking = "22222222-2222-4222-8222-222222222222";
const payment = "11111111-1111-4111-8111-111111111111";
beforeEach(() => { rpc.mockReset(); role.value = "player"; for (const k of ["SHURJOPAY_BASE_URL", "SHURJOPAY_USERNAME", "SHURJOPAY_PASSWORD", "SHURJOPAY_PREFIX", "SUPABASE_SERVICE_ROLE_KEY", "PAYMENT_PROVIDER"]) delete process.env[k]; });

describe("startBookingCheckout", () => {
  it("creates an unpaid booking and sends a demo payment to the demo screen", async () => {
    rpc.mockResolvedValue({ data: { booking_id: booking, payment_id: payment }, error: null });
    expect(await startBookingCheckout({ slotId: slot, notes: " hi ", provider: "demo_simulated", method: "nagad", locale: "en" }))
      .toEqual({ ok: true, next: "demo", bookingId: booking, url: `/en/dashboard/bookings/${booking}/pay` });
    expect(rpc).toHaveBeenCalledWith("create_booking_payment", { p_slot_id: slot, p_notes: "hi", p_provider: "demo_simulated", p_method: "nagad" });
  });
  it("rejects invalid slot, method, provider, locale, long notes and non-players without calling the database", async () => {
    const base = { slotId: slot, notes: "", provider: "demo_simulated", method: "bkash", locale: "en" };
    for (const bad of [{ slotId: "x" }, { method: "paypal" }, { provider: "stripe" }, { locale: "fr" }, { notes: "x".repeat(501) }]) expect((await startBookingCheckout({ ...base, ...bad })).ok).toBe(false);
    role.value = "owner";
    expect((await startBookingCheckout(base)).ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("does not offer the gateway when it is not configured", async () => {
    expect(await startBookingCheckout({ slotId: slot, notes: "", provider: "shurjopay_sandbox", method: "gateway", locale: "en" })).toEqual({ ok: false, error: "invalid" });
    expect(rpc).not.toHaveBeenCalled();
  });
  it("maps database refusals to specific, safe errors", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: "P0001", message: "Booking slot unavailable", hint: null } });
    expect(await startBookingCheckout({ slotId: slot, notes: "", provider: "demo_simulated", method: "card", locale: "bn" })).toEqual({ ok: false, error: "unavailable_slot" });
    rpc.mockResolvedValueOnce({ data: null, error: { code: "P0001", message: "overlap", hint: "overlap" } });
    expect(await startBookingCheckout({ slotId: slot, notes: "", provider: "demo_simulated", method: "card", locale: "bn" })).toEqual({ ok: false, error: "overlap" });
    rpc.mockResolvedValueOnce({ data: null, error: { code: "XX000", message: "secret internals" } });
    expect(await startBookingCheckout({ slotId: slot, notes: "", provider: "demo_simulated", method: "card", locale: "bn" })).toEqual({ ok: false, error: "failed" });
  });
  it("reports an unavailable gateway while keeping the unpaid booking for a later retry", async () => {
    Object.assign(process.env, { SHURJOPAY_BASE_URL: "https://g.test/api", SHURJOPAY_USERNAME: "u", SHURJOPAY_PASSWORD: "p", SHURJOPAY_PREFIX: "PX", NEXT_PUBLIC_SITE_URL: "https://s.test", SUPABASE_SERVICE_ROLE_KEY: "k" });
    rpc.mockResolvedValue({ data: { booking_id: booking, payment_id: payment }, error: null });
    expect(await startBookingCheckout({ slotId: slot, notes: "", provider: "shurjopay_sandbox", method: "gateway", locale: "en" })).toEqual({ ok: false, error: "gateway_unavailable", bookingId: booking });
  });
});

describe("continueBookingPayment / simulateBookingPayment / getMyBookingPayment", () => {
  it("continues only with valid ids and options", async () => {
    expect((await continueBookingPayment({ bookingId: "bad", provider: "demo_simulated", method: "card", locale: "en" })).ok).toBe(false);
    rpc.mockResolvedValue({ data: { booking_id: booking, payment_id: payment }, error: null });
    expect((await continueBookingPayment({ bookingId: booking, provider: "demo_simulated", method: "card", locale: "en" })).ok).toBe(true);
    expect(rpc).toHaveBeenCalledWith("start_booking_payment", { p_booking_id: booking, p_provider: "demo_simulated", p_method: "card" });
  });
  it("simulates only the three allowed outcomes and returns what the database decided", async () => {
    expect(await simulateBookingPayment({ paymentId: payment, outcome: "paid" })).toBe("error");
    expect(await simulateBookingPayment({ paymentId: "x", outcome: "successful" })).toBe("error");
    expect(rpc).not.toHaveBeenCalled();
    rpc.mockResolvedValueOnce({ data: "successful", error: null });
    expect(await simulateBookingPayment({ paymentId: payment, outcome: "successful" })).toBe("successful");
    rpc.mockResolvedValueOnce({ data: null, error: { code: "42501" } });
    expect(await simulateBookingPayment({ paymentId: payment, outcome: "failed" })).toBe("error");
    rpc.mockResolvedValueOnce({ data: "garbage", error: null });
    expect(await simulateBookingPayment({ paymentId: payment, outcome: "failed" })).toBe("error");
  });
  it("returns null for foreign or malformed booking payment data", async () => {
    expect(await getMyBookingPayment("nope")).toBeNull();
    rpc.mockResolvedValue({ data: null, error: null });
    expect(await getMyBookingPayment(booking)).toBeNull();
  });
});
