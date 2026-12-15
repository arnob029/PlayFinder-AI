import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NextIntlClientProvider } from "next-intl";
import { PlatformStoreProvider } from "@/lib/data/PlatformStoreContext";
import { MOCK_SESSIONS } from "@/lib/auth/mock-session";
import { PlayerDashboardContent } from "../PlayerDashboardContent";
import { PasswordStrength } from "@/components/auth/PasswordStrength";
import dashboard from "../../../../messages/en/dashboard.json";
import common from "../../../../messages/en/common.json";
import players from "../../../../messages/en/players.json";
import matches from "../../../../messages/en/matches.json";
import auth from "../../../../messages/en/auth.json";
import bnAuth from "../../../../messages/bn/auth.json";

vi.mock("next/navigation", () => ({ usePathname: () => "/en/dashboard/bookings" }));
vi.mock("@/lib/auth/MockAuthContext", () => ({ useMockAuth: () => ({ session: MOCK_SESSIONS.player, setRole: vi.fn() }) }));
const messages = { dashboard, common, players, matches, auth };

describe("Separate Player workspace screens", () => {
  it("keeps personal settings out of Overview", () => {
    const { container } = render(<NextIntlClientProvider locale="en" messages={messages}><PlatformStoreProvider><PlayerDashboardContent /></PlatformStoreProvider></NextIntlClientProvider>);
    expect(screen.getByRole("heading", { name: dashboard.sections.bookings })).toBeInTheDocument();
    expect(container.querySelector("#settings")).toBeNull();
    expect(container.querySelector("main form")).toBeNull();
  });
  it("shows only the dedicated Bookings content and marks the route active", () => {
    const { container } = render(<NextIntlClientProvider locale="en" messages={messages}><PlatformStoreProvider><PlayerDashboardContent section="bookings" /></PlatformStoreProvider></NextIntlClientProvider>);
    expect(container.querySelector("#bookings")).not.toBeNull();
    expect(container.querySelector("#matches")).toBeNull();
    expect(container.querySelector("#notifications")).toBeNull();
    expect(container.querySelector("aside a[aria-current=page]")).toHaveAttribute("href", "/en/dashboard/bookings");
  });
});

describe("Password feedback", () => {
  it.each([["en", auth], ["bn", bnAuth]] as const)("updates accessible feedback in %s without repeating the password", (locale, translation) => {
    const { rerender, container } = render(<NextIntlClientProvider locale={locale} messages={{ auth: translation }}><PasswordStrength password="tiny" /></NextIntlClientProvider>);
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "1");
    expect(screen.getByText(translation.strength.minimum)).toBeInTheDocument();
    const password = "SYNTHETIC-long-test-passphrase";
    rerender(<NextIntlClientProvider locale={locale} messages={{ auth: translation }}><PasswordStrength password={password} /></NextIntlClientProvider>);
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "4");
    expect(container.textContent).not.toContain(password);
  });
});
