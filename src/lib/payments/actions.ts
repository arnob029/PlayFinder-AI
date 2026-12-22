"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { readAccountSession } from "@/lib/auth/account-session";
import { getPaymentOptions, getShurjoPayConfig } from "./config";
import { startGatewayCheckout } from "./gateway-flow";
import { PAYMENT_METHODS, isUuid, parseBookingPayment, type BookingPaymentView, type PaymentMethod, type PaymentProviderId, type StoredPaymentMethod } from "./types";

export type CheckoutResult =
  | { ok: true; next: "demo" | "gateway"; bookingId: string; url: string }
  | { ok: false; error: "invalid" | "unavailable_slot" | "overlap" | "gateway_unavailable" | "failed"; bookingId?: string };

const SAFE_LOCALES = ["en", "bn"];

function resolveChoice(provider: unknown, method: unknown): { provider: PaymentProviderId; method: StoredPaymentMethod } | null {
  const options = getPaymentOptions();
  if (typeof provider !== "string" || !(options.providers as string[]).includes(provider)) return null;
  if (provider === "shurjopay_sandbox") return { provider, method: "gateway" };
  if (typeof method !== "string" || !(PAYMENT_METHODS as readonly string[]).includes(method)) return null;
  return { provider: "demo_simulated", method: method as PaymentMethod };
}

async function clientIp() {
  const forwarded = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded && /^[0-9a-f:.]{3,45}$/i.test(forwarded) ? forwarded : "127.0.0.1";
}

async function route(paymentId: string, bookingId: string, choice: { provider: PaymentProviderId }, locale: string): Promise<CheckoutResult> {
  revalidatePath("/[locale]/dashboard/[section]", "page");
  if (choice.provider === "demo_simulated") return { ok: true, next: "demo", bookingId, url: `/${locale}/dashboard/bookings/${bookingId}/pay` };
  const config = getShurjoPayConfig();
  const service = createSupabaseServiceClient();
  if (!config || !service) return { ok: false, error: "gateway_unavailable", bookingId };
  const started = await startGatewayCheckout({ service, config }, paymentId, locale, await clientIp());
  return started.ok ? { ok: true, next: "gateway", bookingId, url: started.checkoutUrl }
    : { ok: false, error: started.error === "unavailable" ? "gateway_unavailable" : "failed", bookingId };
}

/** Reserves the slot as an unpaid booking with a payment attempt, then hands over to the chosen provider. */
export async function startBookingCheckout(input: { slotId: string; notes: string; provider: string; method: string; locale: string }): Promise<CheckoutResult> {
  const choice = resolveChoice(input.provider, input.method);
  if (!choice || !isUuid(input.slotId) || typeof input.notes !== "string" || input.notes.length > 500 || !SAFE_LOCALES.includes(input.locale)) return { ok: false, error: "invalid" };
  const client = await createSupabaseServerClient();
  if (!client || (await readAccountSession(client)).role !== "player") return { ok: false, error: "invalid" };
  const { data, error } = await client.rpc("create_booking_payment", { p_slot_id: input.slotId, p_notes: input.notes.trim(), p_provider: choice.provider, p_method: choice.method });
  if (error) return { ok: false, error: error.hint === "overlap" ? "overlap" : error.code === "P0001" ? "unavailable_slot" : "failed" };
  const row = data as { booking_id?: unknown; payment_id?: unknown } | null;
  if (!row || !isUuid(row.booking_id) || !isUuid(row.payment_id)) return { ok: false, error: "failed" };
  return route(row.payment_id, row.booking_id, choice, input.locale);
}

/** Starts a fresh payment attempt for the caller's own unpaid booking (continue or retry). */
export async function continueBookingPayment(input: { bookingId: string; provider: string; method: string; locale: string }): Promise<CheckoutResult> {
  const choice = resolveChoice(input.provider, input.method);
  if (!choice || !isUuid(input.bookingId) || !SAFE_LOCALES.includes(input.locale)) return { ok: false, error: "invalid" };
  const client = await createSupabaseServerClient();
  if (!client || (await readAccountSession(client)).role !== "player") return { ok: false, error: "invalid" };
  const { data, error } = await client.rpc("start_booking_payment", { p_booking_id: input.bookingId, p_provider: choice.provider, p_method: choice.method });
  const row = data as { booking_id?: unknown; payment_id?: unknown } | null;
  if (error || !row || !isUuid(row.booking_id) || !isUuid(row.payment_id)) return { ok: false, error: "failed" };
  return route(row.payment_id, row.booking_id, choice, input.locale);
}

/** Demonstration provider only. The outcome is applied by the database; the browser never sets a status itself. */
export async function simulateBookingPayment(input: { paymentId: string; outcome: string }): Promise<"successful" | "failed" | "cancelled" | "slot_lost" | "already" | "error"> {
  if (!isUuid(input.paymentId) || !["successful", "failed", "cancelled"].includes(input.outcome)) return "error";
  const client = await createSupabaseServerClient();
  if (!client) return "error";
  const { data, error } = await client.rpc("simulate_my_booking_payment", { p_payment_id: input.paymentId, p_outcome: input.outcome });
  if (error || typeof data !== "string" || !["successful", "failed", "cancelled", "slot_lost", "already"].includes(data)) return "error";
  revalidatePath("/[locale]/dashboard/[section]", "page");
  return data as "successful" | "failed" | "cancelled" | "slot_lost" | "already";
}

export async function getMyBookingPayment(bookingId: string): Promise<BookingPaymentView | null> {
  if (!isUuid(bookingId)) return null;
  const client = await createSupabaseServerClient();
  if (!client) return null;
  const { data, error } = await client.rpc("get_my_booking_payment", { p_booking_id: bookingId });
  return error ? null : parseBookingPayment(data);
}
