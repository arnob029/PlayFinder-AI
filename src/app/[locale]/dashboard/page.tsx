import type { Metadata } from "next";
import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { DEFAULT_LOCALE, type AppLocale } from "@/lib/i18n/config";
import { routing } from "@/lib/i18n/routing";
import { NOINDEX_ROBOTS } from "@/lib/seo/metadata";
import { PlayerDashboardContent } from "@/components/dashboards/PlayerDashboardContent";
import { isFixtureMode } from "@/lib/supabase/config";
import { ConnectedDashboard } from "@/components/dashboards/ConnectedDashboard";
import { getAccountSession } from "@/lib/auth/account-session";
import { PersonalAccountSettings } from "@/components/dashboards/PersonalAccountSettings";
import { ConnectedPlayerPreferences } from "@/components/dashboards/ConnectedPlayerPreferences";
import { ConnectedInvitations } from "@/components/dashboards/ConnectedInvitations";
import { ConnectedCommunityNotifications } from "@/components/dashboards/ConnectedCommunityNotifications";
import { CommunityPagePending } from "@/components/ui/CommunityPagePending";
import { getAccountBookings } from "@/lib/data/services/account-bookings";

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
    title: tSeo("dashboard_title"),
    robots: NOINDEX_ROBOTS,
  };
}

export default async function PlayerDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  if (!hasLocale(routing.locales, rawLocale)) {
    notFound();
  }
  setRequestLocale(rawLocale);
  if (isFixtureMode()) return <PlayerDashboardContent />;
  const session = await getAccountSession();
  if (session.role !== "player") return <ConnectedDashboard locale={rawLocale} role="player" accessIssue={session.failure} />;
  return (
    <ConnectedDashboard locale={rawLocale} role="player" bookings={await getAccountBookings(session)}>
      <div id="settings">
        <PersonalAccountSettings name={session.displayName ?? ""} />
        <ConnectedPlayerPreferences locale={rawLocale} />
      </div>
      <ConnectedInvitations locale={rawLocale} />
      <Suspense fallback={<CommunityPagePending />}>
        <ConnectedCommunityNotifications locale={rawLocale} />
      </Suspense>
    </ConnectedDashboard>
  );
}
