"use client";

import * as React from "react";
import {
  DEFAULT_DHAKA_CENTER,
  isValidCoordinates,
  type MapCoordinates,
  type MapMarker,
  type MapRoute,
} from "./types";

interface GoogleMapsGlobal {
  maps?: {
    Map: new (
      el: HTMLElement,
      opts: Record<string, unknown>,
    ) => {
      panTo: (pos: { lat: number; lng: number }) => void;
    };
    Marker: new (opts: Record<string, unknown>) => {
      setMap: (map: unknown) => void;
      addListener: (event: string, cb: () => void) => void;
    };
    Polyline: new (opts: Record<string, unknown>) => {
      setMap: (map: unknown) => void;
    };
  };
}

export interface GoogleMapAdapterProps {
  apiKey: string;
  markers: MapMarker[];
  center?: MapCoordinates;
  zoom?: number;
  selectedMarkerId?: string | null;
  onMarkerSelect?: (marker: MapMarker) => void;
  route?: MapRoute | null;
  regionLabel: string;
  onError?: () => void;
}

/**
 * Google Maps JavaScript API adapter behind the ADR-005 MapProvider abstraction.
 * Activated only when NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is configured.
 * Falls back cleanly via onError if script loading or initialization fails.
 */
export function GoogleMapAdapter({
  apiKey,
  markers,
  center = DEFAULT_DHAKA_CENTER,
  zoom = 12,
  selectedMarkerId,
  onMarkerSelect,
  route,
  regionLabel,
  onError,
}: GoogleMapAdapterProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = React.useRef<InstanceType<
    NonNullable<GoogleMapsGlobal["maps"]>["Map"]
  > | null>(null);
  const onErrorRef = React.useRef(onError);
  const onSelectRef = React.useRef(onMarkerSelect);

  React.useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  React.useEffect(() => {
    onSelectRef.current = onMarkerSelect;
  }, [onMarkerSelect]);

  const [ready, setReady] = React.useState(() => {
    if (typeof window === "undefined") return false;
    const win = window as unknown as { google?: GoogleMapsGlobal };
    return Boolean(win.google?.maps);
  });

  React.useEffect(() => {
    if (!apiKey) {
      onErrorRef.current?.();
      return;
    }

    const win = window as unknown as { google?: GoogleMapsGlobal };
    if (win.google?.maps) {
      return;
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[data-playfinder-google-maps="true"]',
    );

    if (existingScript) {
      const handleLoad = () => setReady(true);
      const handleErr = () => onErrorRef.current?.();
      existingScript.addEventListener("load", handleLoad);
      existingScript.addEventListener("error", handleErr);
      return () => {
        existingScript.removeEventListener("load", handleLoad);
        existingScript.removeEventListener("error", handleErr);
      };
    }

    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly`;
    script.async = true;
    script.defer = true;
    script.dataset.playfinderGoogleMaps = "true";
    script.onload = () => setReady(true);
    script.onerror = () => onErrorRef.current?.();
    document.head.appendChild(script);
  }, [apiKey]);

  const safeCenter = isValidCoordinates(center)
    ? center
    : DEFAULT_DHAKA_CENTER;

  React.useEffect(() => {
    const win = window as unknown as { google?: GoogleMapsGlobal };
    const maps = win.google?.maps;
    const el = containerRef.current;
    if (!ready || !maps || !el) return;

    if (!mapInstanceRef.current) {
      mapInstanceRef.current = new maps.Map(el, {
        center: { lat: safeCenter.lat, lng: safeCenter.lng },
        zoom,
        mapTypeControl: false,
        streetViewControl: false,
      });
    }

    const map = mapInstanceRef.current;
    const createdMarkers = markers
      .filter((m) => isValidCoordinates(m.coordinates))
      .map((m) => {
        const isSelected = m.id === selectedMarkerId;
        const gm = new maps.Marker({
          position: { lat: m.coordinates.lat, lng: m.coordinates.lng },
          map,
          title: m.title,
          label: isSelected ? "★" : undefined,
        });
        gm.addListener("click", () => {
          onSelectRef.current?.(m);
        });
        return gm;
      });

    let polyline: { setMap: (m: unknown) => void } | null = null;
    if (route && route.coordinates.length >= 2) {
      polyline = new maps.Polyline({
        path: route.coordinates.map((c) => ({ lat: c.lat, lng: c.lng })),
        geodesic: true,
        strokeColor: "#174C3C",
        strokeOpacity: 0.9,
        strokeWeight: 5,
      });
      polyline.setMap(map);
    }

    if (selectedMarkerId) {
      const target = markers.find(
        (m) => m.id === selectedMarkerId && isValidCoordinates(m.coordinates),
      );
      if (target) {
        map.panTo({ lat: target.coordinates.lat, lng: target.coordinates.lng });
      }
    }

    return () => {
      createdMarkers.forEach((gm) => gm.setMap(null));
      polyline?.setMap(null);
    };
  }, [ready, markers, selectedMarkerId, route, safeCenter.lat, safeCenter.lng, zoom]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={regionLabel}
      className="h-[320px] w-full rounded-lg border border-border-subtle bg-bg-surface-muted md:h-[420px]"
    />
  );
}
