import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/lib/i18n/routing";
import { NOINDEX_ROBOTS } from "@/lib/seo/metadata";
import { getVerifiedRecoveryClient } from "@/lib/auth/recovery-session";
import { PasswordResetPage } from "@/components/auth/PasswordReset";

export const metadata: Metadata = { robots: NOINDEX_ROBOTS, referrer: "no-referrer" };
export default async function ResetPasswordPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const verified = await getVerifiedRecoveryClient().catch(() => null);
  return <PasswordResetPage verified={Boolean(verified)} />;
}
