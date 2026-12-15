import Link from "next/link";
import { useId, useRef } from "react";

import type enDiscover from "../../../messages/en/discover.json";
import type { FacilitySummary } from "@/lib/data/contracts";
import type { AppLocale } from "@/lib/i18n/config";
import { formatBdtFromPaisa, formatNumber } from "@/lib/i18n/formatters";

export const MAX_COMPARED_FACILITIES = 3;

interface FacilityComparisonProps {
  facilities: FacilitySummary[];
  locale: AppLocale;
  messages: Pick<typeof enDiscover, "comparison" | "results" | "sports" | "types" | "pending">;
  isDemo: boolean;
  onRemove: (facilityId: string) => void;
  onClear: () => void;
}

export function FacilityComparison({
  facilities,
  locale,
  messages,
  isDemo,
  onRemove,
  onClear,
}: FacilityComparisonProps) {
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const labels = messages.comparison;

  return (
    <section aria-labelledby={headingId} className="rounded-md border border-border-subtle bg-bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <h3 id={headingId} ref={headingRef} tabIndex={-1} className="font-semibold text-text-primary">
            {labels.title}
          </h3>
          <p role="status" className="mt-1 text-sm text-text-secondary">
            {facilities.length === MAX_COMPARED_FACILITIES ? labels.limit : labels.hint}
          </p>
          {isDemo && facilities.length > 0 && (
            <p className="mt-1 text-xs text-text-secondary">{labels.demo}</p>
          )}
        </div>
        {facilities.length > 0 && (
          <button
            type="button"
            onClick={() => {
              headingRef.current?.focus();
              onClear();
            }}
            className="min-h-[44px] rounded-sm border border-border-strong px-3 text-sm font-medium text-text-primary hover:bg-bg-surface-muted"
          >
            {labels.clear}
          </button>
        )}
      </div>

      {facilities.length > 0 && (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {facilities.map((facility) => {
            const sports = facility.sports.map((sport) => {
              const key = sport.toLowerCase();
              return Object.hasOwn(messages.sports, key)
                ? messages.sports[key as keyof typeof messages.sports]
                : sport;
            });
            const fields = [
              [labels.location, [facility.area, facility.district, facility.division].filter(Boolean).join(", ")],
              [labels.type, [messages.types[facility.verifiedType], facility.groundType && messages.types[facility.groundType]].filter(Boolean).join(" · ")],
              [labels.status, facility.verificationStatus === "pending_verification" ? messages.pending.badge : facility.verificationStatus === "under_construction" ? labels.under_construction : labels.active],
              [labels.sports, sports.join(" · ")],
              [labels.amenities, facility.amenities.join(" · ")],
              [labels.starting_price, facility.priceFrom === null ? labels.unavailable : formatBdtFromPaisa(facility.priceFrom, locale)],
              [labels.rating, facility.ratingAvg === null ? messages.results.not_rated : formatNumber(facility.ratingAvg, locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })],
            ];

            return (
              <li key={facility.facilityId} className="min-w-0 rounded-sm border border-border-subtle p-3 wrap-break-word">
                <div className="flex flex-wrap items-center justify-between gap-x-3">
                  <h4 className="font-semibold">
                    <Link href={`/${locale}/facilities/${encodeURIComponent(facility.slug)}`} className="text-brand-primary underline">
                      {facility.name}
                    </Link>
                  </h4>
                  <button
                    type="button"
                    aria-label={`${labels.remove} ${facility.name}`}
                    onClick={() => {
                      headingRef.current?.focus();
                      onRemove(facility.facilityId);
                    }}
                    className="min-h-[44px] rounded-sm px-2 text-sm text-text-secondary underline hover:bg-bg-surface-muted"
                  >
                    {labels.remove}
                  </button>
                </div>
                <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                  {fields.map(([label, value]) => (
                    <div key={label} className="col-span-2 grid grid-cols-subgrid">
                      <dt className="text-text-secondary">{label}</dt>
                      <dd className="text-text-primary">{value || labels.unavailable}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
