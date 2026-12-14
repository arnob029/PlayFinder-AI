import { Suspense } from "react";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { isFixtureMode } from "@/lib/supabase/config";
import { notFound } from "next/navigation";

import { DEFAULT_LOCALE, type AppLocale } from "@/lib/i18n/config";
import { routing } from "@/lib/i18n/routing";
import { NOINDEX_ROBOTS } from "@/lib/seo/metadata";
import { CreateMatchPageContent } from "@/components/matches/CreateMatchPageContent";
import { ConnectedMatchCreation } from "@/components/matches/ConnectedMatches";
import { CommunityPagePending } from "@/components/ui/CommunityPagePending";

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
    title: tSeo("create_match_title"),
    robots: NOINDEX_ROBOTS,
  };
}

export default async function CreateMatchPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  if (!hasLocale(routing.locales, rawLocale)) {
    notFound();
  }
  setRequestLocale(rawLocale);
  if (!isFixtureMode()) {
    return (
      <Suspense fallback={<CommunityPagePending />}>
        <ConnectedMatchCreation locale={rawLocale} />
      </Suspense>
    );
  }
  return (
    <Suspense fallback={null}>
      <CreateMatchPageContent />
    </Suspense>
  );
}
