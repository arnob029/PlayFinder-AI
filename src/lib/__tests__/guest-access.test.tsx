import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Link from "next/link";
import { isProtectedPath } from "@/lib/auth/protected-path";
import { requireApiAccount } from "@/lib/auth/api-account";
import { GuestAccessBoundary } from "@/components/auth/GuestAccessBoundary";
import { POST } from "@/app/api/ai/synergy/route";
import messages from "../../../messages/en/auth.json";

const { session } = vi.hoisted(() => ({ session: vi.fn() }));
vi.mock("@/lib/auth/account-session", () => ({ getAccountSession: session }));
vi.mock("@/lib/auth/MockAuthContext", () => ({ useMockAuth: () => ({ session: { isAuthenticated: false } }) }));
vi.mock("next-intl", () => ({ useLocale: () => "en", useTranslations: () => (key: string) =>
  key.split(".").reduce<unknown>((value, part) => (value as Record<string, unknown>)[part], messages) }));

beforeEach(() => vi.resetAllMocks());
describe("guest access", () => {
  it("protects all application sections and keeps Home, About and auth entry points open", () => {
    for (const path of ["/en/discover", "/bn/players/someone", "/matches", "/en/dashboard/settings", "/en/facilities/example", "/bn/owner/dashboard", "/en/admin/dashboard"]) expect(isProtectedPath(path)).toBe(true);
    for (const path of ["/en", "/bn/", "/en/about", "/bn/login", "/en/register", "/en/auth/confirm", "/bn/auth/recovery", "/en/auth/reset-password", "/en/verify-email", "/bn/verify-email", "/en/email-verified", "/bn/email-verified"]) expect(isProtectedPath(path)).toBe(false);
  });
  it("opens a modal preserving the clicked destination for both sign in and signup", () => {
    render(<GuestAccessBoundary><Link href="/en/discover?sport=cricket">Discover</Link></GuestAccessBoundary>);
    fireEvent.click(screen.getByRole("link", { name: "Discover" }));
    expect(screen.getByRole("dialog", { name: messages.guest.title })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: messages.login.submit })).toHaveAttribute("href", "/en/login?next=%2Fdiscover%3Fsport%3Dcricket");
    expect(screen.getByRole("link", { name: messages.register.page_title })).toHaveAttribute("href", "/en/register?next=%2Fdiscover%3Fsport%3Dcricket");
  });
  it("denies anonymous and mock API sessions before calling the model", async () => {
    for (const value of [{ isAuthenticated: false }, { isAuthenticated: true, userId: "synthetic", role: "player", isMockSession: true }]) {
      session.mockResolvedValue(value);
      expect((await requireApiAccount())?.status).toBe(401);
      expect((await POST(new Request("http://localhost/api/ai/synergy", { method: "POST", body: "{}" }))).status).toBe(401);
    }
  });
  it("accepts verified application sessions and reports service failure truthfully", async () => {
    session.mockResolvedValueOnce({ isAuthenticated: true, userId: "verified", role: "player", isMockSession: false })
      .mockResolvedValueOnce({ isAuthenticated: false, failure: "unavailable" });
    expect(await requireApiAccount()).toBeNull();
    expect((await requireApiAccount())?.status).toBe(503);
  });
});
