import type { FacilityType } from "@/lib/data/contracts";

/**
 * Provider-independent Map Abstraction Contracts (ADR-005, Phase 1.3 Milestone 5)
 *
 * NOTE: ADR-005 confirms modular map abstraction, OSM attribution, and tile policy
 * compliance, while deferring final production tile-provider selection to Phase 8.
 * Leaflet is evaluated here as a candidate client adapter only.
 */

export interface MapCoordinates {
  lat: number;
  lng: number;
}

export interface MapMarker {
  id: string;
  title: string;
  subtitle?: string;
  coordinates: MapCoordinates;
  facilityType: FacilityType;
}

/**
 * Provider-independent route data for directions.
 *
 * coordinates: Ordered route coordinates from origin to destination.
 * distanceMeters: Total route distance in meters.
 * durationSeconds: Estimated route duration in seconds.
 */
export interface MapRoute {
  coordinates: MapCoordinates[];
  distanceMeters: number;
  durationSeconds: number;
}

export interface MapLabels {
  regionLabel: string;
  loading: string;
  unavailable: string;
  error: string;
  retry: string;
  coordinatesLabel: string;
  emptyMarkers: string;
}

export interface FacilityMapProps {
  markers: MapMarker[];
  center?: MapCoordinates;
  zoom?: number;
  selectedMarkerId?: string | null;
  onMarkerSelect?: (marker: MapMarker) => void;

  /** Optional route to render on the map. */
  route?: MapRoute | null;

  /** Current user location, used by live navigation. */
  userLocation?: MapCoordinates | null;

  /**
   * Tile URL template; defaults to process.env.NEXT_PUBLIC_MAP_TILE_URL.
   * Never hardcodes an unapproved production tile server.
   */
  tileUrl?: string;

  /** Required OSM attribution when OSM-derived tiles are used */
  attribution?: string;
  isLoading?: boolean;
  hasError?: boolean;
  labels: MapLabels;
}

export const DEFAULT_DHAKA_CENTER: MapCoordinates = {
  lat: 23.8103,
  lng: 90.4125,
};

export const OSM_REQUIRED_ATTRIBUTION = "© OpenStreetMap contributors";

export function isValidCoordinates(
  coords: MapCoordinates | null | undefined,
): coords is MapCoordinates {
  if (!coords) return false;

  return (
    Number.isFinite(coords.lat) &&
    Number.isFinite(coords.lng) &&
    coords.lat >= -90 &&
    coords.lat <= 90 &&
    coords.lng >= -180 &&
    coords.lng <= 180
  );
}