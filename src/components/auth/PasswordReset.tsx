"use client";

import { useActionState, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { requestPasswordRecovery, finishPasswordRecovery } from "@/lib/auth/recovery-actions";
import { AuthStateFrame } from "./AuthStateFrame";
import { PasswordStrength } from "./PasswordStrength";

export function ResetRequestForm({ email = "" }: { email?: string }) {
  const t = useTranslations("auth.password.recovery");
  const locale = useLocale();
  const [state, request, pending] = useActionState(requestPasswordRecovery, { status: "idle" as const, retryAt: 0 });
  const [remaining, setRemaining] = useState(0);
  useEffect(() => {
    const update = () => setRemaining(Math.max(0, Math.ceil((state.retryAt - Date.now()) / 1000)));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [state.retryAt]);
  return <form action={request} className="mt-4 space-y-4">
    <input type="hidden" name="locale" value={locale} />
    <label className="block text-sm font-medium">{t("email")}<input name="email" type="email" autoComplete="email" required maxLength={254} defaultValue={email} className="mt-2 min-h-12 w-full rounded-lg border border-border-strong px-3" /></label>
    <button disabled={pending || remaining > 0} className="min-h-12 rounded-lg bg-brand-primary px-5 font-semibold text-white disabled:opacity-60">{remaining > 0 ? t("resend_wait", { seconds: remaining }) : t("send")}</button>
    {state.status !== "idle" && <p role={state.status === "sent" || state.status === "cooldown" ? "status" : "alert"} className="text-sm leading-relaxed">{t(state.status)}</p>}
  </form>;
}

export function PasswordResetPage({ verified }: { verified: boolean }) {
  const t = useTranslations("auth.password.recovery");
  const locale = useLocale();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [status, submit, pending] = useActionState(finishPasswordRecovery, "idle");
  useEffect(() => {
    if (status !== "saved") return;
    const timer = setTimeout(() => router.replace(`/${locale}/login`), 1800);
    return () => clearTimeout(timer);
  }, [status, locale, router]);
  const expired = !verified || status === "expired";
  return <AuthStateFrame icon="lock"><div className="mx-auto w-full max-w-md">
    <h1 className="text-h1">{t("heading")}</h1>
    {expired ? <><p role="alert" className="mt-4 text-sm">{t("expired")}</p><ResetRequestForm /></> : status === "saved" ? <p role="status" className="mt-5 rounded-lg bg-status-success-bg p-4 text-status-success-text">{t("saved")}</p> : <form action={submit} className="mt-6 space-y-5">
      <label className="block text-sm font-medium">{t("password")}<input name="newPassword" type="password" autoComplete="new-password" required minLength={8} maxLength={1024} value={password} onChange={(event) => setPassword(event.target.value)} aria-describedby="registration-password-guidance" className="mt-2 w-full border border-border-strong px-3" /></label>
      <PasswordStrength password={password} />
      <label className="block text-sm font-medium">{t("confirm")}<input name="confirmPassword" type="password" autoComplete="new-password" required minLength={8} maxLength={1024} value={confirm} onChange={(event) => setConfirm(event.target.value)} aria-describedby={confirm && confirm !== password ? "password-mismatch" : undefined} aria-invalid={confirm && confirm !== password ? true : undefined} className="mt-2 w-full border border-border-strong px-3" /></label>
      {confirm && confirm !== password && <p id="password-mismatch" role="status" className="text-sm text-status-error-text">{t("mismatch")}</p>}
      <button disabled={pending || !password || password !== confirm} className="w-full bg-brand-primary px-4 font-semibold text-white disabled:opacity-60">{t("update")}</button>
      {status !== "idle" && <p role="alert" className="text-sm">{t(status)}</p>}
    </form>}
    <Link className="mt-6 inline-flex min-h-11 items-center font-semibold text-brand-primary hover:underline" href={`/${locale}/login`}>{t("back_login")}</Link>
  </div></AuthStateFrame>;
}
