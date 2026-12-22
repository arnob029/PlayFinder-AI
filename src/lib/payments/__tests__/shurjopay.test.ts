// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { GatewayError, getToken, initiatePayment, parseVerification, verifyPayment } from "../shurjopay";
import type { ShurjoPayConfig } from "../config";

const config: ShurjoPayConfig = { baseUrl: "https://gateway.test/api", username: "u", password: "p", prefix: "PX", returnUrl: "https://site.test/r", cancelUrl: "https://site.test/c" };
const reply = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
const order = { reference: "PF0123456789AB", amountBdt: 1200, customerName: "N", customerEmail: "e@x.test", customerPhone: "N/A", customerAddress: "N/A", customerCity: "N/A", returnUrl: "https://site.test/r?ref=1", cancelUrl: "https://site.test/c?ref=1", clientIp: "127.0.0.1" };

describe("ShurjoPay client (documented endpoints, test double transport)", () => {
  it("requests a token with the documented fields", async () => {
    const f = reply({ token: "tok", store_id: 7, sp_code: "200", message: "Ok", token_type: "Bearer" });
    expect(await getToken(config, f)).toEqual({ token: "tok", storeId: "7" });
    const [url, init] = (f as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0];
    expect(url).toBe("https://gateway.test/api/get_token");
    expect(JSON.parse(init.body as string)).toEqual({ username: "u", password: "p" });
  });
  it("rejects a token response without a token, with a failing code, or with an HTTP error", async () => {
    await expect(getToken(config, reply({ sp_code: "1000" }))).rejects.toThrow(GatewayError);
    await expect(getToken(config, reply({ token: "t", store_id: 1, sp_code: "999" }))).rejects.toThrow("gateway_auth_failed");
    await expect(getToken(config, reply({}, 500))).rejects.toThrow("gateway_http_500");
    await expect(getToken(config, vi.fn(async () => { throw new Error("network"); }) as unknown as typeof fetch)).rejects.toThrow("gateway_unreachable");
  });
  it("initiates with a Bearer token and the documented body, and returns the checkout URL", async () => {
    const f = reply({ checkout_url: "https://checkout.test/?order_id=sp1", sp_order_id: "sp1", customer_order_id: "PF0123456789AB", transactionStatus: "Initiated" });
    const result = await initiatePayment(config, { token: "tok", storeId: "7" }, order, f);
    expect(result).toEqual({ checkoutUrl: "https://checkout.test/?order_id=sp1", spOrderId: "sp1", customerOrderId: "PF0123456789AB" });
    const [url, init] = (f as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0];
    expect(url).toBe("https://gateway.test/api/secret-pay");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
    const body = JSON.parse(init.body as string);
    expect(body).toMatchObject({ prefix: "PX", token: "tok", store_id: "7", amount: 1200, order_id: "PF0123456789AB", currency: "BDT", return_url: order.returnUrl, cancel_url: order.cancelUrl });
    for (const key of ["customer_name", "customer_address", "customer_email", "customer_phone", "customer_city", "client_ip"]) expect(body).toHaveProperty(key);
  });
  it("refuses a non-https or malformed checkout URL", async () => {
    await expect(initiatePayment(config, { token: "t", storeId: "1" }, order, reply({ checkout_url: "http://evil.test/", sp_order_id: "sp1" }))).rejects.toThrow(GatewayError);
    await expect(initiatePayment(config, { token: "t", storeId: "1" }, order, reply({ checkout_url: "not a url", sp_order_id: "sp1" }))).rejects.toThrow(GatewayError);
    await expect(initiatePayment(config, { token: "t", storeId: "1" }, order, reply({ checkout_url: "https://c.test/", sp_order_id: "" }))).rejects.toThrow(GatewayError);
  });
  it("verifies by the provider order id", async () => {
    const f = reply([{ order_id: "sp1", sp_code: 1000, amount: 1200, customer_order_id: "PF0123456789AB" }]);
    expect(await verifyPayment(config, { token: "tok" }, "sp1", f)).toEqual({ outcome: "successful", code: "1000", spOrderId: "sp1", customerOrderId: "PF0123456789AB", amountPaisa: 120000 });
    const [url, init] = (f as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0];
    expect(url).toBe("https://gateway.test/api/verification");
    expect(JSON.parse(init.body as string)).toEqual({ order_id: "sp1" });
  });
  it("maps documented sp_code values and never treats unknown codes as success", () => {
    expect(parseVerification([{ sp_code: "1000", amount: "10.50" }]).outcome).toBe("successful");
    expect(parseVerification([{ sp_code: "1000", amount: "10.50" }]).amountPaisa).toBe(1050);
    expect(parseVerification([{ sp_code: 1001 }]).outcome).toBe("failed");
    expect(parseVerification([{ sp_code: 1002, transaction_status: "Cancelled" }]).outcome).toBe("cancelled");
    expect(parseVerification([{ sp_code: 1068 }]).outcome).toBe("pending");
    expect(parseVerification([{}]).outcome).toBe("pending");
    expect(parseVerification([{ sp_code: 1000, amount: "abc" }]).amountPaisa).toBeNull();
    expect(() => parseVerification([])).toThrow(GatewayError);
    expect(() => parseVerification(null)).toThrow(GatewayError);
  });
});
