"use client";

import * as React from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  DEFAULT_DHAKA_CENTER,
  isValidCoordinates,
  OSM_REQUIRED_ATTRIBUTION,
  type MapCoordinates,
  type MapMarker,
  type MapRoute,
} from "./types";

export interface LeafletMapAdapterProps {
  markers: MapMarker[];
  center?: MapCoordinates;
  zoom?: number;
  selectedMarkerId?: string | null;
  onMarkerSelect?: (marker: MapMarker) => void;
  route?: MapRoute | null;
  userLocation?: MapCoordinates | null;
  tileUrl: string;
  attribution?: string;
  regionLabel: string;
  onTileError?: () => void;
}

/**
 * Candidate Leaflet map adapter (evaluated behind MapProvider abstraction).
 * Must only be mounted client-side via dynamic import (`ssr: false`).
 */
export function LeafletMapAdapter({
  markers,
  center = DEFAULT_DHAKA_CENTER,
  zoom = 12,
  selectedMarkerId,
  onMarkerSelect,
  route,
  userLocation,
  tileUrl,
  attribution = OSM_REQUIRED_ATTRIBUTION,
  regionLabel,
  onTileError,
}: LeafletMapAdapterProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<L.Map | null>(null);
  const onTileErrorRef = React.useRef(onTileError);
  const onMarkerSelectRef = React.useRef(onMarkerSelect);

  const safeCenter = isValidCoordinates(center)
    ? center
    : DEFAULT_DHAKA_CENTER;

  React.useEffect(() => {
    onTileErrorRef.current = onTileError;
  }, [onTileError]);

  React.useEffect(() => {
    onMarkerSelectRef.current = onMarkerSelect;
  }, [onMarkerSelect]);

  // Initialize the Leaflet map.
  React.useEffect(() => {
    const el = containerRef.current;

    if (!el || mapRef.current) return;

    const map = L.map(el).setView(
      [safeCenter.lat, safeCenter.lng],
      zoom,
    );

    mapRef.current = map;

    const handleTileError = () => {
      onTileErrorRef.current?.();
    };

    const tileLayer = L.tileLayer(tileUrl, { attribution });

    tileLayer.on("tileerror", handleTileError);
    tileLayer.addTo(map);

    return () => {
      tileLayer.off("tileerror", handleTileError);
      map.remove();
      mapRef.current = null;
    };
  }, [safeCenter.lat, safeCenter.lng, zoom, tileUrl, attribution]);

  // Render facility markers.
  React.useEffect(() => {
    const map = mapRef.current;

    if (!map) return;

    const layerGroup = L.layerGroup().addTo(map);

    const validMarkers = markers.filter((marker) =>
      isValidCoordinates(marker.coordinates),
    );

    validMarkers.forEach((marker) => {
      const isSelected = marker.id === selectedMarkerId;

      const circle = L.circleMarker(
        [marker.coordinates.lat, marker.coordinates.lng],
        {
          radius: isSelected ? 10 : 8,
          color: "#174C3C",
          fillColor: isSelected ? "#B7D86A" : "#174C3C",
          fillOpacity: 0.9,
          weight: 2,
        },
      );

      circle.on("click", () => {
        onMarkerSelectRef.current?.(marker);
      });

      circle.bindTooltip(marker.title);
      circle.addTo(layerGroup);
    });

    return () => {
      layerGroup.clearLayers();
      layerGroup.remove();
    };
  }, [markers, selectedMarkerId]);

  // Render the directions route on the map.
  React.useEffect(() => {
    const map = mapRef.current;

    if (!map || !route) return;

    const validCoordinates = route.coordinates.filter((coordinate) =>
      isValidCoordinates(coordinate),
    );

    if (validCoordinates.length < 2) return;

    const routeLine = L.polyline(
      validCoordinates.map((coordinate) => [
        coordinate.lat,
        coordinate.lng,
      ]),
      {
        color: "#174C3C",
        weight: 5,
        opacity: 0.85,
        lineCap: "round",
        lineJoin: "round",
      },
    );

    routeLine.addTo(map);

    return () => {
      routeLine.remove();
    };
  }, [route]);

  // Render and update the user's current location marker.
  React.useEffect(() => {
    const map = mapRef.current;

    if (!map || !isValidCoordinates(userLocation)) return;

    const locationMarker = L.circleMarker(
      [userLocation.lat, userLocation.lng],
      {
        radius: 9,
        color: "#FFFFFF",
        fillColor: "#2563EB",
        fillOpacity: 1,
        weight: 3,
      },
    );

    locationMarker.addTo(map);

    return () => {
      locationMarker.remove();
    };
  }, [userLocation]);

  // Move the map to the selected facility.
  React.useEffect(() => {
    const map = mapRef.current;

    if (
      !map ||
      !selectedMarkerId ||
      typeof map.flyTo !== "function"
    ) {
      return;
    }

    const selectedMarker = markers.find(
      (marker) =>
        marker.id === selectedMarkerId &&
        isValidCoordinates(marker.coordinates),
    );

    if (!selectedMarker) return;

    const currentZoom =
      typeof map.getZoom === "function"
        ? map.getZoom()
        : zoom;

    map.flyTo(
      [
        selectedMarker.coordinates.lat,
        selectedMarker.coordinates.lng,
      ],
      Math.max(currentZoom, 15),
      { duration: 0.6 },
    );
  }, [markers, selectedMarkerId, zoom]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={regionLabel}
      className="h-[320px] w-full rounded-lg border border-border-subtle bg-bg-surface-muted md:h-[420px]"
    />
  );
}