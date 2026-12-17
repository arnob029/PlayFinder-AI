"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";

import type { AppLocale } from "@/lib/i18n/config";
import { signIn } from "@/lib/auth/actions";
import { useMockAuth } from "@/lib/auth/MockAuthContext";
import { ResetRequestForm } from "./PasswordReset";
import { AuthFrame } from "./AuthFrame";
import { announceAuthSuccess } from "./AuthNotice";
import { safeReturnPath } from "@/lib/auth/return-path";

export function LoginPageContent({ emailVerified = false }: { emailVerified?: boolean }) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("auth");
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session } = useMockAuth();

  const nextPath = safeReturnPath(searchParams.get("next"));

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<"invalid" | "denied" | "unavailable" | null>(null);
  const [showForgotNote, setShowForgotNote] = React.useState(false);

  React.useEffect(() => {
    if (session.isAuthenticated) {
      if (nextPath) {
        router.replace(`/${locale}${nextPath}`);
      } else if (session.role === "owner") {
        router.replace(`/${locale}/owner/dashboard`);
      } else if (session.role === "super_admin") {
        router.replace(`/${locale}/admin/dashboard`);
      } else {
        router.replace(`/${locale}/dashboard`);
      }
    }
  }, [session.isAuthenticated, session.role, locale, nextPath, router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const result = await signIn(email, password);
      if (result.status === "pendingApproval") { router.replace(`/${locale}/owner/onboarding`); router.refresh(); return; }
      if (result.status !== "signedIn") {
        setError(result.status);
        return;
      }
      const dashboard = result.role === "super_admin" ? "/admin/dashboard"
        : result.role === "owner" ? "/owner/dashboard" : "/dashboard";
      announceAuthSuccess();
      router.replace(`/${locale}${nextPath ?? dashboard}`);
      router.refresh();
    } catch {
      setError("unavailable");
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthFrame>
      <div className="mx-auto w-full max-w-md">
        <h1 className="text-h1 text-text-primary">{t("login.page_title")}</h1>
        <p className="mt-2 text-sm text-text-secondary">
          {t("login.subtitle")}
        </p>
        {emailVerified && <p role="status" className="mt-4 rounded-lg border border-status-success-border bg-status-success-bg p-4 text-status-success-text">{t("login.verified")}</p>}
        {!emailVerified && searchParams.get("confirmation") === "invalid" && (
          <p role="alert" className="mt-4 rounded-lg border border-status-warning-border bg-status-warning-bg p-4 text-sm text-status-warning-text">{t("errors.confirmation")}</p>
        )}
        {!emailVerified && searchParams.get("confirmation") === "other_browser" && (
          <p role="status" className="mt-4 rounded-lg border border-status-warning-border bg-status-warning-bg p-4 text-sm text-status-warning-text">{t("login.other_browser")}</p>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="mb-1.5 block text-sm font-medium text-text-primary"
            >
              {t("login.email_label")}
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="min-h-[44px] w-full rounded-sm border border-border-strong px-3 text-sm outline-none focus:border-brand-primary"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1.5 block text-sm font-medium text-text-primary"
            >
              {t("login.password_label")}
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="min-h-[44px] w-full rounded-sm border border-border-strong px-3 text-sm outline-none focus:border-brand-primary"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowForgotNote(true)}
              className="text-xs font-medium text-brand-primary hover:underline"
            >
              {t("password.forgot")}
            </button>
          </div>

          {error && <p role="alert">{t(`errors.${error}`)}</p>}
          <button
            type="submit"
            disabled={pending}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-sm bg-brand-primary px-4 text-sm font-semibold text-white hover:bg-brand-primary-hover"
          >
            {t("login.submit")}
          </button>
        </form>

        {showForgotNote && <section aria-labelledby="password-recovery-title" className="mt-6 border-t border-border-subtle pt-5"><h2 id="password-recovery-title" className="text-h3">{t("password.recovery.heading")}</h2><ResetRequestForm email={email} /></section>}

        <p className="mt-6 text-center text-sm text-text-secondary">
          {t("login.no_account")}{" "}
          <Link
            href={`/${locale}/register${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ""}`}
            className="font-semibold text-brand-primary hover:underline"
          >
            {t("login.signup_link")}
          </Link>
        </p>
      </div>
    </AuthFrame>
  );
}
