import { NextResponse } from "next/server";
import { requireApiAccount } from "@/lib/auth/api-account";
import { isValidCoordinates, type MapCoordinates, type MapRoute } from "@/components/map/types";

function decodePolyline(encoded: string): MapCoordinates[] {
  const points: MapCoordinates[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    const deltaLat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += deltaLat;

    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    const deltaLng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += deltaLng;

    points.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }

  return points;
}

/**
 * Google Routes API server-side endpoint (computeRoutes).
 * Falls back to OSRM routing proxy if GOOGLE_MAPS_SERVER_API_KEY is not configured.
 */
export async function POST(request: Request) {
  const denied = await requireApiAccount();
  if (denied) return denied;
  let body: { origin?: MapCoordinates; destination?: MapCoordinates } | null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  if (
    !body || !isValidCoordinates(body.origin) ||
    !isValidCoordinates(body.destination)
  ) {
    return NextResponse.json(
      { error: "Valid origin and destination coordinates are required." },
      { status: 400 },
    );
  }

  const origin = body.origin;
  const destination = body.destination;
  const serverKey = process.env.GOOGLE_MAPS_SERVER_API_KEY;

  if (serverKey) {
    try {
      const response = await fetch(
        "https://routes.googleapis.com/directions/v2:computeRoutes",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": serverKey,
            "X-Goog-FieldMask":
              "routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline",
          },
          body: JSON.stringify({
            origin: {
              location: {
                latLng: { latitude: origin.lat, longitude: origin.lng },
              },
            },
            destination: {
              location: {
                latLng: {
                  latitude: destination.lat,
                  longitude: destination.lng,
                },
              },
            },
            travelMode: "DRIVE",
          }),
          signal: AbortSignal.timeout(5000),
        },
      );

      if (response.ok) {
        const data = (await response.json()) as {
          routes?: Array<{
            distanceMeters?: number;
            duration?: string;
            polyline?: { encodedPolyline?: string };
          }>;
        };
        const first = data.routes?.[0];
        if (first?.polyline?.encodedPolyline) {
          const durationSeconds = Number(
            (first.duration ?? "0s").replace("s", ""),
          );
          const route: MapRoute = {
            coordinates: decodePolyline(first.polyline.encodedPolyline),
            distanceMeters: first.distanceMeters ?? 0,
            durationSeconds: Number.isFinite(durationSeconds)
              ? durationSeconds
              : 0,
          };
          return NextResponse.json({ provider: "google_routes", route });
        }
      }
    } catch {
      // Fall through to OSRM fallback
    }
  }

  // Graceful fallback when Google Routes API key is absent
  try {
    const osrmRes = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`,
      { signal: AbortSignal.timeout(5000) },
    );
    if (!osrmRes.ok) {
      return NextResponse.json(
        { error: "Routing service unavailable" },
        { status: 502 },
      );
    }
    const osrmData = (await osrmRes.json()) as {
      code: string;
      routes?: Array<{
        distance: number;
        duration: number;
        geometry: { coordinates: [number, number][] };
      }>;
    };
    const best = osrmData.routes?.[0];
    if (osrmData.code !== "Ok" || !best) {
      return NextResponse.json({ error: "No route found" }, { status: 404 });
    }
    const route: MapRoute = {
      coordinates: best.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })),
      distanceMeters: best.distance,
      durationSeconds: best.duration,
    };
    return NextResponse.json({ provider: "osrm_fallback", route });
  } catch {
    return NextResponse.json(
      { error: "Routing service request failed" },
      { status: 503 },
    );
  }
}
