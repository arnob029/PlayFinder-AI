"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { changeAccountBookingStatus } from "@/lib/data/services/booking-actions";

export function CancelBookingButton({ bookingId }: { bookingId: string }) {
  const t = useTranslations("payments");
  const tb = useTranslations("facility.booking");
  const [result, submit, pending] = useActionState(changeAccountBookingStatus, "idle");
  return (
    <form action={submit} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="bookingId" value={bookingId} />
      <button type="submit" name="status" value="Cancelled" disabled={pending} className="min-h-11 rounded-full border border-status-error-border px-5 text-sm font-semibold text-status-error-text disabled:opacity-60">{t("continue.cancel_booking")}</button>
      {result === "error" && <p role="alert" className="text-sm text-status-error-text">{tb("manage_error")}</p>}
      {result === "saved" && <p role="status" className="text-sm">{tb("manage_status.Cancelled")}</p>}
    </form>
  );
}
