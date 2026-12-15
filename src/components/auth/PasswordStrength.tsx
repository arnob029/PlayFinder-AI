"use client";

import { useTranslations } from "next-intl";

export function passwordStrength(password: string) {
  if (!password) return 0;
  if (password.length < 8) return 1;
  const variety = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((rule) => rule.test(password)).length;
  return password.length >= 16 || (password.length >= 12 && variety >= 3) ? 4
    : password.length >= 12 || variety >= 3 ? 3 : 2;
}

export function PasswordStrength({ password }: { password: string }) {
  const t = useTranslations("auth.strength");
  const score = passwordStrength(password);
  return <div id="registration-password-guidance" className="mt-3 space-y-2 text-sm">
    <div role="meter" aria-label={t("label")} aria-valuemin={0} aria-valuemax={4} aria-valuenow={score}
      aria-valuetext={t(`level${score}`)} className="flex gap-1.5">
      {[1, 2, 3, 4].map((value) => <span key={value} className={`h-1.5 flex-1 rounded-full ${score >= value ? score < 2 ? "bg-status-error-text" : "bg-brand-primary" : "bg-border-subtle"}`} />)}
    </div>
    <p aria-live="polite" className="font-semibold text-text-primary">{t(`level${score}`)}</p>
    <p className="text-text-secondary">{password.length < 8 ? t("minimum") : score < 4 ? t("suggestion") : t("strong_tip")}</p>
  </div>;
}
