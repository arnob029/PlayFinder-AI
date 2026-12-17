import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/[locale]/auth/confirm/route";
import { safeReturnPath } from "@/lib/auth/return-path";

const auth = vi.hoisted(() => ({ verifyOtp: vi.fn(), exchangeCodeForSession: vi.fn(), getUser: vi.fn(), signOut: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => ({ auth }) }));
beforeEach(() => {
  vi.clearAllMocks();
  auth.verifyOtp.mockResolvedValue({ error: null });
  auth.exchangeCodeForSession.mockResolvedValue({ error: null });
  auth.getUser.mockResolvedValue({ data: { user: { email_confirmed_at: "2026-12-15T00:00:00Z" } }, error: null });
  auth.signOut.mockResolvedValue({ error: null });
});
const confirm = (query: string, locale = "en") => GET(new NextRequest(`https://example.test/${locale}/auth/confirm?${query}`), { params: Promise.resolve({ locale }) });

describe("Email confirmation", () => {
  it("verifies a token and sends the user to login with server-created feedback", async () => {
    const response = await confirm("token_hash=synthetic-token&type=email&next=%2Fdashboard%2Fbookings");
    expect(auth.verifyOtp).toHaveBeenCalledWith({ type: "email", token_hash: "synthetic-token" });
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(response.headers.get("location")).toBe("https://example.test/en/login?next=%2Fdashboard%2Fbookings");
    expect(response.cookies.get("playfinder-email-verified")?.value).toBe("yes");
    expect(response.headers.get("set-cookie")).toContain("HttpOnly");
  });
  it("exchanges PKCE codes and keeps the Bangla locale", async () => {
    const response = await confirm("code=synthetic-code", "bn");
    expect(auth.exchangeCodeForSession).toHaveBeenCalledWith("synthetic-code");
    expect(response.headers.get("location")).toBe("https://example.test/bn/login");
  });
  it("does not treat a success query parameter as verification", async () => {
    const response = await confirm("confirmation=success");
    expect(auth.getUser).not.toHaveBeenCalled();
    expect(response.headers.get("location")).toContain("confirmation=invalid");
    expect(response.cookies.get("playfinder-email-verified")?.value).not.toBe("yes");
  });
  it("rejects expired or reused links", async () => {
    auth.verifyOtp.mockResolvedValue({ error: { code: "otp_expired" } });
    const response = await confirm("token_hash=synthetic-expired");
    expect(auth.getUser).not.toHaveBeenCalled();
    expect(response.headers.get("location")).toContain("confirmation=invalid");
  });
  it("rejects an exchange without a confirmed user", async () => {
    auth.getUser.mockResolvedValue({ data: { user: { email_confirmed_at: null } }, error: null });
    expect((await confirm("code=synthetic-code")).headers.get("location")).toContain("confirmation=invalid");
  });
  it("handles provider failures without leaking tokens", async () => {
    auth.exchangeCodeForSession.mockRejectedValue(new Error("provider failure"));
    const response = await confirm("code=synthetic-code");
    expect(response.headers.get("location")).not.toContain("synthetic-code");
    expect(response.headers.get("location")).toContain("confirmation=invalid");
  });
  it("tells a link opened in another browser apart from a bad link", async () => {
    auth.exchangeCodeForSession.mockResolvedValue({ error: { name: "AuthPKCECodeVerifierMissingError" } });
    const response = await confirm("code=synthetic-code", "bn");
    expect(response.headers.get("location")).toBe("https://example.test/bn/login?confirmation=other_browser");
    expect(response.cookies.get("playfinder-email-verified")?.value).not.toBe("yes");
  });
  it("treats a provider error redirect for a used or expired link as invalid", async () => {
    const response = await confirm("error=access_denied&error_code=otp_expired");
    expect(response.headers.get("location")).toBe("https://example.test/en/login?confirmation=invalid");
  });
  it("preserves the visible loopback host so callback cookies survive the redirect", async () => {
    const request = new NextRequest("http://localhost:3100/en/auth/confirm?token_hash=synthetic-token", { headers: { host: "127.0.0.1:3100" } });
    const response = await GET(request, { params: Promise.resolve({ locale: "en" }) });
    expect(response.headers.get("location")).toBe("http://127.0.0.1:3100/en/login");
  });
});

describe("Authentication return destinations", () => {
  it.each(["//evil.test", "/%2fexample.test", "/\\evil.test", "https://evil.test", "/en//evil.test", "/login", "/%0d%0aevil", "/%invalid"])("rejects unsafe destination %s", (value) => {
    expect(safeReturnPath(value)).toBeNull();
  });
  it("normalizes locale prefixes and retains application filters", () => {
    expect(safeReturnPath("/bn/discover?sport=football")).toBe("/discover?sport=football");
  });
});
