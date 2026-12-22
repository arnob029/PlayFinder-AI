import type { SupabaseClient } from "@supabase/supabase-js";
import type { ShurjoPayConfig } from "./config";
import { PAYMENT_REFERENCE, isUuid } from "./types";
import { GatewayError, getToken, initiatePayment, verifyPayment, type Fetch } from "./shurjopay";

type Deps = { service: Pick<SupabaseClient, "rpc">; config: ShurjoPayConfig; fetchImpl?: Fetch };
type GatewayPayment = {
  payment_id: string; booking_id: string; reference: string; provider: string; status: string; amount_paisa: number;
  provider_txn_id: string | null; booking_status: string; customer_name: string; customer_email: string; customer_phone: string | null;
};

function parseGatewayPayment(data: unknown): GatewayPayment | null {
  const d = data as Record<string, unknown> | null;
  if (!d || !isUuid(d.payment_id) || !isUuid(d.booking_id) || typeof d.reference !== "string" || !PAYMENT_REFERENCE.test(d.reference) ||
      d.provider !== "shurjopay_sandbox" || typeof d.status !== "string" || !Number.isSafeInteger(d.amount_paisa) ||
      typeof d.customer_name !== "string" || typeof d.customer_email !== "string") return null;
  return d as unknown as GatewayPayment;
}

/** Creates the provider order for an existing pending payment and returns the hosted checkout URL. */
export async function startGatewayCheckout(deps: Deps, paymentId: string, locale: string, clientIp: string):
  Promise<{ ok: true; checkoutUrl: string } | { ok: false; error: "unavailable" | "failed" }> {
  try {
    const { data } = await deps.service.rpc("get_gateway_payment", { p_payment_id: paymentId });
    const payment = parseGatewayPayment(data);
    if (!payment || payment.status !== "pending") return { ok: false, error: "failed" };
    const auth = await getToken(deps.config, deps.fetchImpl);
    const callback = (extra: string) => {
      const url = new URL(deps.config.returnUrl);
      url.searchParams.set("ref", payment.reference); url.searchParams.set("locale", locale);
      if (extra) url.searchParams.set("flow", extra);
      return url.toString();
    };
    const cancel = new URL(deps.config.cancelUrl);
    cancel.searchParams.set("ref", payment.reference); cancel.searchParams.set("locale", locale); cancel.searchParams.set("flow", "cancel");
    const order = await initiatePayment(deps.config, auth, {
      reference: payment.reference, amountBdt: payment.amount_paisa / 100,
      customerName: payment.customer_name || "PlayFinder Player", customerEmail: payment.customer_email,
      // The gateway requires these fields; PlayFinder does not collect a postal address, so no value is invented.
      customerPhone: payment.customer_phone ?? "N/A", customerAddress: "N/A", customerCity: "N/A",
      returnUrl: callback(""), cancelUrl: cancel.toString(), clientIp,
    }, deps.fetchImpl);
    if (order.customerOrderId !== payment.reference) return { ok: false, error: "failed" };
    const { data: stored } = await deps.service.rpc("record_gateway_initiation", { p_payment_id: payment.payment_id, p_txn: order.spOrderId });
    if (stored !== true) return { ok: false, error: "failed" };
    return { ok: true, checkoutUrl: order.checkoutUrl };
  } catch (error) {
    return { ok: false, error: error instanceof GatewayError ? "unavailable" : "failed" };
  }
}

export type GatewayReturn = {
  bookingId: string | null;
  result: "successful" | "failed" | "cancelled" | "pending" | "mismatch" | "slot_lost" | "unknown" | "unavailable";
};

/**
 * Handles the customer's return. Query parameters are never proof of payment: the stored provider order is
 * verified with the provider, then reference, amount and provider order are checked against the local record.
 */
export async function completeGatewayReturn(deps: Deps, reference: unknown): Promise<GatewayReturn> {
  if (typeof reference !== "string" || !PAYMENT_REFERENCE.test(reference)) return { bookingId: null, result: "unknown" };
  try {
    const { data } = await deps.service.rpc("get_gateway_payment_by_reference", { p_reference: reference });
    const payment = parseGatewayPayment(data);
    if (!payment) return { bookingId: null, result: "unknown" };
    const bookingId = payment.booking_id;
    if (payment.status === "successful") return { bookingId, result: "successful" };
    if (!payment.provider_txn_id) return { bookingId, result: "pending" };
    const auth = await getToken(deps.config, deps.fetchImpl);
    const verification = await verifyPayment(deps.config, auth, payment.provider_txn_id, deps.fetchImpl);
    if (verification.outcome === "pending") return { bookingId, result: "pending" };
    if (verification.customerOrderId !== payment.reference ||
        (verification.spOrderId && verification.spOrderId !== payment.provider_txn_id)) return { bookingId, result: "mismatch" };
    const { data: outcome, error } = await deps.service.rpc("finalize_gateway_payment", {
      p_payment_id: payment.payment_id, p_txn: payment.provider_txn_id,
      p_amount_paisa: verification.amountPaisa ?? -1, p_outcome: verification.outcome, p_code: verification.code,
    });
    if (error || typeof outcome !== "string") return { bookingId, result: "unavailable" };
    if (outcome === "already") return { bookingId, result: verification.outcome === "successful" ? "successful" : verification.outcome };
    if (outcome === "mismatch" || outcome === "slot_lost" || outcome === "successful" || outcome === "failed" || outcome === "cancelled") return { bookingId, result: outcome };
    return { bookingId, result: "unknown" };
  } catch {
    return { bookingId: null, result: "unavailable" };
  }
}
