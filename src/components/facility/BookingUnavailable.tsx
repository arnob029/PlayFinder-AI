"use client";

import { useRef, useState } from "react";

/**
 * Booking is not offered for this facility (no published slots). The control stays unavailable, but a click must never
 * do nothing: it reveals the reason in an alert and moves focus to it.
 */
export function BookingUnavailable({ label, reason, notice }: { label: string; reason: string; notice: string }) {
  const [shown, setShown] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);
  return (
    <div className="space-y-3">
      <button
        type="button"
        aria-disabled="true"
        aria-describedby="pending-booking-reason"
        onClick={() => { setShown(true); requestAnimationFrame(() => alertRef.current?.focus()); }}
        className="min-h-12 cursor-not-allowed rounded-lg bg-bg-surface-muted px-5 font-semibold text-text-secondary"
      >{label}</button>
      <p id="pending-booking-reason" className="text-sm text-text-secondary">{reason}</p>
      {shown && (
        <div ref={alertRef} role="alert" tabIndex={-1} data-testid="booking-unavailable-notice"
          className="rounded-lg border border-brand-primary bg-brand-primary-subtle p-4 text-sm font-semibold text-brand-primary outline-none">
          {notice}
        </div>
      )}
    </div>
  );
}
