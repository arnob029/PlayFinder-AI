import { beforeEach, describe, expect, it, vi } from "vitest";
import { checkRegistrationUsername, registerAccount, resendVerificationEmail } from "@/lib/auth/actions";

const service = vi.hoisted(() => {
  const auth = { signUp: vi.fn(), resend: vi.fn(), signOut: vi.fn(), getUser: vi.fn() };
  const rpc = vi.fn();
  return { auth, rpc, connect: vi.fn(() => ({ auth, rpc })) };
});
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: service.connect }));
vi.mock("@/lib/auth/callback-url", () => ({ authCallbackUrl: async () => new URL("https://staging.example.test/en/auth/confirm") }));

const input = { role: "player", email: "a@example.test", displayName: "A", accountName: "free_name", password: "long-enough-1", confirmPassword: "long-enough-1" };
beforeEach(() => {
  vi.clearAllMocks();
  service.auth.signUp.mockResolvedValue({ data: { user: { id: "u" }, session: null }, error: null });
  service.auth.resend.mockResolvedValue({ error: null });
  service.rpc.mockResolvedValue({ data: "available", error: null });
});

describe("registration username", () => {
  it.each(["available", "taken", "invalid"])("passes the database verdict %s through", async (verdict) => {
    service.rpc.mockResolvedValue({ data: verdict, error: null });
    await expect(checkRegistrationUsername("some_name")).resolves.toBe(verdict);
    expect(service.rpc).toHaveBeenCalledWith("check_username_availability", { p_username: "some_name" });
  });
  it.each(["ab", "bad-name", "has space", "x".repeat(33), "", null, 42])("rejects the format of %s without asking the database", async (name) => {
    await expect(checkRegistrationUsername(name)).resolves.toBe("invalid");
    expect(service.rpc).not.toHaveBeenCalled();
  });
  it("reports unknown, never a verdict, when the check cannot be made", async () => {
    service.rpc.mockResolvedValue({ data: null, error: { code: "PGRST202" } });
    await expect(checkRegistrationUsername("some_name")).resolves.toBe("unknown");
  });
  it("rechecks at submit and refuses to create the account for a taken username", async () => {
    service.rpc.mockResolvedValue({ data: "taken", error: null });
    await expect(registerAccount(input)).resolves.toEqual({ status: "usernameUnavailable" });
    expect(service.auth.signUp).not.toHaveBeenCalled();
  });
  it("creates the account when the username is free", async () => {
    await expect(registerAccount(input)).resolves.toEqual({ status: "checkEmail" });
    expect(service.auth.signUp).toHaveBeenCalledTimes(1);
  });
  const generic = { name: "AuthRetryableFetchError", status: 500, message: "Database error saving new user" };
  const unknown = { data: null, error: { code: "PGRST202" } };
  it("still lets the database decide when the availability check is unavailable", async () => {
    service.rpc.mockResolvedValue(unknown);
    service.auth.signUp.mockResolvedValue({ error: generic });
    await expect(registerAccount(input)).resolves.toEqual({ status: "usernameUnavailable" });
  });
  it("recognises the raw duplicate error too", async () => {
    service.rpc.mockResolvedValue(unknown);
    service.auth.signUp.mockResolvedValue({ error: { code: "23505", status: 500, name: "AuthApiError", message: 'duplicate key value violates unique constraint "profiles_username_key"' } });
    await expect(registerAccount(input)).resolves.toEqual({ status: "usernameUnavailable" });
  });
  it("a username claimed between the check and the signup is reported as unavailable", async () => {
    service.rpc.mockResolvedValueOnce({ data: "available", error: null }).mockResolvedValueOnce({ data: "taken", error: null });
    service.auth.signUp.mockResolvedValue({ error: generic });
    await expect(registerAccount(input)).resolves.toEqual({ status: "usernameUnavailable" });
  });
  it("does not blame a username that is still free for a provisioning failure", async () => {
    service.auth.signUp.mockResolvedValue({ error: generic });
    await expect(registerAccount(input)).resolves.toEqual({ status: "provisioningFailed" });
  });
  it("leaves other provider errors alone", async () => {
    service.auth.signUp.mockResolvedValue({ error: { code: "weak_password", status: 422, name: "AuthWeakPasswordError", message: "weak" } });
    await expect(registerAccount(input)).resolves.toEqual({ status: "passwordRejected" });
  });
  it.each(["ab", "bad-name", "has space"])("refuses the invalid Player username %s", async (accountName) => {
    await expect(registerAccount({ ...input, accountName })).resolves.toEqual({ status: "invalid" });
    expect(service.auth.signUp).not.toHaveBeenCalled();
  });
});

describe("registration password", () => {
  it("refuses mismatched passwords before contacting the provider", async () => {
    await expect(registerAccount({ ...input, confirmPassword: "different-1" })).resolves.toEqual({ status: "passwordMismatch" });
    expect(service.auth.signUp).not.toHaveBeenCalled();
    expect(service.rpc).not.toHaveBeenCalled();
  });
  it("requires a confirmation", async () => {
    await expect(registerAccount({ ...input, confirmPassword: undefined })).resolves.toEqual({ status: "invalid" });
  });
  it("keeps the existing minimum length", async () => {
    await expect(registerAccount({ ...input, password: "short", confirmPassword: "short" })).resolves.toEqual({ status: "invalid" });
  });
});

describe("resending the verification email", () => {
  it("sends through the allowlisted callback and keeps the return path", async () => {
    await expect(resendVerificationEmail({ email: " A@Example.test ", locale: "en", next: "/dashboard/bookings" })).resolves.toBe("sent");
    expect(service.auth.resend).toHaveBeenCalledWith({ type: "signup", email: "a@example.test",
      options: { emailRedirectTo: "https://staging.example.test/en/auth/confirm?next=%2Fdashboard%2Fbookings" } });
  });
  it.each([["over_email_send_rate_limit", 429, "rateLimited"], ["unexpected_failure", 500, "unavailable"], ["email_address_invalid", 400, "invalid"]])(
    "maps provider error %s to %s", async (code, status, expected) => {
      service.auth.resend.mockResolvedValue({ error: { code, status } });
      await expect(resendVerificationEmail({ email: "a@example.test" })).resolves.toBe(expected);
    });
  it.each(["", "not-an-email", null, 5])("rejects %s without contacting the provider", async (email) => {
    await expect(resendVerificationEmail({ email })).resolves.toBe("invalid");
    expect(service.auth.resend).not.toHaveBeenCalled();
  });
});
