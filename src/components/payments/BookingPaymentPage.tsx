import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { DashboardLayout } from "@/components/navigation/DashboardLayout";
import { SportsHero } from "@/components/ui/SportsHero";
import { SiteImage } from "@/components/ui/SiteImage";
import { GENERIC_TURF_IMAGES, pickGeneric } from "@/lib/assets/site-images";
import { formatBdtFromPaisa, formatDate, formatDateTime } from "@/lib/i18n/formatters";
import type { AppLocale } from "@/lib/i18n/config";
import { getPaymentOptions } from "@/lib/payments/config";
import type { BookingPaymentView } from "@/lib/payments/types";
import { ContinuePayment } from "./ContinuePayment";
import { DemoPaymentPanel } from "./DemoPaymentPanel";
import { CancelBookingButton } from "./CancelBookingButton";

export type BookingState = "confirmed" | "awaiting_owner" | "pending" | "failed" | "cancelled" | "expired" | "booking_cancelled" | "slot_lost";

/** Maps the stored booking and payment to the one message the player should see. */
export function bookingState(view: BookingPaymentView): BookingState {
  const { booking, payment } = view;
  if (booking.status === "Expired") return "expired";
  if (booking.status === "Cancelled" || booking.status === "Rejected") return payment?.failureReason === "slot_taken" ? "slot_lost" : "booking_cancelled";
  if (booking.status === "Confirmed" || booking.status === "Completed") return "confirmed";
  if (booking.paymentStatus === "successful") return "awaiting_owner";
  if (booking.paymentStatus === "failed") return "failed";
  if (booking.paymentStatus === "cancelled") return "cancelled";
  return "pending";
}

const TONE: Record<BookingState, "success" | "warning" | "error" | "unavailable"> = {
  confirmed: "success", awaiting_owner: "warning", pending: "warning", failed: "error", cancelled: "warning", expired: "unavailable", booking_cancelled: "unavailable", slot_lost: "error",
};

/** Evaluated per request on the server. */
function isUpcoming(startsAt: string) { return Date.parse(startsAt) > Date.now(); }

const GATEWAY_RESULTS = ["pending", "mismatch", "unavailable"] as const;

