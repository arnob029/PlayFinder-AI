import type { PaymentOptions, PaymentProviderId } from "./types";

export type ShurjoPayConfig = {
  baseUrl: string; username: string; password: string; prefix: string; returnUrl: string; cancelUrl: string;
};

const clean = (value: string | undefined) => value?.trim() || undefined;

/** Server-only. A base URL must be https (the sandbox is https); anything else disables the gateway. */
export function getShurjoPayConfig(env: Record<string, string | undefined> = process.env): ShurjoPayConfig | null {
  const baseUrl = clean(env.SHURJOPAY_BASE_URL)?.replace(/\/+$/, "");
  const username = clean(env.SHURJOPAY_USERNAME);
  const password = clean(env.SHURJOPAY_PASSWORD);
  const prefix = clean(env.SHURJOPAY_PREFIX);
  const site = clean(env.NEXT_PUBLIC_SITE_URL)?.replace(/\/+$/, "");
  const returnUrl = clean(env.SHURJOPAY_RETURN_URL) ?? (site ? `${site}/api/payments/shurjopay/return` : undefined);
  const cancelUrl = clean(env.SHURJOPAY_CANCEL_URL) ?? returnUrl;
  if (!baseUrl || !username || !password || !prefix || !returnUrl || !cancelUrl) return null;
  try {
    const url = new URL(baseUrl);
    const local = ["localhost", "127.0.0.1"].includes(url.hostname);
    if (url.protocol !== "https:" && !(local && url.protocol === "http:")) return null;
    new URL(returnUrl); new URL(cancelUrl);
  } catch { return null; }
  return { baseUrl, username, password, prefix, returnUrl, cancelUrl };
}

/** The gateway also needs the server-only service role to record verified results. */
export function isGatewayConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(getShurjoPayConfig(env) && clean(env.SUPABASE_SERVICE_ROLE_KEY));
}

export function getPaymentOptions(env: Record<string, string | undefined> = process.env): PaymentOptions {
  const providers: PaymentProviderId[] = ["demo_simulated"];
  if (isGatewayConfigured(env)) providers.push("shurjopay_sandbox");
  const wanted = clean(env.PAYMENT_PROVIDER);
  const defaultProvider = wanted === "shurjopay_sandbox" && providers.includes("shurjopay_sandbox") ? "shurjopay_sandbox" : "demo_simulated";
  return { providers, defaultProvider };
}
