import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/[locale]/auth/recovery/route";
import { finishPasswordRecovery, requestPasswordRecovery } from "@/lib/auth/recovery-actions";
import { getVerifiedRecoveryClient, RECOVERY_PROOF_COOKIE } from "@/lib/auth/recovery-session";

const state = vi.hoisted(() => {
  const cookies = new Map<string, string>();
  const auth = { resetPasswordForEmail: vi.fn(), exchangeCodeForSession: vi.fn(), verifyOtp: vi.fn(), getUser: vi.fn(), getSession: vi.fn(), updateUser: vi.fn(), signOut: vi.fn() };
  return { cookies, auth, connect: vi.fn(() => ({ auth })) };
});
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (name: string) => state.cookies.has(name) ? { value: state.cookies.get(name) } : undefined, getAll: () => [...state.cookies].map(([name, value]) => ({ name, value })), set: (name: string, value: string) => state.cookies.set(name, value), delete: (name: string) => state.cookies.delete(name) }) }));
vi.mock("@supabase/ssr", () => ({ createServerClient: state.connect }));
vi.mock("@/lib/supabase/config", () => ({ getSupabasePublicConfig: () => ({ url: "https://staging.example.test", publicKey: "synthetic-public-key" }) }));
vi.mock("@/lib/auth/callback-url", async (original) => ({ ...await original<typeof import("@/lib/auth/callback-url")>(), authCallbackUrl: async (locale: string) => new URL(`https://staging.example.test/${locale === "bn" ? "bn" : "en"}/auth/recovery`) }));

const grant = { user: { id: "synthetic-id" }, session: { access_token: "synthetic-access-token" }, redirectType: "recovery" };
const callback = (query = "code=synthetic-recovery-code", locale = "en") => GET(new NextRequest(`https://staging.example.test/${locale}/auth/recovery?${query}`), { params: Promise.resolve({ locale }) });
const form = () => { const data = new FormData(); data.set("email", " OWNER@example.test "); data.set("locale", "bn"); data.set("newPassword", "synthetic-new-password"); data.set("confirmPassword", "synthetic-new-password"); return data; };
beforeEach(() => {
  vi.clearAllMocks(); state.cookies.clear();
  state.auth.resetPasswordForEmail.mockResolvedValue({ error: null });
  state.auth.exchangeCodeForSession.mockResolvedValue({ data: grant, error: null });
  state.auth.verifyOtp.mockResolvedValue({ data: grant, error: null });
  state.auth.getUser.mockResolvedValue({ data: { user: grant.user }, error: null });
  state.auth.getSession.mockResolvedValue({ data: { session: grant.session }, error: null });
  state.auth.updateUser.mockResolvedValue({ error: null });
  state.auth.signOut.mockResolvedValue({ error: null });
});

describe("Email-link recovery", () => {
  it("requests a localized PKCE link and enforces the resend cooldown", async () => {
    const result = await requestPasswordRecovery({ status: "idle", retryAt: 0 }, form());
    expect(result.status).toBe("sent");
    expect(state.auth.resetPasswordForEmail).toHaveBeenCalledWith("owner@example.test", { redirectTo: "https://staging.example.test/bn/auth/recovery" });
    expect(state.connect).toHaveBeenCalledWith(expect.anything(), expect.anything(), expect.objectContaining({ cookieOptions: expect.objectContaining({ name: "pf-recovery", httpOnly: true }) }));
    expect((await requestPasswordRecovery(result, form())).status).toBe("cooldown");
    expect(state.auth.resetPasswordForEmail).toHaveBeenCalledTimes(1);
  });
  it("gives unknown addresses the same success response", async () => {
    state.auth.resetPasswordForEmail.mockResolvedValue({ error: { code: "user_not_found" } });
    expect((await requestPasswordRecovery({ status: "idle", retryAt: 0 }, form())).status).toBe("sent");
  });
  it("verifies recovery, removes tokens from the destination, updates the password, and consumes the grant", async () => {
    const response = await callback();
    expect(response.headers.get("location")).toBe("https://staging.example.test/en/auth/reset-password");
    const proof = response.cookies.get(RECOVERY_PROOF_COOKIE)!.value;
    expect(proof).toMatch(/^[a-f0-9]{64}$/);
    state.cookies.set(RECOVERY_PROOF_COOKIE, proof);
    expect(await getVerifiedRecoveryClient()).not.toBeNull();
    expect(await finishPasswordRecovery("idle", form())).toBe("saved");
    expect(state.auth.updateUser).toHaveBeenCalledWith({ password: "synthetic-new-password" });
    expect(state.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(await finishPasswordRecovery("idle", form())).toBe("expired");
    expect(state.auth.updateUser).toHaveBeenCalledTimes(1);
  });
  it("does not accept a normal login code as a recovery grant", async () => {
    state.auth.exchangeCodeForSession.mockResolvedValue({ data: { ...grant, redirectType: null }, error: null });
    const response = await callback();
    expect(response.cookies.get(RECOVERY_PROOF_COOKIE)?.value).not.toMatch(/^[a-f0-9]{64}$/);
    expect(response.headers.get("location")).toContain("state=expired");
  });
  it("supports recovery token hashes and the Bangla locale", async () => {
    const hash = "a".repeat(64);
    const response = await callback(`token_hash=${hash}&type=recovery`, "bn");
    expect(state.auth.verifyOtp).toHaveBeenCalledWith({ type: "recovery", token_hash: hash });
    expect(response.headers.get("location")).toBe("https://staging.example.test/bn/auth/reset-password");
  });
  it.each(["", "verified=true", "token_hash=bad&type=recovery", `token_hash=${"a".repeat(64)}&type=email`, "code=synthetic-recovery-code&token_hash=ambiguous"])("rejects malformed or forged callback %s", async (query) => {
    expect((await callback(query)).headers.get("location")).toContain("state=expired");
    expect(state.auth.verifyOtp).not.toHaveBeenCalled();
    expect(state.auth.exchangeCodeForSession).not.toHaveBeenCalled();
  });
  it("rejects expired or reused links and revoked sessions", async () => {
    state.auth.exchangeCodeForSession.mockResolvedValue({ data: {}, error: { code: "flow_state_expired" } });
    expect((await callback()).headers.get("location")).toContain("state=expired");
    state.cookies.set(RECOVERY_PROOF_COOKIE, "a".repeat(64));
    state.auth.getUser.mockResolvedValue({ data: { user: null }, error: { status: 401 } });
    expect(await finishPasswordRecovery("idle", form())).toBe("expired");
    expect(state.auth.updateUser).not.toHaveBeenCalled();
  });
  it("rejects mismatched fields before touching the provider", async () => {
    const data = form(); data.set("confirmPassword", "different");
    expect(await finishPasswordRecovery("idle", data)).toBe("invalid");
    expect(state.auth.getUser).not.toHaveBeenCalled();
    expect(state.auth.updateUser).not.toHaveBeenCalled();
  });
});
