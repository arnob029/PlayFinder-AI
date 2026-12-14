import { Suspense } from "react";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { isFixtureMode } from "@/lib/supabase/config";
import { notFound } from "next/navigation";

import { DEFAULT_LOCALE, type AppLocale } from "@/lib/i18n/config";
import { routing } from "@/lib/i18n/routing";
import { buildLocaleAlternates } from "@/lib/seo/metadata";
import { PlayerDiscoveryPageContent } from "@/components/player/PlayerDiscoveryPageContent";
import { ConnectedPlayerDirectory } from "@/components/player/ConnectedPlayers";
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
    title: tSeo("players_title"),
    description: tSeo("players_description"),
    alternates: buildLocaleAlternates("/players", locale),
  };
}

export default async function PlayersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale: rawLocale } = await params;
  if (!hasLocale(routing.locales, rawLocale)) {
    notFound();
  }
  setRequestLocale(rawLocale);
  if (!isFixtureMode()) {
    return (
      <Suspense fallback={<CommunityPagePending />}>
        <ConnectedPlayerDirectory locale={rawLocale} searchParams={searchParams} />
      </Suspense>
    );
  }
  return (
    <Suspense fallback={null}>
      <PlayerDiscoveryPageContent />
    </Suspense>
  );
}
