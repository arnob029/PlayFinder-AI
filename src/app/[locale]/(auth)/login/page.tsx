import { Suspense } from "react";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { DEFAULT_LOCALE, type AppLocale } from "@/lib/i18n/config";
import { routing } from "@/lib/i18n/routing";
import { NOINDEX_ROBOTS } from "@/lib/seo/metadata";
import { LoginPageContent } from "@/components/auth/LoginPageContent";
import { cookies } from "next/headers";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = hasLocale(routing.locales, rawLocale)
    ? rawLocale
    : DEFAULT_LOCALE;
  const tSeo = await getTranslations({ locale, namespace: "seo" });

  return {
    title: tSeo("login_title"),
    robots: NOINDEX_ROBOTS,
  };
}

export default async function LoginPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  if (!hasLocale(routing.locales, rawLocale)) {
    notFound();
  }
  setRequestLocale(rawLocale);
  const emailVerified = (await cookies()).get("playfinder-email-verified")?.value === "yes";
  return (
    <Suspense fallback={null}>
      <LoginPageContent emailVerified={emailVerified} />
    </Suspense>
  );
}
