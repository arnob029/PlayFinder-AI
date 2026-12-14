import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { DEFAULT_LOCALE, type AppLocale } from "@/lib/i18n/config";
import { routing } from "@/lib/i18n/routing";
import { NOINDEX_ROBOTS } from "@/lib/seo/metadata";
import { AdminDashboardContent } from "@/components/dashboards/AdminDashboardContent";
import { isFixtureMode } from "@/lib/supabase/config";
import { ConnectedDashboard } from "@/components/dashboards/ConnectedDashboard";
import { getAccountSession } from "@/lib/auth/account-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { FacilityReviewPanel, type FacilityReviewRow } from "@/components/dashboards/FacilityReviewPanel";
import { FacilityPinReviewPanel, type FacilityPinReview } from "@/components/dashboards/FacilityPinReviewPanel";
import { ContactRequestsPanel } from "@/components/dashboards/ContactRequestsPanel";
import { getAccountBookings } from "@/lib/data/services/account-bookings";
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
    title: tSeo("admin_dashboard_title"),
    robots: NOINDEX_ROBOTS,
  };
}

export default async function AdminDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  if (!hasLocale(routing.locales, rawLocale)) {
    notFound();
  }
  setRequestLocale(rawLocale);
  if (isFixtureMode()) return <AdminDashboardContent />;
  const session = await getAccountSession();
  if (session.role !== "super_admin") return <ConnectedDashboard locale={rawLocale} role="super_admin" accessIssue={session.failure} />;

  const client = await createSupabaseServerClient();
  const [result, bookings, pendingFacilities, events, pinReviews] = await Promise.all([client?.from("contact_requests")
    .select("id, sender_name, sender_email, message, created_at")
    .order("created_at", { ascending: false })
    .limit(100), getAccountBookings(session), client?.from("facilities")
    .select("id, name, area, district, display_address, description")
    .eq("verification_status", "pending_verification")
    .order("name")
    .order("id")
    .limit(100)
    .overrideTypes<FacilityReviewRow[], { merge: false }>(),
    client?.rpc("list_manageable_community_events").overrideTypes<ManagedEvent[], { merge: false }>(),
    client?.rpc("list_facility_pin_reviews").overrideTypes<FacilityPinReview[], { merge: false }>()]);
  return (
    <ConnectedDashboard locale={rawLocale} role="super_admin" bookings={bookings}>
      <FacilityReviewPanel facilities={pendingFacilities?.error ? null : pendingFacilities?.data ?? null} />
      <FacilityPinReviewPanel pins={Array.isArray(pinReviews?.data) ? pinReviews.data : null} />
      <EventManagementPanel locale={rawLocale} events={Array.isArray(events?.data) ? events.data : null} />
      <ContactRequestsPanel inquiries={result?.data ?? null} locale={rawLocale} />
    </ConnectedDashboard>
  );
}