export async function BookingPaymentPage({ locale, view, gatewayResult, demoPay = false }: {
  locale: AppLocale; view: BookingPaymentView; gatewayResult?: string; demoPay?: boolean;
}) {
  const t = await getTranslations({ locale, namespace: "payments" });
  const td = await getTranslations({ locale, namespace: "dashboard" });
  const { booking, facility, payment } = view;
  const state = bookingState(view);
  const startsAt = `${booking.date}T${booking.startTime}:00+06:00`;
  const upcoming = isUpcoming(startsAt);
  const canPay = booking.status === "Pending" && booking.paymentStatus !== "successful" && booking.paymentStatus !== null;
  const pendingDemo = canPay && payment?.status === "pending" && payment.provider === "demo_simulated";
  const gatewayNotice = gatewayResult && (GATEWAY_RESULTS as readonly string[]).includes(gatewayResult) ? gatewayResult : null;
  const expires = formatDateTime(booking.expiresAt, locale);
  const amount = formatBdtFromPaisa(booking.pricePaisa, locale);
  const row = (label: string, value: string) => <div className="flex flex-wrap justify-between gap-2 py-2"><dt className="text-text-secondary">{label}</dt><dd className="font-medium text-right break-words">{value}</dd></div>;
  const paid = booking.paymentStatus === "successful";

  return <DashboardLayout connected>
    <div className="space-y-6">
      <SportsHero eyebrow={`PlayFinder AI / ${td("sidebar.bookings")}`} title={t("page.title")} description={facility.name} />
      {demoPay && pendingDemo && payment && <DemoPaymentPanel paymentId={payment.id} bookingId={booking.id} method={payment.method} amount={amount} />}
      {demoPay && !pendingDemo && <p role="status" className="rounded-xl border border-border-subtle bg-bg-surface p-4 text-sm">{t("demo.not_available")}</p>}
      <section className={`rounded-2xl border p-5 ${TONE[state] === "success" ? "border-status-success-border bg-status-success-bg text-status-success-text" : TONE[state] === "error" ? "border-status-error-border bg-status-error-bg text-status-error-text" : TONE[state] === "warning" ? "border-status-warning-border bg-status-warning-bg text-status-warning-text" : "border-border-subtle bg-bg-surface-muted"}`} role="status" data-testid="booking-state" data-state={state}>
        <h2 className="text-h3">{t(`state.${state}_title`)}</h2>
        <p className="mt-1 text-sm">{t(`state.${state}_body`)}</p>
        {state === "pending" && <p className="mt-2 text-xs">{t("page.expires", { time: expires })}</p>}
        {booking.status === "Cancelled" && paid && state !== "slot_lost" && <p className="mt-2 text-xs">{t("state.refund_note")}</p>}
      </section>
      {gatewayNotice && <p role="status" className="rounded-xl border border-status-warning-border bg-status-warning-bg p-4 text-sm text-status-warning-text" data-testid="gateway-notice">
        <strong>{t(`state.${gatewayNotice === "pending" ? "gateway_pending" : gatewayNotice === "mismatch" ? "mismatch" : "gateway_unavailable"}_title`)}</strong> {t(`state.${gatewayNotice === "pending" ? "gateway_pending" : gatewayNotice === "mismatch" ? "mismatch" : "gateway_unavailable"}_body`)}
      </p>}
      <section className="grid gap-5 rounded-2xl border border-border-subtle bg-bg-surface p-5 sm:grid-cols-[160px_1fr]">
        <span className="relative block h-32 overflow-hidden rounded-xl sm:h-40" title={td("sidebar.bookings")}>
          <SiteImage src={pickGeneric(GENERIC_TURF_IMAGES, facility.slug)} sizes="(min-width: 640px) 160px, 100vw" />
        </span>
        <dl className="min-w-0 divide-y divide-border-subtle text-sm">
          {row(t("summary.facility"), facility.name)}
          {row(t("summary.address"), facility.address)}
          {row(t("summary.date"), formatDate(startsAt, locale))}
          {row(t("summary.start"), booking.startTime)}
          {row(t("summary.end"), booking.endTime)}
          {row(t("summary.duration"), t("summary.minutes", { count: booking.durationMin }))}
          {row(t("page.reference"), payment?.reference ?? booking.id.slice(0, 8).toUpperCase())}
          {row(t("page.booking_status"), t(`booking_status.${booking.status}`))}
          {row(t("page.payment_status"), t(`pay_status.${booking.paymentStatus ?? "none"}`))}
          {row(paid ? t("page.amount_paid") : t("page.amount_due"), amount)}
          {payment && row(t("page.payment_method"), t(`methods.${payment.method}`))}
          {payment && row(t("page.provider"), t(`providers.${payment.provider}`))}
          {paid && payment?.paidAt && row(t("page.paid_at"), formatDateTime(payment.paidAt, locale))}
          {paid && payment?.provider === "shurjopay_sandbox" && row(t("page.transaction_ref"), payment.reference)}
        </dl>
      </section>
      {payment && paid && <p className="text-xs text-text-secondary" data-testid="provider-label">{payment.provider === "demo_simulated" ? t("simulated_label") : t("gateway_label")}</p>}
      <div className="flex flex-wrap gap-3">
        <Link href={`/${locale}/dashboard/bookings`} className="sports-action" data-testid="view-my-booking">{t("page.view_my_booking")}</Link>
        {booking.status === "Confirmed" && upcoming && <>
          <Link href={`/${locale}/players?booking=${encodeURIComponent(booking.id)}`} className="sports-action" data-testid="find-players">{t("page.find_players")}</Link>
        </>}
      </div>
      {booking.status === "Confirmed" && upcoming && <p className="text-xs text-text-secondary">{t("page.find_players_hint")}</p>}
      {canPay && !demoPay && <ContinuePayment bookingId={booking.id} options={getPaymentOptions()} retry={booking.paymentStatus === "failed" || booking.paymentStatus === "cancelled"} />}
      {canPay && <CancelBookingButton bookingId={booking.id} />}
    </div>
  </DashboardLayout>;
}
