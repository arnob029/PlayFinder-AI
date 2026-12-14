import * as React from "react";

/**
 * UI-ONLY BOOKING SLOT CHIP (Phase 1.3 Milestone 5)
 * Implements COMPONENT_SPECS.md §4.1 visual states for mock availability display.
 * No real booking creation, concurrency locking, or payment is performed here.
 */
export type BookingSlotChipState =
  | "available"
  | "selected"
  | "pending"
  | "booked"
  | "blocked";

export interface BookingSlotChipProps {
  timeLabel: string;
  priceLabel?: string;
  state: BookingSlotChipState;
  statusLabel: string;
  onSelect?: () => void;
}

const STATE_CLASSES: Record<BookingSlotChipState, string> = {
  available:
    "bg-bg-surface border-border-subtle text-text-primary hover:bg-brand-primary-subtle hover:border-brand-primary",
  selected:
    "bg-brand-primary border-brand-primary text-text-inverse",
  pending:
    "bg-status-warning-bg border-status-warning-border text-status-warning-text cursor-not-allowed",
  booked:
    "bg-status-unavailable-bg border-status-unavailable-border text-status-unavailable-text cursor-not-allowed line-through",
  blocked:
    "bg-bg-surface-muted border-border-subtle text-status-unavailable-text cursor-not-allowed",
};

export function BookingSlotChip({
  timeLabel,
  priceLabel,
  state,
  statusLabel,
  onSelect,
}: BookingSlotChipProps) {
  const interactive =
    (state === "available" || state === "selected") &&
    Boolean(onSelect);

  return (
    <button
      type="button"
      disabled={!interactive}
      aria-pressed={interactive ? state === "selected" : undefined}
      onClick={interactive ? onSelect : undefined}
      className={`flex min-h-[44px] flex-col items-start justify-center rounded-sm border px-3 py-2 text-left transition-colors ${STATE_CLASSES[state]}`}
    >
      <span className="text-sm font-medium tabular-nums">{timeLabel}</span>
      <span className="text-xs tabular-nums">
        {priceLabel ? `${priceLabel} · ${statusLabel}` : statusLabel}
      </span>
    </button>
  );
}