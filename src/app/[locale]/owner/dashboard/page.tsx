import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { DEFAULT_LOCALE, type AppLocale } from "@/lib/i18n/config";
import { routing } from "@/lib/i18n/routing";
import { NOINDEX_ROBOTS } from "@/lib/seo/metadata";
import { OwnerDashboardContent } from "@/components/dashboards/OwnerDashboardContent";
import { PublishedSlotsPanel, type OwnedFacility } from "@/components/dashboards/PublishedSlotsPanel";
import { isFixtureMode } from "@/lib/supabase/config";
import { ConnectedDashboard } from "@/components/dashboards/ConnectedDashboard";
import { getAccountSession } from "@/lib/auth/account-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PersonalAccountSettings } from "@/components/dashboards/PersonalAccountSettings";
import { getAccountBookings } from "@/lib/data/services/account-bookings";
import { getOwnerFacilityData } from "@/lib/data/services/owner-facilities";
import { OwnerFacilitiesPanel } from "@/components/dashboards/OwnerFacilitiesPanel";
import { EventManagementPanel, type ManagedEvent } from "@/components/events/EventManagementPanel";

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
    title: tSeo("owner_dashboard_title"),
    robots: NOINDEX_ROBOTS,
  };
}

export default async function OwnerDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  if (!hasLocale(routing.locales, rawLocale)) {
    notFound();
  }
  setRequestLocale(rawLocale);
  if (isFixtureMode()) return <OwnerDashboardContent />;
  const session = await getAccountSession();
  if (session.role !== "owner") return <ConnectedDashboard locale={rawLocale} role="owner" accessIssue={session.failure} />;
  const client = await createSupabaseServerClient();
  const [result, bookings, facilityData, events] = await Promise.all([
    client?.rpc("list_own_published_slot_facilities"),
    getAccountBookings(session),
    client ? getOwnerFacilityData(client).catch(() => null) : null,
    client?.rpc("list_manageable_community_events").overrideTypes<ManagedEvent[], { merge: false }>(),
  ]);
  return (
    <ConnectedDashboard locale={rawLocale} role="owner" bookings={bookings}>
      <OwnerFacilitiesPanel data={facilityData} />
      <div id="availability"><PublishedSlotsPanel facilities={Array.isArray(result?.data) ? result.data as OwnedFacility[] : null} /></div>
      <EventManagementPanel locale={rawLocale} events={Array.isArray(events?.data) ? events.data : null} facilities={facilityData?.facilities
        .filter((facility) => facility.verification_status === "active")
        .map((facility) => ({ value: facility.id, label: facility.name })) ?? []} />
      <div id="settings"><PersonalAccountSettings name={session.displayName ?? ""} /></div>
    </ConnectedDashboard>
  );
}
