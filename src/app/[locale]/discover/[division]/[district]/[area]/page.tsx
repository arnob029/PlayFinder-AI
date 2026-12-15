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
import {
  findDistrictBySlugOrName,
  findDivisionBySlugOrName,
} from "@/lib/data/bangladesh-locations";

type LocationDiscoverProps = {
  params: Promise<{
    locale: string;
    division: string;
    district: string;
    area: string;
  }>;
};

function formatLocationLabel(slug: string) {
  return slug.replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export async function generateMetadata({
  params,
}: LocationDiscoverProps): Promise<Metadata> {
  const { locale: rawLocale, division, district, area } = await params;
  const locale: AppLocale = hasLocale(routing.locales, rawLocale)
    ? rawLocale
    : DEFAULT_LOCALE;

  const tSeo = await getTranslations({ locale, namespace: "seo" });
  const divLabel = findDivisionBySlugOrName(division)?.[locale] ?? formatLocationLabel(division);
  const distLabel = findDistrictBySlugOrName(district, division)?.[locale] ?? formatLocationLabel(district);
  const areaLabel = formatLocationLabel(area);

  return {
    title: tSeo("location_discovery_title", {
      area: areaLabel,
      district: distLabel,
    }),
    description: tSeo("location_discovery_description", {
      area: areaLabel,
      district: distLabel,
      division: divLabel,
    }),
    alternates: buildLocaleAlternates(
      `/discover/${[division, district, area].map((part) => encodeURIComponent(part.toLowerCase())).join("/")}`,
      locale,
    ),
  };
}

export default async function LocationScopedDiscoverPage({
  params,
}: LocationDiscoverProps) {
  const { locale: rawLocale, division, district, area } = await params;

  if (!hasLocale(routing.locales, rawLocale)) {
    notFound();
  }

  const locale: AppLocale = rawLocale;
  setRequestLocale(locale);

  const tDiscover = await getTranslations({ locale, namespace: "discover" });

  const divEntry = findDivisionBySlugOrName(division);
  const distEntry = findDistrictBySlugOrName(district, division);
  const divValue = divEntry?.en ?? formatLocationLabel(division);
  const distValue = distEntry?.en ?? formatLocationLabel(district);
  const areaValue = formatLocationLabel(area);

  const { facilities, markers, useFixtureStore, mapPinsUnavailable, pendingFacilities, pendingPreviewsUnavailable } = await getDiscoveryFacilityCatalog();

  return (
    <main className="mx-auto min-h-[calc(100vh-56px)] max-w-7xl px-4 py-8 lg:min-h-[calc(100vh-64px)] lg:px-6">
      <Breadcrumbs
        items={[
          { label: tDiscover("page_title"), href: "/discover" },
          { label: divEntry?.[locale] ?? divValue },
          { label: distEntry?.[locale] ?? distValue },
          { label: areaValue },
        ]}
      />

      <header className="mb-8 mt-4">
        <h1 className="text-h1 text-text-primary">
          {areaValue}, {distEntry?.[locale] ?? distValue}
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
        initialFilters={{
          division: divValue,
          district: distValue,
          area: areaValue,
        }}
      />
    </main>
  );
}
