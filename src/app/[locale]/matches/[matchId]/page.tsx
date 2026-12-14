import type { Metadata } from "next";
import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { isFixtureMode } from "@/lib/supabase/config";
import { notFound } from "next/navigation";

import { DEFAULT_LOCALE, type AppLocale } from "@/lib/i18n/config";
import { routing } from "@/lib/i18n/routing";
import { buildLocaleAlternates, NOINDEX_ROBOTS } from "@/lib/seo/metadata";
import { getMockSessionByRole } from "@/lib/auth/mock-session";
import { mockMatchService } from "@/lib/data/services";
import { MatchDetailPageContent } from "@/components/matches/MatchDetailPageContent";
import { ConnectedMatchDetails } from "@/components/matches/ConnectedMatches";
import { CommunityPagePending } from "@/components/ui/CommunityPagePending";

interface MatchDetailPageProps {
  params: Promise<{ locale: string; matchId: string }>;
}

export async function generateMetadata({
  params,
}: MatchDetailPageProps): Promise<Metadata> {
  const { locale: rawLocale, matchId } = await params;
  const locale: AppLocale = hasLocale(routing.locales, rawLocale)
    ? rawLocale
    : DEFAULT_LOCALE;
  const tSeo = await getTranslations({ locale, namespace: "seo" });

  if (!isFixtureMode()) return { robots: { index: false, follow: false } };
  const match = await mockMatchService.getMatchDetail(
    matchId,
    getMockSessionByRole("guest"),
  );

  if (!match) {
    return {
      title: "Match — PlayFinder",
      robots: NOINDEX_ROBOTS,
    };
  }

  const isPublicOpen =
    match.status === "Open" ||
    match.status === "Recruiting" ||
    ((match.status === "Full" || match.status === "Ready") &&
      new Date(match.startsAt).getTime() > Date.now());

  if (!isPublicOpen) {
    return {
      title: tSeo("match_detail_title", {
        sport: match.sport,
        date: match.startsAt.slice(0, 10),
      }),
      robots: NOINDEX_ROBOTS,
    };
  }

  const remaining = Math.max(0, match.requiredPlayers - match.confirmedPlayers);

  return {
    title: tSeo("match_detail_title", {
      sport: match.sport,
      date: match.startsAt.slice(0, 10),
    }),
    description: tSeo("match_detail_description", {
      sport: match.sport,
      date: match.startsAt.slice(0, 10),
      area: match.generalLocation,
      count: remaining,
    }),
    alternates: buildLocaleAlternates(
      `/matches/${encodeURIComponent(matchId)}`,
      locale,
    ),
  };
}

export default async function MatchDetailPage({ params }: MatchDetailPageProps) {
  const { locale: rawLocale, matchId } = await params;
  if (!hasLocale(routing.locales, rawLocale)) {
    notFound();
  }
  setRequestLocale(rawLocale);
  if (!isFixtureMode()) {
    return (
      <Suspense fallback={<CommunityPagePending />}>
        <ConnectedMatchDetails locale={rawLocale} matchId={matchId} />
      </Suspense>
    );
  }

  const initialPublicMatch = await mockMatchService.getMatchDetail(
    matchId,
    getMockSessionByRole("guest"),
  );

  return (
    <MatchDetailPageContent
      matchId={matchId}
      initialPublicMatch={initialPublicMatch}
    />
  );
}
