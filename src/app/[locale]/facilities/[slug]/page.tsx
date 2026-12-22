import { getPlayerFacilityListings } from "@/lib/data/services/pending-facility-previews";
import { PendingFacilityPreview } from "@/components/facility/PendingFacilityPreview";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";

import { FacilityDetailsPageContent } from "@/components/facility/FacilityDetailsPageContent";

import {
  DEFAULT_LOCALE,
  type AppLocale,
} from "@/lib/i18n/config";
import { routing } from "@/lib/i18n/routing";
import { buildLocaleAlternates, NOINDEX_ROBOTS } from "@/lib/seo/metadata";
import { getPublicFacilityBySlug } from "@/lib/data/services/public-facilities";
import { isFixtureMode } from "@/lib/supabase/config";
import { getPaymentOptions } from "@/lib/payments/config";

interface FacilityDetailsPageProps {
  params: Promise<{
    locale: string;
    slug: string;
  }>;
}

export async function generateMetadata({
  params,
}: FacilityDetailsPageProps): Promise<Metadata> {
  const { locale: requestedLocale, slug } = await params;

  const locale: AppLocale = hasLocale(
    routing.locales,
    requestedLocale,
  )
    ? requestedLocale
    : DEFAULT_LOCALE;

  const facility = await getPublicFacilityBySlug(slug);

  if (
    !facility ||
    (facility.verificationStatus !== "active" &&
      facility.verificationStatus !== "under_construction")
  ) {
    return {
      title: "Facility Not Found | PlayFinder AI",
      robots: NOINDEX_ROBOTS,
    };
  }

  return {
    title: `${facility.name} | PlayFinder AI`,
    description: facility.description,
    alternates: buildLocaleAlternates(
      `/facilities/${encodeURIComponent(slug)}`,
      locale,
    ),
  };
}

export default async function FacilityDetailsPage({
  params,
}: FacilityDetailsPageProps) {
  const { locale, slug } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  const facility = await getPublicFacilityBySlug(slug);

  if (
    !facility ||
    (facility.verificationStatus !== "active" &&
      facility.verificationStatus !== "under_construction")
  ) {
    const pending = await getPlayerFacilityListings(slug);
    if (pending?.length === 1) return <PendingFacilityPreview facility={pending[0]} locale={locale} />;
    notFound();
  }

  return (
    <FacilityDetailsPageContent facility={facility} useFixtureStore={isFixtureMode()} paymentOptions={getPaymentOptions()} />
  );
}
