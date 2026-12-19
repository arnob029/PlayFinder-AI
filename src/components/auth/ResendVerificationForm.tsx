"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { resendVerificationEmail, type ResendVerificationResult } from "@/lib/auth/actions";

const COOLDOWN_SECONDS = 60;

/** Asks for the verification email again. Without a known address it shows an email field. */
export function ResendVerificationForm({ email: knownEmail, next }: { email?: string; next?: string | null }) {
  const locale = useLocale();
  const t = useTranslations("auth.verify");
  const [typedEmail, setTypedEmail] = React.useState("");
  const [state, setState] = React.useState<"idle" | "loading" | ResendVerificationResult>("idle");
  const [wait, setWait] = React.useState(0);
  const timer = React.useRef<ReturnType<typeof setInterval>>(undefined);
  React.useEffect(() => () => clearInterval(timer.current), []);
  const email = knownEmail ?? typedEmail;

  function startCooldown() {
    clearInterval(timer.current);
    setWait(COOLDOWN_SECONDS);
    timer.current = setInterval(() => setWait((seconds) => {
      if (seconds <= 1) { clearInterval(timer.current); return 0; }
      return seconds - 1;
    }), 1000);
  }

  async function resend(event: React.FormEvent) {
    event.preventDefault();
    if (state === "loading" || wait > 0) return;
    setState("loading");
    const result = await resendVerificationEmail({ email, locale, next }).catch(() => "unavailable" as const);
    setState(result);
    if (result === "sent" || result === "rateLimited") startCooldown();
  }

  return (
    <form onSubmit={resend} className="space-y-3">
      {knownEmail === undefined && (
        <div>
          <label htmlFor="resend-email" className="mb-1.5 block text-sm font-medium text-text-primary">{t("email_label")}</label>
          <input id="resend-email" type="email" required autoComplete="email" value={typedEmail} onChange={(event) => setTypedEmail(event.target.value)}
            className="min-h-[44px] w-full rounded-sm border border-border-strong px-3 text-sm" />
        </div>
      )}
      <button type="submit" disabled={state === "loading" || wait > 0} aria-busy={state === "loading" || undefined}
        className="inline-flex min-h-[44px] w-full items-center justify-center rounded-sm border border-brand-primary px-4 text-sm font-semibold text-brand-primary hover:bg-brand-primary-subtle disabled:cursor-not-allowed disabled:opacity-60">
        {state === "loading" ? t("resending") : t("resend")}
      </button>
      {wait > 0 && <p className="text-sm text-text-secondary">{t("wait", { seconds: wait })}</p>}
      {state === "sent" && <p role="status" className="rounded-lg border border-status-success-border bg-status-success-bg p-3 text-sm text-status-success-text">{t("resent")}</p>}
      {(state === "rateLimited" || state === "invalid" || state === "unavailable" || state === "configuration") &&
        <p role="alert" className="rounded-lg border border-status-error-border bg-status-error-bg p-3 text-sm text-status-error-text">{t(state === "rateLimited" ? "rate_limited" : state)}</p>}
    </form>
  );
}
