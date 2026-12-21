"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { AuthStateFrame } from "./AuthStateFrame";
import { ResendVerificationForm } from "./ResendVerificationForm";
import { pendingVerificationSnapshot, readPendingVerification } from "@/lib/auth/pending-verification";
import { safeReturnPath } from "@/lib/auth/return-path";

const subscribe = () => () => {};

/** Shown only straight after a sign-up that succeeded. Opening it any other way returns to sign-up. */
export function VerifyEmailPendingContent() {
  const locale = useLocale();
  const router = useRouter();
  const t = useTranslations("auth.verify");
  const nextPath = safeReturnPath(useSearchParams().get("next"));
  // undefined while hydrating, null when nothing was remembered for this tab.
  const stored = React.useSyncExternalStore(subscribe, pendingVerificationSnapshot, () => undefined);
  const pending = stored ? readPendingVerification() : null;

  React.useEffect(() => {
    if (stored === null || (stored !== undefined && !pending)) router.replace(`/${locale}/register`);
  }, [stored, pending, locale, router]);

  if (!pending) return null;
  return (
    <AuthStateFrame icon="mail">
      <div className="mx-auto w-full max-w-md text-center">
        <h1 className="text-h1 text-text-primary">{t("heading")}</h1>
        <p className="mt-3 text-lg font-medium text-text-primary">{t("lead")}</p>
        <p className="mt-6 text-sm text-text-secondary">{t("sent_to")}</p>
        <p className="mt-1 break-all text-base font-semibold text-brand-primary" data-testid="verification-email">{pending.email}</p>
        <p className="mt-4 text-sm text-text-secondary">{t("instructions")}</p>
        {pending.role === "owner" && <p className="mt-3 rounded-lg bg-brand-primary-subtle p-3 text-sm text-brand-primary">{t("owner_note")}</p>}
        <div className="mt-6 text-left"><ResendVerificationForm email={pending.email} next={nextPath} /></div>
        <p className="mt-6 text-sm text-text-secondary">
          {t("already_verified")}{" "}
          <Link href={`/${locale}/login`} className="font-semibold text-brand-primary hover:underline">{t("login")}</Link>
          {" · "}{t("wrong_address")}{" "}
          <Link href={`/${locale}/register`} className="font-semibold text-brand-primary hover:underline">{t("sign_up_again")}</Link>
        </p>
      </div>
    </AuthStateFrame>
  );
}
