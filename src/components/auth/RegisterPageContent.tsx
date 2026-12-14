"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";

import type { AppLocale } from "@/lib/i18n/config";
import { registerAccount } from "@/lib/auth/actions";
import { useMockAuth } from "@/lib/auth/MockAuthContext";

/**
 * Registration supports ONLY Player and Turf Owner roles.
 */
export function RegisterPageContent() {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("auth");
  const router = useRouter();
  const { session } = useMockAuth();

  const [accountRole, setAccountRole] = React.useState<"player" | "owner">(
    "player",
  );
  const [displayName, setDisplayName] = React.useState("");
  const [usernameOrBusiness, setUsernameOrBusiness] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [resultStatus, setResultStatus] = React.useState<"invalid" | "denied" | "unavailable" | "checkEmail" | "signupDisabled" | null>(null);

  React.useEffect(() => {
    if (session.isAuthenticated) {
      router.replace(
        session.role === "owner"
          ? `/${locale}/owner/dashboard`
          : `/${locale}/dashboard`,
      );
    }
  }, [session.isAuthenticated, session.role, locale, router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setResultStatus(null);
    try {
      const result = await registerAccount({
        role: accountRole, displayName, accountName: usernameOrBusiness, email, password,
      });
      if (result.status === "signedIn") {
        const dashboard = result.role === "owner" ? "/owner/dashboard" : "/dashboard";
        router.replace(`/${locale}${dashboard}`);
        router.refresh();
        return;
      }
      setResultStatus(result.status);
    } catch {
      setResultStatus("unavailable");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="min-h-[calc(100vh-64px)] bg-bg-canvas px-4 py-12">
      <div className="mx-auto max-w-md rounded-md border border-border-subtle bg-bg-surface p-6 sm:p-8">
        <h1 className="text-h1 text-text-primary">
          {t("register.page_title")}
        </h1>
        <p className="mt-2 text-sm text-text-secondary">
          {t("register.subtitle")}
        </p>

        {/* Role Selector — Player vs Turf Owner only */}
        <div className="mt-6 grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-pressed={accountRole === "player"}
            onClick={() => setAccountRole("player")}
            className={`min-h-[44px] rounded-sm border px-3 text-xs font-semibold sm:text-sm ${
              accountRole === "player"
                ? "border-brand-primary bg-brand-primary text-white"
                : "border-border-strong bg-bg-surface text-text-primary"
            }`}
          >
            {t("register.role_player")}
          </button>
          <button
            type="button"
            aria-pressed={accountRole === "owner"}
            onClick={() => setAccountRole("owner")}
            className={`min-h-[44px] rounded-sm border px-3 text-xs font-semibold sm:text-sm ${
              accountRole === "owner"
                ? "border-brand-primary bg-brand-primary text-white"
                : "border-border-strong bg-bg-surface text-text-primary"
            }`}
          >
            {t("register.role_owner")}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="reg-name"
              className="mb-1.5 block text-sm font-medium text-text-primary"
            >
              {t("register.display_name")}
            </label>
            <input
              id="reg-name"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="min-h-[44px] w-full rounded-sm border border-border-strong px-3 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="reg-secondary"
              className="mb-1.5 block text-sm font-medium text-text-primary"
            >
              {accountRole === "player"
                ? t("register.username")
                : t("register.business_name")}
            </label>
            <input
              id="reg-secondary"
              type="text"
              required
              pattern={accountRole === "player" ? "[A-Za-z0-9_]{3,32}" : undefined}
              maxLength={100}
              value={usernameOrBusiness}
              onChange={(e) => setUsernameOrBusiness(e.target.value)}
              className="min-h-[44px] w-full rounded-sm border border-border-strong px-3 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="reg-email"
              className="mb-1.5 block text-sm font-medium text-text-primary"
            >
              {t("register.email_label")}
            </label>
            <input
              id="reg-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="min-h-[44px] w-full rounded-sm border border-border-strong px-3 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="reg-password"
              className="mb-1.5 block text-sm font-medium text-text-primary"
            >
              {t("register.password_label")}
            </label>
            <input
              id="reg-password"
              aria-describedby="registration-password-guidance"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="min-h-[44px] w-full rounded-sm border border-border-strong px-3 text-sm"
            />
          </div>

          <p id="registration-password-guidance" className="text-xs text-text-secondary">
            {t("register.password_guidance")}
          </p>
          {resultStatus === "checkEmail" && <p role="status">{t("register.check_email")}</p>}
          {resultStatus && resultStatus !== "checkEmail" && (
            <p role="alert">{t(`errors.${resultStatus}`)}</p>
          )}
          <button
            type="submit"
            disabled={pending}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-sm bg-brand-primary px-4 text-sm font-semibold text-white hover:bg-brand-primary-hover"
          >
            {t("register.submit")}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-text-secondary">
          {t("register.has_account")}{" "}
          <Link
            href={`/${locale}/login`}
            className="font-semibold text-brand-primary hover:underline"
          >
            {t("register.login_link")}
          </Link>
        </p>
      </div>
    </main>
  );
}
