import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { DEFAULT_LOCALE, type AppLocale } from "@/lib/i18n/config";
import { routing } from "@/lib/i18n/routing";
import { buildLocaleAlternates } from "@/lib/seo/metadata";

import { LocaleHomeContent } from "@/components/i18n/LocaleHomeContent";
import { getPublicFacilityCatalog } from "@/lib/data/services/public-facilities";
import { isFixtureMode } from "@/lib/supabase/config";
import { mockFacilityService } from "@/lib/data/services";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;

  const locale: AppLocale = hasLocale(routing.locales, rawLocale)
    ? rawLocale
    : DEFAULT_LOCALE;

  const tSeo = await getTranslations({
    locale,
    namespace: "seo",
  });

  return {
    title: tSeo("home_title"),
    description: tSeo("home_description"),
    alternates: buildLocaleAlternates("/", locale),
  };
}

export default async function LocaleHomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;

  const locale: AppLocale = hasLocale(routing.locales, rawLocale)
    ? rawLocale
    : DEFAULT_LOCALE;

  setRequestLocale(locale);

  const fixtureMode = isFixtureMode();
  const featuredFacilities = !fixtureMode
    ? (await getPublicFacilityCatalog(5)).facilities
    : (await mockFacilityService.getHomepageData()).featuredFacilities;

  return (
    <main className="min-h-[calc(100vh-56px)] lg:min-h-[calc(100vh-64px)]">
      <LocaleHomeContent
        featuredFacilities={featuredFacilities}
        mockContact={fixtureMode}
      />
    </main>
  );
}
