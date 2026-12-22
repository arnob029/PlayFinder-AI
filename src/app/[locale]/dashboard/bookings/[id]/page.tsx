import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { BookingPaymentPage } from "@/components/payments/BookingPaymentPage";
import { getAccountSession } from "@/lib/auth/account-session";
import { getMyBookingPayment } from "@/lib/payments/actions";
import { isUuid } from "@/lib/payments/types";
import { routing } from "@/lib/i18n/routing";
import { NOINDEX_ROBOTS } from "@/lib/seo/metadata";
import { isFixtureMode } from "@/lib/supabase/config";

export const metadata: Metadata = { robots: NOINDEX_ROBOTS };

export default async function BookingDetailPage({ params, searchParams }: {
  params: Promise<{ locale: string; id: string }>; searchParams: Promise<{ payment?: string }>;
}) {
  const { locale, id } = await params;
  if (!hasLocale(routing.locales, locale) || !isUuid(id) || isFixtureMode()) notFound();
  setRequestLocale(locale);
  const session = await getAccountSession();
  if (!session.isAuthenticated) redirect(`/${locale}/login?next=${encodeURIComponent(`/dashboard/bookings/${id}`)}`);
  if (session.role !== "player") redirect(`/${locale}/${session.role === "owner" ? "owner" : "admin"}/dashboard`);
  const view = await getMyBookingPayment(id);
  if (!view) notFound();
  const { payment } = await searchParams;
  return <BookingPaymentPage locale={locale} view={view} gatewayResult={payment} />;
}
