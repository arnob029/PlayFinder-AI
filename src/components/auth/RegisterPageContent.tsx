"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";

import type { AppLocale } from "@/lib/i18n/config";
import { checkRegistrationUsername, registerAccount, type RegistrationUsernameCheck } from "@/lib/auth/actions";
import { rememberPendingVerification } from "@/lib/auth/pending-verification";
import { useMockAuth } from "@/lib/auth/MockAuthContext";
import { AuthFrame } from "./AuthFrame";
import { SITE_IMAGES } from "@/lib/assets/site-images";
import { PasswordStrength } from "./PasswordStrength";
import { announceAuthSuccess } from "./AuthNotice";
import { safeReturnPath } from "@/lib/auth/return-path";

/**
 * Registration supports ONLY Player and Turf Owner roles.
 */
export function RegisterPageContent() {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("auth");
  const router = useRouter();
  const nextPath = safeReturnPath(useSearchParams().get("next"));
  const { session } = useMockAuth();

  const [accountRole, setAccountRole] = React.useState<"player" | "owner">(
    "player",
  );
  const [displayName, setDisplayName] = React.useState("");
  const [usernameOrBusiness, setUsernameOrBusiness] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [usernameCheck, setUsernameCheck] = React.useState<RegistrationUsernameCheck | null>(null);
  const checkTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const latestCheck = React.useRef(0);
  React.useEffect(() => () => clearTimeout(checkTimer.current), []);
  const [pending, setPending] = React.useState(false);
  const [resultStatus, setResultStatus] = React.useState<Exclude<Awaited<ReturnType<typeof registerAccount>>["status"], "signedIn"> | null>(null);

  React.useEffect(() => {
    if (session.isAuthenticated) {
      router.replace(
        session.role === "owner"
          ? `/${locale}/owner/dashboard`
          : `/${locale}/dashboard`,
      );
    }
  }, [session.isAuthenticated, session.role, locale, router]);

  // Checks a Player username shortly after typing stops. Only the newest answer is shown.
  function onUsernameChange(value: string, role = accountRole) {
    setUsernameOrBusiness(value);
    clearTimeout(checkTimer.current);
    const request = ++latestCheck.current;
    const name = value.trim();
    if (role !== "player" || !name) return setUsernameCheck(null);
    if (!/^[A-Za-z0-9_]{3,32}$/.test(name)) return setUsernameCheck("invalid");
    setUsernameCheck(null);
    checkTimer.current = setTimeout(async () => {
      const verdict = await checkRegistrationUsername(name).catch(() => "unknown" as const);
      if (request === latestCheck.current) setUsernameCheck(verdict);
    }, 400);
  }

  function chooseRole(role: "player" | "owner") {
    setAccountRole(role);
    onUsernameChange(usernameOrBusiness, role);
  }

  const passwordsDiffer = confirmPassword !== "" && confirmPassword !== password;
  const usernameMessage = accountRole !== "player" || !usernameCheck || usernameCheck === "unknown" ? null : usernameCheck;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResultStatus(null);
    if (password !== confirmPassword) return setResultStatus("passwordMismatch");
    if (accountRole === "player" && usernameCheck === "taken") return setResultStatus("usernameUnavailable");
    setPending(true);
    try {
      const result = await registerAccount({
        role: accountRole, displayName, accountName: usernameOrBusiness, email, password, confirmPassword, locale, next: nextPath,
      });
      if (result.status === "signedIn") {
        const dashboard = result.role === "owner" ? "/owner/dashboard" : "/dashboard";
        announceAuthSuccess();
        router.replace(`/${locale}${nextPath ?? dashboard}`);
        router.refresh();
        return;
      }
      if (result.status === "checkEmail" || result.status === "checkEmailOwner") {
        rememberPendingVerification({ email: email.trim().toLowerCase(), role: accountRole });
        router.push(`/${locale}/verify-email${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ""}`);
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
    <AuthFrame image={SITE_IMAGES.registerPanel}>
      <div className="mx-auto w-full max-w-md">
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
            onClick={() => chooseRole("player")}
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
            onClick={() => chooseRole("owner")}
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
              onChange={(e) => onUsernameChange(e.target.value)}
              aria-describedby={usernameMessage ? "reg-username-status" : undefined}
              className="min-h-[44px] w-full rounded-sm border border-border-strong px-3 text-sm"
            />
            {usernameMessage && (
              <p id="reg-username-status" role={usernameMessage === "available" ? "status" : "alert"}
                className={`mt-1.5 text-sm ${usernameMessage === "available" ? "text-status-success-text" : "text-status-error-text"}`}>
                {t(`register.username_${usernameMessage}`)}
              </p>
            )}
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
            <PasswordStrength password={password} />
          </div>

          <div>
            <label
              htmlFor="reg-confirm-password"
              className="mb-1.5 block text-sm font-medium text-text-primary"
            >
              {t("register.confirm_password_label")}
            </label>
            <input
              id="reg-confirm-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              aria-invalid={passwordsDiffer || undefined}
              aria-describedby={passwordsDiffer ? "reg-confirm-password-error" : undefined}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="min-h-[44px] w-full rounded-sm border border-border-strong px-3 text-sm"
            />
            {passwordsDiffer && <p id="reg-confirm-password-error" role="alert" className="mt-1.5 text-sm text-status-error-text">{t("errors.passwordMismatch")}</p>}
          </div>

          {accountRole === "owner" && <p className="rounded-lg bg-brand-primary-subtle p-4 text-sm text-brand-primary">{t("register.owner_approval")}</p>}
          {resultStatus && !["checkEmail", "checkEmailOwner", "pendingApproval"].includes(resultStatus) && (
            <p role="alert">{t(`errors.${resultStatus}`)}</p>
          )}
          <button
            type="submit"
            disabled={pending || passwordsDiffer}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-sm bg-brand-primary px-4 text-sm font-semibold text-white hover:bg-brand-primary-hover"
          >
            {t("register.submit")}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-text-secondary">
          {t("register.has_account")}{" "}
          <Link
            href={`/${locale}/login${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ""}`}
            className="font-semibold text-brand-primary hover:underline"
          >
            {t("register.login_link")}
          </Link>
        </p>
      </div>
    </AuthFrame>
  );
}
