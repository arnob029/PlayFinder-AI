import { beforeEach, describe, expect, it, vi } from "vitest";
import { registerAccount, signIn } from "@/lib/auth/actions";
import { isPublicRegistrationRole, isUserRole } from "@/lib/data/contracts/enums";

const service = vi.hoisted(() => {
  const maybeSingle = vi.fn();
  const eq = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ select }));
  const auth = { getUser: vi.fn(), signInWithPassword: vi.fn(), signOut: vi.fn(), signUp: vi.fn() };
  const rpc = vi.fn();
  return { auth, from, eq, maybeSingle, rpc, connect: vi.fn(() => ({ auth, from, rpc })) };
});

vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: service.connect }));

vi.mock("@/lib/auth/callback-url", () => ({ authCallbackUrl: async () => new URL("https://staging.example.test/en/auth/confirm") }));

beforeEach(() => {
  vi.clearAllMocks();
  service.auth.signInWithPassword.mockResolvedValue({ error: null });
  service.auth.getUser.mockResolvedValue({ data: { user: { id: "verified-id" } }, error: null });
  service.auth.signUp.mockResolvedValue({ data: { user: { id: "verified-id" }, session: null }, error: null });
  service.rpc.mockResolvedValue({ data: null, error: null });

});

describe("Account roles", () => {
  it("distinguishes the three account roles from the two public registration roles", () => {
    const values = ["player", "owner", "super_admin", "guest", "unsupported", null];
    expect(values.filter(isUserRole)).toEqual(["player", "owner", "super_admin"]);
    expect(values.filter(isPublicRegistrationRole)).toEqual(["player", "owner"]);
  });

  it.each(["player", "owner", "super_admin"])("detects %s from the verified account profile", async (role) => {
    service.maybeSingle.mockResolvedValue({
      data: { role_key: role, account_status: "active", username: "qa_player", display_name: "QA Player" },
      error: null,
    });
    await expect(signIn(" QA@example.test ", "fixture-secret")).resolves.toEqual({ status: "signedIn", role });
    expect(service.auth.signInWithPassword).toHaveBeenCalledWith({
      email: "qa@example.test",
      password: "fixture-secret",
    });
    expect(service.eq).toHaveBeenCalledWith("id", "verified-id");
  });

  it("clears a session whose authenticated profile is suspended", async () => {
    service.maybeSingle.mockResolvedValue({ data: { role_key: "owner", account_status: "suspended" }, error: null });
    await expect(signIn("qa@example.test", "fixture-secret")).resolves.toEqual({ status: "denied" });
    expect(service.auth.signOut).toHaveBeenCalled();
  });

  it("rejects privileged registration, then sends valid public signup to Supabase", async () => {
    const input = { email: "QA@example.test", displayName: "QA", accountName: "qa_player", password: "fixture-secret", confirmPassword: "fixture-secret" };
    await expect(registerAccount({ ...input, role: "super_admin" })).resolves.toEqual({ status: "invalid" });
    expect(service.auth.signUp).not.toHaveBeenCalled();

    await expect(registerAccount({ ...input, role: "player" })).resolves.toEqual({ status: "checkEmail" });
    expect(service.auth.signUp).toHaveBeenCalledWith({
      email: "qa@example.test", password: "fixture-secret",
      options: { emailRedirectTo: "https://staging.example.test/en/auth/confirm", data: { registration_role: "player", display_name: "QA", account_name: "qa_player" } },
    });
  });

  it("reports a disabled signup gate accurately", async () => {
    service.auth.signUp.mockResolvedValue({ error: { code: "signup_disabled", status: 422 } });
    await expect(registerAccount({
      role: "player", email: "qa@example.test", displayName: "QA", accountName: "qa_player", password: "synthetic-password", confirmPassword: "synthetic-password",
    })).resolves.toEqual({ status: "signupDisabled" });
  });
});

describe("Owner application boundary", () => {
  const input = { role: "owner", email: "owner@example.test", displayName: "Synthetic Owner", accountName: "Synthetic business", password: "synthetic-secret", confirmPassword: "synthetic-secret" };
  it("does not submit Owner signup against the legacy immediate-role trigger", async () => {
    service.rpc.mockResolvedValue({ data: null, error: { code: "PGRST202" } });
    await expect(registerAccount(input)).resolves.toEqual({ status: "ownerSetupRequired" });
    expect(service.auth.signUp).not.toHaveBeenCalled();
  });
  it("submits self-service Owner registration only when the trusted contract is installed", async () => {
    service.rpc.mockResolvedValue({ data: "self_service_owner_v1", error: null });
    await expect(registerAccount(input)).resolves.toEqual({ status: "checkEmailOwner" });
    expect(service.auth.signUp).toHaveBeenCalledWith(expect.objectContaining({ options: expect.objectContaining({ data: { registration_role: "owner", account_name: "Synthetic business", display_name: "Synthetic Owner" } }) }));
  });
  it("routes signed-in applicants to their true pending status rather than Owner management", async () => {
    service.maybeSingle.mockResolvedValue({ data: { role_key: "player", account_status: "active" }, error: null });
    service.rpc.mockResolvedValue({ data: { status: "pending", business_name: "Synthetic business", submitted_at: "2026-12-15T00:00:00Z", decision_reason: null }, error: null });
    await expect(signIn(input.email,input.password)).resolves.toEqual({ status: "pendingApproval" });
  });
  it("distinguishes provisioning failures from a transient outage", async () => {
    service.rpc.mockResolvedValue({ data: "self_service_owner_v1", error: null });
    service.auth.signUp.mockResolvedValue({ error: { code: "unexpected_failure", status: 500, name: "AuthApiError" } });
    await expect(registerAccount(input)).resolves.toEqual({ status: "provisioningFailed" });
  });
});
