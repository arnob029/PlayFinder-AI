import type { ShurjoPayConfig } from "./config";

/**
 * ShurjoPay RESTful API client (https://shurjopay.com.bd/frontend-developers/direct-integration-with-api):
 *   POST {base}/get_token      {username, password}                  -> {token, store_id, sp_code, message, ...}
 *   POST {base}/secret-pay     Bearer token + order body             -> {checkout_url, sp_order_id, customer_order_id, ...}
 *   POST {base}/verification   Bearer token, {order_id: sp_order_id} -> [{sp_code, amount, customer_order_id, ...}]
 * sp_code 1000 = successful, 1001 = declined by issuer, 1002 = cancelled by customer.
 * Responses are validated strictly; nothing from the provider is trusted until it passes these checks.
 */
export type Fetch = typeof fetch;
export class GatewayError extends Error {}

const TIMEOUT_MS = 12_000;

async function post(config: ShurjoPayConfig, path: string, body: unknown, fetchImpl: Fetch, token?: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetchImpl(`${config.baseUrl}${path}`, {
      method: "POST", signal: controller.signal, cache: "no-store",
      headers: { "Content-Type": "application/json", Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new GatewayError(`gateway_http_${response.status}`);
    return await response.json();
  } catch (error) {
    throw error instanceof GatewayError ? error : new GatewayError("gateway_unreachable");
  } finally {
    clearTimeout(timer);
  }
}

export async function getToken(config: ShurjoPayConfig, fetchImpl: Fetch = fetch): Promise<{ token: string; storeId: string }> {
  const data = await post(config, "/get_token", { username: config.username, password: config.password }, fetchImpl) as Record<string, unknown>;
  const code = String(data?.sp_code ?? "");
  const store = data?.store_id;
  if (typeof data?.token !== "string" || !data.token || (typeof store !== "number" && typeof store !== "string") ||
      (code && code !== "1000" && code !== "200")) throw new GatewayError("gateway_auth_failed");
  return { token: data.token, storeId: String(store) };
}

export type InitiateOrder = {
  reference: string; amountBdt: number; customerName: string; customerEmail: string; customerPhone: string;
  customerAddress: string; customerCity: string; returnUrl: string; cancelUrl: string; clientIp: string;
};

export async function initiatePayment(config: ShurjoPayConfig, auth: { token: string; storeId: string }, order: InitiateOrder, fetchImpl: Fetch = fetch):
  Promise<{ checkoutUrl: string; spOrderId: string; customerOrderId: string }> {
  const data = await post(config, "/secret-pay", {
    prefix: config.prefix, token: auth.token, store_id: auth.storeId, return_url: order.returnUrl, cancel_url: order.cancelUrl,
    amount: order.amountBdt, order_id: order.reference, currency: "BDT", customer_name: order.customerName,
    customer_address: order.customerAddress, customer_email: order.customerEmail, customer_phone: order.customerPhone,
    customer_city: order.customerCity, client_ip: order.clientIp,
  }, fetchImpl, auth.token) as Record<string, unknown>;
  if (typeof data?.checkout_url !== "string" || typeof data.sp_order_id !== "string" || !/^[\w-]{3,100}$/.test(data.sp_order_id)) throw new GatewayError("gateway_initiate_failed");
  let url: URL;
  try { url = new URL(data.checkout_url); } catch { throw new GatewayError("gateway_initiate_failed"); }
  if (url.protocol !== "https:") throw new GatewayError("gateway_initiate_failed");
  return { checkoutUrl: url.toString(), spOrderId: data.sp_order_id, customerOrderId: String(data.customer_order_id ?? order.reference) };
}

export type Verification = {
  outcome: "successful" | "failed" | "cancelled" | "pending";
  code: string; spOrderId: string; customerOrderId: string; amountPaisa: number | null;
};

export async function verifyPayment(config: ShurjoPayConfig, auth: { token: string }, spOrderId: string, fetchImpl: Fetch = fetch): Promise<Verification> {
  const data = await post(config, "/verification", { order_id: spOrderId }, fetchImpl, auth.token);
  return parseVerification(data);
}

/** Pure: turns the provider's verification array into a decision. Anything unexpected is "pending", never "successful". */
export function parseVerification(data: unknown): Verification {
  const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | undefined;
  if (!row || typeof row !== "object") throw new GatewayError("gateway_verify_failed");
  const code = String(row.sp_code ?? "");
  const amount = typeof row.amount === "number" ? row.amount : typeof row.amount === "string" ? Number(row.amount) : NaN;
  const amountPaisa = Number.isFinite(amount) && amount >= 0 ? Math.round(amount * 100) : null;
  const outcome = code === "1000" ? "successful" : code === "1001" ? "failed" : code === "1002" ? "cancelled" : "pending";
  return {
    outcome, code: code.slice(0, 20), amountPaisa,
    spOrderId: typeof row.order_id === "string" ? row.order_id : "",
    customerOrderId: typeof row.customer_order_id === "string" || typeof row.customer_order_id === "number" ? String(row.customer_order_id) : "",
  };
}
