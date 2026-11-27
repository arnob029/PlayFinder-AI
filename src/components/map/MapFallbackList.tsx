import * as React from "react";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { isValidCoordinates, type MapLabels, type MapMarker } from "./types";

export interface MapFallbackListProps {
  markers: MapMarker[];
  selectedMarkerId?: string | null;
  onMarkerSelect?: (marker: MapMarker) => void;
  notice?: string;
  isError?: boolean;
  onRetry?: () => void;
  attribution?: string;
  labels: Pick<
    MapLabels,
    "regionLabel" | "retry" | "coordinatesLabel" | "emptyMarkers"
  >;
}

export function MapFallbackList({
  markers,
  selectedMarkerId,
  onMarkerSelect,
  notice,
  isError = false,
  onRetry,
  attribution,
  labels,
}: MapFallbackListProps) {
  const validMarkers = markers.filter((m) => isValidCoordinates(m.coordinates));

  return (
    <section
      aria-label={labels.regionLabel}
      className="flex flex-col gap-3 rounded-lg border border-border-subtle bg-bg-surface p-4"
    >
      {notice ? (
        <div
          role={isError ? "alert" : "status"}
          className={`flex flex-wrap items-center justify-between gap-2 rounded-sm border px-3 py-2 text-xs ${
            isError
              ? "border-status-error-border bg-status-error-bg text-status-error-text"
              : "border-border-subtle bg-bg-surface-muted text-text-secondary"
          }`}
        >
          <span>{notice}</span>
          {isError && onRetry ? (
            <Button variant="secondary" size="sm" onClick={onRetry}>
              {labels.retry}
            </Button>
          ) : null}
        </div>
      ) : null}

      {validMarkers.length === 0 ? (
        <p className="py-4 text-center text-sm text-text-secondary">
          {labels.emptyMarkers}
        </p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {validMarkers.map((marker) => {
            const isSelected = marker.id === selectedMarkerId;
            return (
              <li key={marker.id}>
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onMarkerSelect?.(marker)}
                  className={`flex min-h-[44px] w-full flex-col items-start gap-1 rounded-sm border p-3 text-left transition-colors ${
                    isSelected
                      ? "border-brand-primary bg-brand-primary-subtle"
                      : "border-border-subtle bg-bg-canvas hover:bg-bg-surface-muted"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-sm font-medium text-text-primary">
                      {marker.title}
                    </span>
                    <StatusBadge
                      tone={
                        marker.facilityType === "commercial_turf"
                          ? "success"
                          : "info"
                      }
                    >
                      {marker.facilityType}
                    </StatusBadge>
                  </div>
                  {marker.subtitle ? (
                    <span className="text-xs text-text-secondary">
                      {marker.subtitle}
                    </span>
                  ) : null}
                  <span className="text-xs text-text-secondary tabular-nums">
                    {labels.coordinatesLabel}: {marker.coordinates.lat.toFixed(4)},{" "}
                    {marker.coordinates.lng.toFixed(4)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {attribution ? (
        <p className="text-right text-xs text-text-secondary">{attribution}</p>
      ) : null}
    </section>
  );
}
