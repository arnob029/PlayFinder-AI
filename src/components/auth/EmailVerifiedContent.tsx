"use client";

import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { AuthStateFrame } from "./AuthStateFrame";
import { ResendVerificationForm } from "./ResendVerificationForm";
import { safeReturnPath } from "@/lib/auth/return-path";

export type VerificationOutcome = "success" | "expired" | "invalid" | "other_browser";

const subscribe = () => () => {};
const readHash = () => window.location.hash;

/**
 * The provider reports an expired or already-used link in the URL fragment, which only the browser
 * can see. A generic "invalid" page is refined to "expired" when it carries that report.
 */
export function EmailVerifiedContent({ outcome, next }: { outcome: VerificationOutcome; next?: string | null }) {
  const locale = useLocale();
  const t = useTranslations("auth");
  const hash = React.useSyncExternalStore(subscribe, readHash, () => "");
  const shown: VerificationOutcome = outcome === "invalid" && /error_code=otp_expired/.test(hash) ? "expired" : outcome;
  const loginHref = `/${locale}/login${safeReturnPath(next ?? null) ? `?next=${encodeURIComponent(safeReturnPath(next ?? null)!)}` : ""}`;
  const ok = shown === "success";

  return (
    <AuthStateFrame icon={ok ? "check" : "alert"}>
      <div className="mx-auto w-full max-w-md text-center">
        <h1 className="text-h1 text-text-primary">{t(`verified.${shown}_title`)}</h1>
        <p role={ok ? "status" : "alert"} className="mt-3 text-base text-text-secondary">{t(`verified.${shown}_body`)}</p>
        <Link href={loginHref}
          className="mt-8 inline-flex min-h-[48px] w-full items-center justify-center rounded-sm bg-brand-primary px-6 text-base font-semibold text-white hover:bg-brand-primary-hover">
          {t("verified.go_to_login")}
        </Link>
        {!ok && shown !== "other_browser" && (
          <section className="mt-8 border-t border-border-subtle pt-6 text-left" aria-labelledby="verified-resend">
            <h2 id="verified-resend" className="mb-3 text-h3">{t("verified.resend_heading")}</h2>
            <ResendVerificationForm next={next} />
          </section>
        )}
      </div>
    </AuthStateFrame>
  );
}
