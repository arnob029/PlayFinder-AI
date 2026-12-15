import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { getDiscoveryFacilityCatalog } from "@/lib/data/services/discovery-catalog";
import { DiscoverPageContent } from "@/components/discover/DiscoverPageContent";
import { Breadcrumbs } from "@/components/navigation/Breadcrumbs";

import { DEFAULT_LOCALE, type AppLocale } from "@/lib/i18n/config";
import { routing } from "@/lib/i18n/routing";
import { buildLocaleAlternates } from "@/lib/seo/metadata";
import type { DiscoverFilters } from "@/lib/data/contracts";

type DiscoverPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    [key: string]: string | string[] | undefined;
  }>;
};

function getStringParam(
  value: string | string[] | undefined,
): string | undefined {
  return typeof value === "string" ? value.trim() || undefined : undefined;
}

function getNumberParam(
  value: string | string[] | undefined,
): number | undefined {
  const stringValue = getStringParam(value);
  if (!stringValue) return undefined;
  const numberValue = Number(stringValue);
  return Number.isFinite(numberValue) && numberValue >= 0
    ? numberValue
    : undefined;
}

export async function generateMetadata({
  params,
}: DiscoverPageProps): Promise<Metadata> {
  const { locale: rawLocale } = await params;

  const locale: AppLocale = hasLocale(routing.locales, rawLocale)
    ? rawLocale
    : DEFAULT_LOCALE;

  const tSeo = await getTranslations({ locale, namespace: "seo" });

  return {
    title: tSeo("discover_title"),
    description: tSeo("discover_description"),
    alternates: buildLocaleAlternates("/discover", locale),
  };
}

export default async function DiscoverPage({
  params,
  searchParams,
}: DiscoverPageProps) {
  const { locale: rawLocale } = await params;

  if (!hasLocale(routing.locales, rawLocale)) {
    notFound();
  }

  const locale: AppLocale = rawLocale;
  setRequestLocale(locale);

  const tDiscover = await getTranslations({ locale, namespace: "discover" });
  const query = await searchParams;

  const filters: DiscoverFilters = {
    search: getStringParam(query.search),
    division: getStringParam(query.division),
    district: getStringParam(query.district),
    area: getStringParam(query.area),
    sport: getStringParam(query.sport),
    facilityType: getStringParam(query.facilityType) as
      | DiscoverFilters["facilityType"],
    groundType: getStringParam(query.groundType) as
      | DiscoverFilters["groundType"],
    priceMin: getNumberParam(query.priceMin),
    priceMax: getNumberParam(query.priceMax),
    ratingMin: getNumberParam(query.ratingMin),
    amenities: Array.isArray(query.amenities)
      ? query.amenities
      : query.amenities
        ? [query.amenities]
        : undefined,
  };

  const { facilities, markers, useFixtureStore, mapPinsUnavailable, pendingFacilities, pendingPreviewsUnavailable } = await getDiscoveryFacilityCatalog();

  return (
    <main className="mx-auto min-h-[calc(100vh-56px)] max-w-7xl px-4 py-8 lg:min-h-[calc(100vh-64px)] lg:px-6">
      <Breadcrumbs items={[{ label: tDiscover("page_title") }]} />

      <header className="mb-8 mt-4">
        <h1 className="text-h1 text-text-primary">
          {tDiscover("page_title")}
        </h1>
        <p className="mt-2 text-sm text-text-secondary">
          {tDiscover("subtitle")}
        </p>
      </header>

      <DiscoverPageContent
        facilities={facilities}
        pendingFacilities={pendingFacilities}
        pendingPreviewsUnavailable={pendingPreviewsUnavailable}
        useFixtureStore={useFixtureStore}
        mapPinsUnavailable={mapPinsUnavailable}
        markers={markers}
        locale={locale}
        initialFilters={filters}
      />
    </main>
  );
}
