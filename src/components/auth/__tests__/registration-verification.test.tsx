import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import en from "../../../../messages/en/auth.json";
import bn from "../../../../messages/bn/auth.json";
import { RegisterPageContent } from "../RegisterPageContent";
import { VerifyEmailPendingContent } from "../VerifyEmailPendingContent";
import { EmailVerifiedContent } from "../EmailVerifiedContent";
import { ResendVerificationForm } from "../ResendVerificationForm";

const mocks = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), search: new URLSearchParams(),
  check: vi.fn(), register: vi.fn(), resend: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, replace: mocks.replace, refresh: mocks.refresh }),
  useSearchParams: () => mocks.search,
}));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("@/lib/auth/MockAuthContext", () => ({ useMockAuth: () => ({ session: { isAuthenticated: false } }) }));
vi.mock("@/lib/auth/actions", () => ({
  checkRegistrationUsername: mocks.check, registerAccount: mocks.register, resendVerificationEmail: mocks.resend,
}));

const wrap = (locale: "en" | "bn", ui: ReactNode) =>
  <NextIntlClientProvider locale={locale} messages={{ auth: locale === "en" ? en : bn }}>{ui}</NextIntlClientProvider>;
const text = (locale: "en" | "bn") => (locale === "en" ? en : bn);

beforeEach(() => {
  vi.clearAllMocks(); vi.useFakeTimers(); window.sessionStorage.clear(); mocks.search = new URLSearchParams();
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

const type = (label: RegExp | string, value: string) => fireEvent.change(typeof label === "string" && label.startsWith("#") ? document.querySelector(label)! : screen.getByLabelText(label), { target: { value } });
const settle = async (ms = 500) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };

describe.each(["en", "bn"] as const)("sign up, %s", (locale) => {
  const t = text(locale).register;
  const renderPage = () => render(wrap(locale, <RegisterPageContent />));
  const fill = (username = "free_name") => {
    type(t.display_name, "Test Person");
    type(new RegExp(`^${t.username}`), username);
    type(new RegExp(`^${t.email_label}`), "person@example.test");
    type("#reg-password", "long-enough-1");
  };

  it("has required Password and Confirm Password fields", () => {
    renderPage();
    const password = document.getElementById("reg-password") as HTMLInputElement;
    const confirm = document.getElementById("reg-confirm-password") as HTMLInputElement;
    expect(screen.getByText(t.confirm_password_label)).toBeInTheDocument();
    expect(password.required && confirm.required).toBe(true);
    expect(confirm.type).toBe("password");
  });

  it("shows green availability and red unavailability right under the username after a short pause", async () => {
    renderPage();
    mocks.check.mockResolvedValue("available");
    type(new RegExp(`^${t.username}`), "free_name");
    expect(mocks.check).not.toHaveBeenCalled();
    await settle();
    expect(mocks.check).toHaveBeenCalledWith("free_name");
    const ok = screen.getByRole("status");
    expect(ok).toHaveTextContent(t.username_available);
    expect(ok.className).toContain("text-status-success-text");
    expect(ok.previousElementSibling).toBe(screen.getByLabelText(new RegExp(`^${t.username}`)));
    mocks.check.mockResolvedValue("taken");
    type(new RegExp(`^${t.username}`), "taken_name");
    await settle();
    const bad = screen.getByRole("alert");
    expect(bad).toHaveTextContent(t.username_taken);
    expect(bad.className).toContain("text-status-error-text");
  });

  it("validates the format without asking the server, and ignores stale answers", async () => {
    renderPage();
    type(new RegExp(`^${t.username}`), "bad-name");
    await settle();
    expect(mocks.check).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(t.username_invalid);
    let release!: (value: string) => void;
    mocks.check.mockReturnValueOnce(new Promise((resolve) => { release = resolve; }));
    type(new RegExp(`^${t.username}`), "first_name");
    await settle();
    type(new RegExp(`^${t.username}`), "bad-again");
    release("available");
    await settle(10);
    expect(screen.queryByText(t.username_available)).toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent(t.username_invalid);
  });

  it("shows nothing when the availability check cannot be made", async () => {
    renderPage();
    mocks.check.mockResolvedValue("unknown");
    type(new RegExp(`^${t.username}`), "some_name");
    await settle();
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("blocks submission when the passwords differ", async () => {
    renderPage();
    fill();
    type("#reg-confirm-password", "different-1");
    expect(screen.getByRole("alert")).toHaveTextContent(text(locale).errors.passwordMismatch);
    expect(screen.getByRole("button", { name: t.submit })).toBeDisabled();
    fireEvent.submit(screen.getByRole("button", { name: t.submit }).closest("form")!);
    await settle(10);
    expect(mocks.register).not.toHaveBeenCalled();
  });

  it("does not submit a username the live check found taken", async () => {
    renderPage();
    mocks.check.mockResolvedValue("taken");
    fill("taken_name");
    type("#reg-confirm-password", "long-enough-1");
    await settle();
    fireEvent.submit(screen.getByRole("button", { name: t.submit }).closest("form")!);
    await settle(10);
    expect(mocks.register).not.toHaveBeenCalled();
    expect(screen.getAllByRole("alert").some((node) => node.textContent === text(locale).errors.usernameUnavailable)).toBe(true);
  });

  it("goes to the verification page after a successful sign up, and not after a failure", async () => {
    renderPage();
    mocks.check.mockResolvedValue("available");
    mocks.register.mockResolvedValueOnce({ status: "usernameUnavailable" }).mockResolvedValueOnce({ status: "checkEmail" });
    fill();
    type("#reg-confirm-password", "long-enough-1");
    await settle();
    fireEvent.submit(screen.getByRole("button", { name: t.submit }).closest("form")!);
    await settle(10);
    expect(mocks.push).not.toHaveBeenCalled();
    expect(screen.getAllByRole("alert").some((node) => node.textContent === text(locale).errors.usernameUnavailable)).toBe(true);
    fireEvent.submit(screen.getByRole("button", { name: t.submit }).closest("form")!);
    await settle(10);
    expect(mocks.register).toHaveBeenLastCalledWith(expect.objectContaining({ email: "person@example.test", confirmPassword: "long-enough-1", locale }));
    expect(mocks.push).toHaveBeenCalledWith(`/${locale}/verify-email`);
    expect(JSON.parse(window.sessionStorage.getItem("playfinder-pending-verification")!)).toEqual({ email: "person@example.test", role: "player" });
  });
});

describe.each(["en", "bn"] as const)("verification pending page, %s", (locale) => {
  const t = text(locale).verify;
  it("shows the address, instructions and a resend action after sign up", async () => {
    window.sessionStorage.setItem("playfinder-pending-verification", JSON.stringify({ email: "person@example.test", role: "player" }));
    render(wrap(locale, <VerifyEmailPendingContent />));
    await settle(10);
    expect(screen.getByRole("heading", { name: t.heading })).toBeInTheDocument();
    expect(screen.getByText(t.lead)).toBeInTheDocument();
    expect(screen.getByTestId("verification-email")).toHaveTextContent("person@example.test");
    expect(screen.getByText(t.instructions)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.resend })).toBeInTheDocument();
    expect(mocks.replace).not.toHaveBeenCalled();
  });
  it("is not shown without a successful sign up", async () => {
    render(wrap(locale, <VerifyEmailPendingContent />));
    await settle(10);
    expect(screen.queryByRole("heading", { name: t.heading })).toBeNull();
    expect(mocks.replace).toHaveBeenCalledWith(`/${locale}/register`);
  });
});

describe("resend verification email", () => {
  const t = en.verify;
  it("shows loading, then success and a cooldown", async () => {
    let finish!: (value: string) => void;
    mocks.resend.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    render(wrap("en", <ResendVerificationForm email="person@example.test" />));
    fireEvent.click(screen.getByRole("button", { name: t.resend }));
    await settle(10);
    expect(screen.getByRole("button", { name: t.resending })).toBeDisabled();
    expect(mocks.resend).toHaveBeenCalledWith({ email: "person@example.test", locale: "en", next: undefined });
    await act(async () => { finish("sent"); });
    expect(screen.getByRole("status")).toHaveTextContent(t.resent);
    expect(screen.getByRole("button", { name: t.resend })).toBeDisabled();
    expect(screen.getByText("You can resend again in 60s.")).toBeInTheDocument();
    await settle(61000);
    expect(screen.getByRole("button", { name: t.resend })).toBeEnabled();
  });
  it.each([["rateLimited", t.rate_limited], ["unavailable", t.unavailable], ["configuration", t.configuration], ["invalid", t.invalid]])("shows the %s error", async (result, message) => {
    mocks.resend.mockResolvedValue(result);
    render(wrap("en", <ResendVerificationForm email="person@example.test" />));
    fireEvent.click(screen.getByRole("button", { name: t.resend }));
    await settle(10);
    expect(screen.getByRole("alert")).toHaveTextContent(message);
  });
  it("asks for an email address when none is known", async () => {
    mocks.resend.mockResolvedValue("sent");
    render(wrap("bn", <ResendVerificationForm />));
    fireEvent.change(screen.getByLabelText(bn.verify.email_label), { target: { value: "a@example.test" } });
    fireEvent.click(screen.getByRole("button", { name: bn.verify.resend }));
    await settle(10);
    expect(mocks.resend).toHaveBeenCalledWith(expect.objectContaining({ email: "a@example.test", locale: "bn" }));
  });
});

describe.each(["en", "bn"] as const)("verification result page, %s", (locale) => {
  const t = text(locale).verified;
  it("success: confirms the account and links to the localized login page", () => {
    render(wrap(locale, <EmailVerifiedContent outcome="success" />));
    expect(screen.getByRole("heading", { name: t.success_title })).toBeInTheDocument();
    expect(screen.getByText(t.success_body)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: t.go_to_login })).toHaveAttribute("href", `/${locale}/login`);
    expect(screen.queryByRole("button", { name: text(locale).verify.resend })).toBeNull();
  });
  it("keeps a safe return path on the login link and drops an unsafe one", () => {
    render(wrap(locale, <EmailVerifiedContent outcome="success" next="/dashboard/bookings" />));
    expect(screen.getByRole("link", { name: t.go_to_login })).toHaveAttribute("href", `/${locale}/login?next=%2Fdashboard%2Fbookings`);
    cleanup();
    render(wrap(locale, <EmailVerifiedContent outcome="success" next="https://evil.test" />));
    expect(screen.getByRole("link", { name: t.go_to_login })).toHaveAttribute("href", `/${locale}/login`);
  });
  it.each([["expired", "expired"], ["invalid", "invalid"], ["other_browser", "other_browser"]] as const)("%s link: clear message and a way forward", (outcome, key) => {
    render(wrap(locale, <EmailVerifiedContent outcome={outcome} />));
    expect(screen.getByRole("heading", { name: t[`${key}_title` as keyof typeof t] })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(t[`${key}_body` as keyof typeof t]);
    expect(screen.getByRole("link", { name: t.go_to_login })).toHaveAttribute("href", `/${locale}/login`);
    expect(screen.queryByText(t.success_title)).toBeNull();
    expect(Boolean(screen.queryByRole("button", { name: text(locale).verify.resend }))).toBe(outcome !== "other_browser");
  });
  it("upgrades a generic invalid page to expired when the provider reported an expired or used link", () => {
    window.history.replaceState(null, "", "/x#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired");
    render(wrap(locale, <EmailVerifiedContent outcome="invalid" />));
    expect(screen.getByRole("heading", { name: t.expired_title })).toBeInTheDocument();
    window.history.replaceState(null, "", "/");
  });
});
