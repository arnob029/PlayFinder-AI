"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";

import type { AppLocale } from "@/lib/i18n/config";
import { finishPasswordRecovery, requestPasswordRecovery, signIn } from "@/lib/auth/actions";
import { useMockAuth } from "@/lib/auth/MockAuthContext";

function isSafeInternalPath(path: string | null): path is string {
  return Boolean(
    path &&
      path.startsWith("/") &&
      !path.startsWith("//") &&
      !path.includes("\\"),
  );
}

export function LoginPageContent() {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("auth");
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session } = useMockAuth();

  const nextPath = searchParams.get("next");

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<"invalid" | "denied" | "unavailable" | null>(null);
  const [showForgotNote, setShowForgotNote] = React.useState(false);

  React.useEffect(() => {
    if (session.isAuthenticated) {
      if (isSafeInternalPath(nextPath)) {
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
      if (result.status !== "signedIn") {
        setError(result.status);
        return;
      }
      const dashboard = result.role === "super_admin" ? "/admin/dashboard"
        : result.role === "owner" ? "/owner/dashboard" : "/dashboard";
      router.replace(`/${locale}${isSafeInternalPath(nextPath) ? nextPath : dashboard}`);
      router.refresh();
    } catch {
      setError("unavailable");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="min-h-[calc(100vh-64px)] bg-bg-canvas px-4 py-12">
      <div className="mx-auto max-w-md rounded-md border border-border-subtle bg-bg-surface p-6 sm:p-8">
        <h1 className="text-h1 text-text-primary">{t("login.page_title")}</h1>
        <p className="mt-2 text-sm text-text-secondary">
          {t("login.subtitle")}
        </p>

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

          {!error && searchParams.get("confirmation") === "invalid" && (
            <p role="alert">{t("errors.confirmation")}</p>
          )}
          {error && <p role="alert">{t(`errors.${error}`)}</p>}
          <button
            type="submit"
            disabled={pending}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-sm bg-brand-primary px-4 text-sm font-semibold text-white hover:bg-brand-primary-hover"
          >
            {t("login.submit")}
          </button>
        </form>

        {showForgotNote && <PasswordRecovery email={email} />}

        <p className="mt-6 text-center text-sm text-text-secondary">
          {t("login.no_account")}{" "}
          <Link
            href={`/${locale}/register`}
            className="font-semibold text-brand-primary hover:underline"
          >
            {t("login.signup_link")}
          </Link>
        </p>
      </div>
    </main>
  );
}

function PasswordRecovery({ email }: { email: string }) {
  const t = useTranslations("auth.password");
  const [address, setAddress] = React.useState(email);
  const [requestStatus, request, requesting] = React.useActionState(requestPasswordRecovery, "idle");
  const [finishStatus, finish, finishing] = React.useActionState(finishPasswordRecovery, "idle");
  const inputClass = "mt-1 min-h-11 w-full rounded-sm border border-border-strong px-3";
  const buttonClass = "min-h-11 rounded-sm bg-brand-primary px-4 font-semibold text-white disabled:opacity-60";
  const feedback = (status: typeof requestStatus) =>
    status === "idle" ? null : <p role={status === "sent" || status === "saved" ? "status" : "alert"}>{t(`recovery.${status}`)}</p>;

  return (
    <section aria-labelledby="password-recovery-title" className="mt-6 space-y-4 border-t border-border-subtle pt-4 text-sm">
      <h2 id="password-recovery-title" className="font-semibold">{t("recovery.heading")}</h2>
      {finishStatus === "saved" ? feedback(finishStatus) : (
        <>
          <form action={request} className="space-y-3">
            <label className="block">{t("recovery.email")}
              <input name="email" autoComplete="email" type="email" required maxLength={254}
                className={inputClass} value={address} onChange={(event) => setAddress(event.target.value)} />
            </label>
            <button disabled={requesting || finishing} className={buttonClass}>{t("recovery.send")}</button>
            {feedback(requestStatus)}
          </form>
          {requestStatus === "sent" && (
            <form action={finish} className="space-y-3">
              <input type="hidden" name="email" value={address} />
              <label className="block">{t("recovery.code")}
                <input name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}"
                  maxLength={6} required className={inputClass} />
              </label>
              <label className="block">{t("recovery.password")}
                <input name="newPassword" type="password" autoComplete="new-password" required minLength={8} className={inputClass} />
              </label>
              <label className="block">{t("recovery.confirm")}
                <input name="confirmPassword" type="password" autoComplete="new-password" required minLength={8} className={inputClass} />
              </label>
              <button disabled={finishing || requesting} className={buttonClass}>{t("recovery.update")}</button>
              {feedback(finishStatus)}
            </form>
          )}
        </>
      )}
    </section>
  );
}
