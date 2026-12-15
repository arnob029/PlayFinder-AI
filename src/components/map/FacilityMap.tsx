"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/FeedbackStates";
import { MapFallbackList } from "./MapFallbackList";
import { OSM_REQUIRED_ATTRIBUTION, type FacilityMapProps } from "./types";

const DynamicLeafletAdapter = dynamic(
  () => import("./LeafletMapAdapter").then((mod) => mod.LeafletMapAdapter),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[320px] w-full md:h-[420px]" />,
  },
);


class MapRenderErrorBoundary extends React.Component<
  { onError: () => void; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

/**
 * Provider-independent FacilityMap component (ADR-005).
 * Client-only React boundary for Leaflet with configured OSM-compatible tiles,
 * and an accessible fallback when tiles are unavailable.
 */
export function FacilityMap({
  markers,
  center,
  zoom,
  selectedMarkerId,
  onMarkerSelect,
  route,
  userLocation,
  tileUrl = process.env.NEXT_PUBLIC_MAP_TILE_URL,
  attribution = OSM_REQUIRED_ATTRIBUTION,
  isLoading = false,
  hasError = false,
  labels,
}: FacilityMapProps) {
  const [adapterError, setAdapterError] = React.useState(false);

  const handleAdapterError = React.useCallback(() => {
    setAdapterError(true);
  }, []);


  if (isLoading) {
    return (
      <div aria-busy="true" aria-label={labels.loading}>
        <Skeleton className="h-[320px] w-full md:h-[420px]" />
      </div>
    );
  }

  if (hasError || adapterError) {
    return (
      <MapFallbackList
        markers={markers}
        selectedMarkerId={selectedMarkerId}
        onMarkerSelect={onMarkerSelect}
        notice={labels.error}
        isError
        onRetry={() => {
          setAdapterError(false);
        }}
        attribution={attribution}
        labels={labels}
      />
    );
  }


  if (!tileUrl) {
    return (
      <MapFallbackList
        markers={markers}
        selectedMarkerId={selectedMarkerId}
        onMarkerSelect={onMarkerSelect}
        notice={labels.unavailable}
        attribution={attribution}
        labels={labels}
      />
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <MapRenderErrorBoundary onError={handleAdapterError}>
        <DynamicLeafletAdapter
          markers={markers}
          center={center}
          zoom={zoom}
          selectedMarkerId={selectedMarkerId}
          onMarkerSelect={onMarkerSelect}
          route={route}
          userLocation={userLocation}
          tileUrl={tileUrl}
          attribution={attribution}
          regionLabel={labels.regionLabel}
          onTileError={handleAdapterError}
        />
      </MapRenderErrorBoundary>
      <p className="text-right text-xs text-text-secondary">{attribution}</p>
    </div>
  );
}
