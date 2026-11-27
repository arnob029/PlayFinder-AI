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
} from "./types";

export interface LeafletMapAdapterProps {
  markers: MapMarker[];
  center?: MapCoordinates;
  zoom?: number;
  selectedMarkerId?: string | null;
  onMarkerSelect?: (marker: MapMarker) => void;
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
  tileUrl,
  attribution = OSM_REQUIRED_ATTRIBUTION,
  regionLabel,
  onTileError,
}: LeafletMapAdapterProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<L.Map | null>(null);
  const onTileErrorRef = React.useRef(onTileError);
  const onMarkerSelectRef = React.useRef(onMarkerSelect);
  const safeCenter = isValidCoordinates(center) ? center : DEFAULT_DHAKA_CENTER;

  React.useEffect(() => {
    onTileErrorRef.current = onTileError;
  }, [onTileError]);

  React.useEffect(() => {
    onMarkerSelectRef.current = onMarkerSelect;
  }, [onMarkerSelect]);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el).setView([safeCenter.lat, safeCenter.lng], zoom);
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

  React.useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const layerGroup = L.layerGroup().addTo(map);
    const validMarkers = markers.filter((m) => isValidCoordinates(m.coordinates));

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

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={regionLabel}
      className="h-[320px] w-full rounded-lg border border-border-subtle bg-bg-surface-muted md:h-[420px]"
    />
  );
}
