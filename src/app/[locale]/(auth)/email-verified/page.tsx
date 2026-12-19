import type { Metadata } from "next";
import { cookies } from "next/headers";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { DEFAULT_LOCALE, type AppLocale } from "@/lib/i18n/config";
import { routing } from "@/lib/i18n/routing";
import { NOINDEX_ROBOTS } from "@/lib/seo/metadata";
import { EmailVerifiedContent, type VerificationOutcome } from "@/components/auth/EmailVerifiedContent";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = hasLocale(routing.locales, rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const t = await getTranslations({ locale, namespace: "auth.verified" });
  return { title: t("success_title"), robots: NOINDEX_ROBOTS };
}

export default async function EmailVerifiedPage({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ status?: string; next?: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const { status, next } = await searchParams;
  // Success is only shown when this browser was just sent here by the confirmation route, which
  // sets the cookie after the provider confirmed the address. A typed-in URL cannot claim success.
  const confirmed = (await cookies()).get("playfinder-email-verified")?.value === "yes";
  const outcome: VerificationOutcome = status === "success" && confirmed ? "success"
    : status === "expired" || status === "other_browser" ? status : "invalid";
  return <EmailVerifiedContent outcome={outcome} next={next} />;
}
