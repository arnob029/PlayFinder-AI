import { beforeEach, describe, expect, it, vi } from "vitest";
import { finishPasswordRecovery, registerAccount, requestPasswordRecovery, signIn } from "@/lib/auth/actions";
import { isPublicRegistrationRole, isUserRole } from "@/lib/data/contracts/enums";

const service = vi.hoisted(() => {
  const maybeSingle = vi.fn();
  const eq = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ select }));
  const auth = { getUser: vi.fn(), signInWithPassword: vi.fn(), signOut: vi.fn(), signUp: vi.fn() };
  return { auth, from, eq, maybeSingle, connect: vi.fn(() => ({ auth, from })) };
});

vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: service.connect }));

const recovery = vi.hoisted(() => {
  const auth = { resetPasswordForEmail: vi.fn(), verifyOtp: vi.fn(), updateUser: vi.fn(), signOut: vi.fn() };
  return { auth, connect: vi.fn(() => ({ auth })) };
});
vi.mock("@supabase/supabase-js", () => ({ createClient: recovery.connect }));
vi.mock("@/lib/supabase/config", () => ({
  getSupabasePublicConfig: () => ({ url: "https://example.test", publicKey: "fixture-public-key" }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  service.auth.signInWithPassword.mockResolvedValue({ error: null });
  service.auth.getUser.mockResolvedValue({ data: { user: { id: "verified-id" } }, error: null });
  service.auth.signUp.mockResolvedValue({ data: { session: null }, error: null });
  recovery.auth.resetPasswordForEmail.mockResolvedValue({ error: null });
  recovery.auth.verifyOtp.mockResolvedValue({ data: { session: {}, user: { id: "verified-id" } }, error: null });
  recovery.auth.updateUser.mockResolvedValue({ error: null });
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
    const input = { email: "QA@example.test", displayName: "QA", accountName: "qa_player", password: "fixture-secret" };
    await expect(registerAccount({ ...input, role: "super_admin" })).resolves.toEqual({ status: "invalid" });
    expect(service.auth.signUp).not.toHaveBeenCalled();

    await expect(registerAccount({ ...input, role: "player" })).resolves.toEqual({ status: "checkEmail" });
    expect(service.auth.signUp).toHaveBeenCalledWith({
      email: "qa@example.test", password: "fixture-secret",
      options: { data: { registration_role: "player", display_name: "QA", account_name: "qa_player" } },
    });
  });

  it("reports a disabled signup gate accurately", async () => {
    service.auth.signUp.mockResolvedValue({ error: { code: "signup_disabled", status: 422 } });
    await expect(registerAccount({
      role: "player", email: "qa@example.test", displayName: "QA", accountName: "qa_player", password: "synthetic-password",
    })).resolves.toEqual({ status: "signupDisabled" });
  });
});

describe("Password recovery", () => {
  function form() {
    const input = new FormData();
    input.set("email", " QA@example.test ");
    input.set("code", "123456");
    input.set("newPassword", "synthetic-password");
    input.set("confirmPassword", "synthetic-password");
    return input;
  }

  it("uses an isolated Auth client and gives unknown emails the same response", async () => {
    await expect(requestPasswordRecovery("idle", form())).resolves.toBe("sent");
    recovery.auth.resetPasswordForEmail.mockResolvedValue({ error: { code: "user_not_found" } });
    await expect(requestPasswordRecovery("idle", form())).resolves.toBe("sent");
    expect(recovery.auth.resetPasswordForEmail).toHaveBeenCalledWith("qa@example.test");
    expect(recovery.connect).toHaveBeenCalledWith("https://example.test", "fixture-public-key", {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    expect(service.connect).not.toHaveBeenCalled();
  });

  it("requires a valid recovery code before changing a password", async () => {
    recovery.auth.verifyOtp.mockResolvedValueOnce({ error: { name: "AuthApiError", status: 403 } });
    await expect(finishPasswordRecovery("idle", form())).resolves.toBe("invalidCode");
    expect(recovery.auth.updateUser).not.toHaveBeenCalled();
    await expect(finishPasswordRecovery("idle", form())).resolves.toBe("saved");
    expect(recovery.auth.verifyOtp).toHaveBeenCalledWith({ email: "qa@example.test", token: "123456", type: "recovery" });
    expect(recovery.auth.updateUser).toHaveBeenCalledWith({ password: "synthetic-password" });
    expect(recovery.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("rejects mismatched passwords without consuming a code", async () => {
    const input = form();
    input.set("confirmPassword", "synthetic-mismatch");
    await expect(finishPasswordRecovery("idle", input)).resolves.toBe("invalid");
    expect(recovery.auth.verifyOtp).not.toHaveBeenCalled();
  });
});
