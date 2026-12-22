"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { AppLocale } from "@/lib/i18n/config";
import { formatDateTime, formatBdtFromPaisa } from "@/lib/i18n/formatters";
import type { AccountBooking } from "@/lib/data/services/account-bookings";
import { changeAccountBookingStatus } from "@/lib/data/services/booking-actions";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { SiteImage } from "@/components/ui/SiteImage";
import { GENERIC_TURF_IMAGES, pickGeneric } from "@/lib/assets/site-images";

function BookingActions({ booking, role }: { booking: AccountBooking; role: "player" | "owner" | "super_admin" }) {
  const t = useTranslations("facility.booking");
  const [result, submit, pending] = useActionState(changeAccountBookingStatus, "idle");
  const canRespond = role === "owner" && booking.status === "Pending" && (!booking.paymentStatus || booking.paymentStatus === "successful");
  const canCancel = role === "player" && ["Pending", "Confirmed"].includes(booking.status);
  if (!canRespond && !canCancel && result === "idle") return null;
  return (
    <form action={submit} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="bookingId" value={booking.bookingId} />
      {canRespond && (
        <>
          <button type="submit" name="status" value="Confirmed" disabled={pending} className="font-semibold text-brand-primary">{t("manage_confirm")}</button>
          <button type="submit" name="status" value="Rejected" disabled={pending} className="font-semibold text-status-error-text">{t("manage_reject")}</button>
        </>
      )}
      {canCancel && <button type="submit" name="status" value="Cancelled" disabled={pending} className="font-semibold text-status-error-text">{t("manage_cancel")}</button>}
      {result === "error" && <p role="alert">{t("manage_error")}</p>}
    </form>
  );
}

export function AccountBookingList({ rows, role }: {
  rows: AccountBooking[] | null;
  role: "player" | "owner" | "super_admin";
}) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("common");
  const tBooking = useTranslations("facility.booking");
  const tPlayers = useTranslations("players");
  const tPay = useTranslations("payments");
  const [now] = useState(() => Date.now());
  if (rows === null) return <p role="status" className="mt-3 text-sm">{tBooking("manage_unavailable")}</p>;
  if (!rows.length) return <p className="mt-3 text-sm text-text-secondary">{t("empty_generic")}</p>;
  return (
    <ul className="mt-4 divide-y divide-border-subtle">
      {rows.map((booking) => (
        <li key={booking.bookingId} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
          <span className="relative hidden size-14 shrink-0 overflow-hidden rounded-lg sm:block" title={t("illustrative_image")}>
            <SiteImage src={pickGeneric(GENERIC_TURF_IMAGES, booking.facilitySlug ?? booking.bookingId)} sizes="56px" />
          </span>
          <div className="min-w-0 flex-1">
            {booking.facilitySlug ? (
              <Link href={`/${locale}/facilities/${encodeURIComponent(booking.facilitySlug)}`} className="font-semibold text-text-primary hover:underline">
                {booking.facilityName}
              </Link>
            ) : <p className="font-semibold">{tBooking("facility_unavailable")}</p>}
            <p className="text-xs text-text-secondary">
              {formatDateTime(booking.startsAt, locale)} · {formatBdtFromPaisa(booking.bookedPrice, locale)}
            </p>
            {booking.paymentStatus && <p className="text-xs text-text-secondary" data-testid="booking-payment">
              {tPay("list.payment")}: {tPay(`pay_status.${booking.paymentStatus}`)}{booking.paymentReference ? ` · ${tPay("list.reference", { ref: booking.paymentReference })}` : ""}
            </p>}
          </div>
          <StatusBadge tone={booking.status === "Confirmed" ? "success" : booking.status === "Pending" ? "warning" : "unavailable"}>
            {tBooking(`manage_status.${booking.status}`)}
          </StatusBadge>
          {role === "player" && (Boolean(booking.paymentStatus) || booking.status === "Confirmed") && (
            <Link href={`/${locale}/dashboard/bookings/${encodeURIComponent(booking.bookingId)}`} className="font-semibold text-brand-primary hover:underline" data-testid="view-booking">
              {booking.status === "Pending" && booking.paymentStatus && booking.paymentStatus !== "successful" ? tPay("list.continue_payment") : tPay("list.view_details")}
            </Link>
          )}
          {role === "player" && booking.status === "Confirmed" && Date.parse(booking.startsAt) > now && (
            <Link href={`/${locale}/players?booking=${encodeURIComponent(booking.bookingId)}`} className="font-semibold text-brand-primary hover:underline" data-testid="find-players">{tPlayers("invitation.find_players")}</Link>
          )}
          <BookingActions role={role} booking={booking} />
        </li>
      ))}
    </ul>
  );
}
