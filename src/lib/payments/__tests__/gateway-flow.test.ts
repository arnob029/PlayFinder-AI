// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { completeGatewayReturn, startGatewayCheckout } from "../gateway-flow";
import type { ShurjoPayConfig } from "../config";

const config: ShurjoPayConfig = { baseUrl: "https://gateway.test/api", username: "u", password: "p", prefix: "PX", returnUrl: "https://site.test/api/payments/shurjopay/return", cancelUrl: "https://site.test/api/payments/shurjopay/return" };
const ids = { payment: "11111111-1111-4111-8111-111111111111", booking: "22222222-2222-4222-8222-222222222222" };
const REF = "PF0123456789AB";
const payment = (over = {}) => ({ payment_id: ids.payment, booking_id: ids.booking, reference: REF, provider: "shurjopay_sandbox", status: "pending", amount_paisa: 120000,
  provider_txn_id: "sp1", booking_status: "Pending", customer_name: "Player", customer_email: "p@x.test", customer_phone: null, ...over });

function setup(opts: { record?: unknown; verification?: unknown; finalize?: unknown; finalizeError?: unknown; gatewayDown?: boolean } = {}) {
  const rpc = vi.fn(async (name: string) => {
    if (name === "get_gateway_payment_by_reference" || name === "get_gateway_payment") return { data: opts.record === undefined ? payment() : opts.record, error: null };
    if (name === "record_gateway_initiation") return { data: true, error: null };
    if (name === "finalize_gateway_payment") return { data: opts.finalize ?? "successful", error: opts.finalizeError ?? null };
    return { data: null, error: null };
  });
  const fetchImpl = vi.fn(async (url: string) => {
    if (opts.gatewayDown) throw new Error("down");
    const path = new URL(url).pathname;
    const json = (body: unknown) => new Response(JSON.stringify(body));
    if (path.endsWith("/get_token")) return json({ token: "t", store_id: 1, sp_code: "200" });
    if (path.endsWith("/secret-pay")) return json({ checkout_url: "https://checkout.test/?x=1", sp_order_id: "sp1", customer_order_id: REF });
    return json(opts.verification ?? [{ order_id: "sp1", sp_code: 1000, amount: 1200, customer_order_id: REF }]);
  }) as unknown as typeof fetch;
  return { deps: { service: { rpc } as never, config, fetchImpl }, rpc, fetchImpl };
}
const finalizeCall = (rpc: ReturnType<typeof setup>["rpc"]) => (rpc.mock.calls as unknown as [string, Record<string, unknown>][]).find((call) => call[0] === "finalize_gateway_payment");

