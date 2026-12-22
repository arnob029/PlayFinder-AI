// @vitest-environment node
import { describe, expect, it } from "vitest";
import { getPaymentOptions, getShurjoPayConfig, isGatewayConfigured } from "../config";
import { parseBookingPayment } from "../types";
import { bookingState } from "@/components/payments/BookingPaymentPage";

const gateway = { SHURJOPAY_BASE_URL: "https://sandbox.example/api/", SHURJOPAY_USERNAME: "u", SHURJOPAY_PASSWORD: "p", SHURJOPAY_PREFIX: "PX", NEXT_PUBLIC_SITE_URL: "https://site.test", SUPABASE_SERVICE_ROLE_KEY: "k" };

describe("payment configuration", () => {
  it("offers only the demo provider without gateway credentials", () => {
    expect(getPaymentOptions({})).toEqual({ providers: ["demo_simulated"], defaultProvider: "demo_simulated" });
    expect(getShurjoPayConfig({})).toBeNull();
  });
  it("needs credentials, a return URL and the service key before offering the gateway", () => {
    expect(isGatewayConfigured({ ...gateway, SUPABASE_SERVICE_ROLE_KEY: undefined })).toBe(false);
    expect(isGatewayConfigured({ ...gateway, SHURJOPAY_PASSWORD: "" })).toBe(false);
    expect(isGatewayConfigured(gateway)).toBe(true);
    expect(getShurjoPayConfig(gateway)).toMatchObject({ baseUrl: "https://sandbox.example/api", returnUrl: "https://site.test/api/payments/shurjopay/return" });
    expect(getPaymentOptions(gateway).providers).toEqual(["demo_simulated", "shurjopay_sandbox"]);
  });
  it("PAYMENT_PROVIDER picks the default only when that provider is available", () => {
    expect(getPaymentOptions({ ...gateway, PAYMENT_PROVIDER: "shurjopay_sandbox" }).defaultProvider).toBe("shurjopay_sandbox");
    expect(getPaymentOptions({ PAYMENT_PROVIDER: "shurjopay_sandbox" }).defaultProvider).toBe("demo_simulated");
  });
  it("rejects an insecure gateway base URL", () => {
    expect(getShurjoPayConfig({ ...gateway, SHURJOPAY_BASE_URL: "http://sandbox.example/api" })).toBeNull();
    expect(getShurjoPayConfig({ ...gateway, SHURJOPAY_BASE_URL: "http://127.0.0.1:9/api" })).not.toBeNull();
  });
});

const view = (over: { booking?: object; payment?: object | null } = {}) => ({
  booking: { id: "22222222-2222-4222-8222-222222222222", status: "Pending", payment_status: "pending", booking_mode: "instant", duration_min: 60, price_paisa: 120000, notes: null,
    created_at: "2099-01-01T10:00:00Z", date: "2099-01-02", start_time: "18:00", end_time: "19:00", expires_at: "2099-01-01T10:30:00Z", ...over.booking },
  facility: { id: "33333333-3333-4333-8333-333333333333", name: "Arena", slug: "arena", address: "Road 1" },
  payment: over.payment === null ? null : { id: "11111111-1111-4111-8111-111111111111", reference: "PF0123456789AB", provider: "demo_simulated", method: "bkash", status: "pending", amount_paisa: 120000, paid_at: null, failure_reason: null, ...over.payment },
});

describe("booking payment view", () => {
  it("parses a valid database response and rejects malformed ones", () => {
    expect(parseBookingPayment(view())?.booking.startTime).toBe("18:00");
    expect(parseBookingPayment(view({ booking: { status: "Weird" } }))).toBeNull();
    expect(parseBookingPayment(view({ payment: { provider: "paypal" } }))).toBeNull();
    expect(parseBookingPayment({ booking: null })).toBeNull();
    expect(parseBookingPayment(null)).toBeNull();
  });
  it("derives exactly one state from the stored statuses", () => {
    const state = (over: Parameters<typeof view>[0]) => bookingState(parseBookingPayment(view(over))!);
    expect(state({})).toBe("pending");
    expect(state({ booking: { status: "Confirmed", payment_status: "successful" } })).toBe("confirmed");
    expect(state({ booking: { payment_status: "successful" } })).toBe("awaiting_owner");
    expect(state({ booking: { payment_status: "failed" } })).toBe("failed");
    expect(state({ booking: { payment_status: "cancelled" } })).toBe("cancelled");
    expect(state({ booking: { status: "Expired", payment_status: "cancelled" } })).toBe("expired");
    expect(state({ booking: { status: "Cancelled", payment_status: "successful" }, payment: { status: "successful", failure_reason: "slot_taken" } })).toBe("slot_lost");
    expect(state({ booking: { status: "Cancelled", payment_status: "successful" } })).toBe("booking_cancelled");
  });
});
