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

  // The initial view is read from refs so that later center/zoom changes pan
  // the existing map instead of destroying and recreating it.
  const appliedViewRef = React.useRef({ center: safeCenter, zoom });
  // A view requested while the container had no size (hidden mobile panel);
  // Leaflet cannot project into a 0x0 viewport, so it is applied once visible.
  const deferredViewRef = React.useRef<{ center: MapCoordinates; zoom: number } | null>(null);

  // Initialize the Leaflet map.
  React.useEffect(() => {
    const el = containerRef.current;

    if (!el || mapRef.current) return;

    const initialView = appliedViewRef.current;
    const map = L.map(el).setView(
      [initialView.center.lat, initialView.center.lng],
      initialView.zoom,
    );

    mapRef.current = map;

    // Leaflet measures its container once; recalculate when the container is
    // resized or revealed (for example the mobile List/Map toggle).
    const resizeObserver =
      typeof ResizeObserver === "function" &&
      typeof map.invalidateSize === "function"
        ? new ResizeObserver(() => {
            map.invalidateSize();
            const deferred = deferredViewRef.current;
            const size = map.getSize();
            if (deferred && size.x > 0 && size.y > 0) {
              deferredViewRef.current = null;
              map.setView([deferred.center.lat, deferred.center.lng], deferred.zoom);
            }
          })
        : null;
    resizeObserver?.observe(el);

    const handleTileError = () => {
      onTileErrorRef.current?.();
    };

    const tileLayer = L.tileLayer(tileUrl, { attribution });

    tileLayer.on("tileerror", handleTileError);
    tileLayer.addTo(map);

    return () => {
      resizeObserver?.disconnect();
      tileLayer.off("tileerror", handleTileError);
      map.remove();
      mapRef.current = null;
    };
  }, [tileUrl, attribution]);

  // Apply later center/zoom changes to the existing map. A selected facility
  // marker is handled by the flyTo effect below.
  const hasSelectedPoint = markers.some(
    (marker) =>
      marker.id === selectedMarkerId && isValidCoordinates(marker.coordinates),
  );
  React.useEffect(() => {
    const map = mapRef.current;
    const applied = appliedViewRef.current;
    if (
      !map ||
      hasSelectedPoint ||
      typeof map.setView !== "function" ||
      (applied.center.lat === safeCenter.lat &&
        applied.center.lng === safeCenter.lng &&
        applied.zoom === zoom)
    ) {
      return;
    }
    appliedViewRef.current = { center: safeCenter, zoom };
    const size = typeof map.getSize === "function" ? map.getSize() : null;
    if (size && (size.x === 0 || size.y === 0)) {
      deferredViewRef.current = { center: safeCenter, zoom };
      return;
    }
    deferredViewRef.current = null;
    map.setView([safeCenter.lat, safeCenter.lng], zoom);
    // safeCenter is derived from center; its coordinates are the dependencies.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [safeCenter.lat, safeCenter.lng, zoom, hasSelectedPoint]);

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

    const targetZoom = Math.max(currentZoom, 15);
    appliedViewRef.current = {
      center: selectedMarker.coordinates,
      zoom: targetZoom,
    };
    // The panel may have just been revealed in this commit; re-measure first.
    if (typeof map.invalidateSize === "function") map.invalidateSize();
    const size = typeof map.getSize === "function" ? map.getSize() : null;
    if (size && (size.x === 0 || size.y === 0)) {
      deferredViewRef.current = { center: selectedMarker.coordinates, zoom: targetZoom };
      return;
    }
    deferredViewRef.current = null;
    map.flyTo(
      [
        selectedMarker.coordinates.lat,
        selectedMarker.coordinates.lng,
      ],
      targetZoom,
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