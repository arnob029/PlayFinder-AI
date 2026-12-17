import { afterEach, describe, expect, it, vi } from "vitest";
import { authCallbackUrl, authRedirectUrl } from "@/lib/auth/callback-url";

const request = vi.hoisted(() => ({ headers: new Headers() }));
vi.mock("next/headers", () => ({ headers: async () => request.headers }));
afterEach(() => { vi.unstubAllEnvs(); request.headers = new Headers(); });

describe("Auth callback origins", () => {
  it.each(["confirm", "recovery"] as const)("builds the %s link on the configured production site", async (path) => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://site.example.test");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("VERCEL_BRANCH_URL", "branch.example.test");
    expect((await authCallbackUrl("bn", path))?.href).toBe(`https://site.example.test/bn/auth/${path}`);
  });
  it("keeps a preview deployment on its own host", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://site.example.test");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_BRANCH_URL", "branch.example.test");
    expect((await authCallbackUrl("en", "confirm"))?.href).toBe("https://branch.example.test/en/auth/confirm");
    expect(authRedirectUrl(new Request("https://branch.example.test/en/auth/confirm"), "/en/login").href).toBe("https://branch.example.test/en/login");
  });
  it("infers the loopback origin in local development", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("VERCEL_ENV", "");
    request.headers = new Headers({ origin: "http://localhost:3000", host: "localhost:3000" });
    expect((await authCallbackUrl("en", "confirm"))?.href).toBe("http://localhost:3000/en/auth/confirm");
  });
  it("never infers an origin on Vercel", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("VERCEL_ENV", "production");
    request.headers = new Headers({ origin: "http://localhost:3000", host: "localhost:3000" });
    expect(await authCallbackUrl("en", "confirm")).toBeNull();
  });
});