describe("completeGatewayReturn", () => {
  it("confirms only after server-side verification matches reference, provider order and amount", async () => {
    const { deps, rpc } = setup();
    expect(await completeGatewayReturn(deps, REF)).toEqual({ bookingId: ids.booking, result: "successful" });
    expect(finalizeCall(rpc)?.[1]).toEqual({ p_payment_id: ids.payment, p_txn: "sp1", p_amount_paisa: 120000, p_outcome: "successful", p_code: "1000" });
  });
  it("ignores anything that is not one of our payment references (no gateway call)", async () => {
    const { deps, fetchImpl } = setup();
    for (const bad of [null, undefined, "", "sp1", "PF123", `${REF}x`, "../x"]) expect((await completeGatewayReturn(deps, bad)).result).toBe("unknown");
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it("reports an unknown reference as unknown", async () => {
    const { deps } = setup({ record: null });
    expect((await completeGatewayReturn(deps, REF)).result).toBe("unknown");
  });
  it("waits when checkout was never initiated or the gateway has not decided", async () => {
    expect((await completeGatewayReturn(setup({ record: payment({ provider_txn_id: null }) }).deps, REF)).result).toBe("pending");
    const undecided = setup({ verification: [{ order_id: "sp1", sp_code: 1068, customer_order_id: REF }] });
    expect((await completeGatewayReturn(undecided.deps, REF)).result).toBe("pending");
    expect(finalizeCall(undecided.rpc)).toBeUndefined();
  });
  it("does not confirm when the verified order belongs to a different reference", async () => {
    const { deps, rpc } = setup({ verification: [{ order_id: "sp1", sp_code: 1000, amount: 1200, customer_order_id: "PFAAAAAAAAAAAA" }] });
    expect((await completeGatewayReturn(deps, REF)).result).toBe("mismatch");
    expect(finalizeCall(rpc)).toBeUndefined();
  });
  it("does not confirm when the verified provider order differs from the stored one", async () => {
    const { deps, rpc } = setup({ verification: [{ order_id: "spOTHER", sp_code: 1000, amount: 1200, customer_order_id: REF }] });
    expect((await completeGatewayReturn(deps, REF)).result).toBe("mismatch");
    expect(finalizeCall(rpc)).toBeUndefined();
  });
  it("passes a wrong amount to the database, which refuses it", async () => {
    const { deps, rpc } = setup({ verification: [{ order_id: "sp1", sp_code: 1000, amount: 1, customer_order_id: REF }], finalize: "mismatch" });
    expect((await completeGatewayReturn(deps, REF)).result).toBe("mismatch");
    expect(finalizeCall(rpc)?.[1]).toMatchObject({ p_amount_paisa: 100 });
  });
  it("records failed and cancelled results and never calls them successful", async () => {
    const failed = setup({ verification: [{ order_id: "sp1", sp_code: 1001, customer_order_id: REF }], finalize: "failed" });
    expect((await completeGatewayReturn(failed.deps, REF)).result).toBe("failed");
    const cancelled = setup({ verification: [{ order_id: "sp1", sp_code: 1002, customer_order_id: REF }], finalize: "cancelled" });
    expect((await completeGatewayReturn(cancelled.deps, REF)).result).toBe("cancelled");
  });
  it("is idempotent for repeated callbacks", async () => {
    const done = setup({ record: payment({ status: "successful" }) });
    expect((await completeGatewayReturn(done.deps, REF)).result).toBe("successful");
    expect(done.fetchImpl).not.toHaveBeenCalled();
    const repeat = setup({ finalize: "already" });
    expect((await completeGatewayReturn(repeat.deps, REF)).result).toBe("successful");
  });
  it("reports slot_lost and gateway-unavailable without confirming", async () => {
    expect((await completeGatewayReturn(setup({ finalize: "slot_lost" }).deps, REF)).result).toBe("slot_lost");
    expect((await completeGatewayReturn(setup({ gatewayDown: true }).deps, REF)).result).toBe("unavailable");
    expect((await completeGatewayReturn(setup({ finalizeError: { message: "x" } }).deps, REF)).result).toBe("unavailable");
  });
});

describe("startGatewayCheckout", () => {
  it("creates the provider order and stores its id", async () => {
    const { deps, rpc, fetchImpl } = setup({ record: payment({ provider_txn_id: null }) });
    expect(await startGatewayCheckout(deps, ids.payment, "en", "10.0.0.1")).toEqual({ ok: true, checkoutUrl: "https://checkout.test/?x=1" });
    expect(rpc).toHaveBeenCalledWith("record_gateway_initiation", { p_payment_id: ids.payment, p_txn: "sp1" });
    const secret = (fetchImpl as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.find((c) => c[0].endsWith("/secret-pay"))!;
    const body = JSON.parse(secret[1].body as string);
    expect(body.amount).toBe(1200);
    expect(body.return_url).toContain(`ref=${REF}`);
    expect(body.cancel_url).toContain("flow=cancel");
    expect(body.customer_phone).toBe("N/A");
  });
  it("refuses a payment that is no longer pending", async () => {
    expect(await startGatewayCheckout(setup({ record: payment({ status: "successful" }) }).deps, ids.payment, "en", "1.1.1.1")).toEqual({ ok: false, error: "failed" });
  });
  it("reports an unreachable gateway as unavailable", async () => {
    expect(await startGatewayCheckout(setup({ gatewayDown: true }).deps, ids.payment, "en", "1.1.1.1")).toEqual({ ok: false, error: "unavailable" });
  });
});
