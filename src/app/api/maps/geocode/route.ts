import { NextResponse } from "next/server";

/**
 * Google Geocoding API server-side endpoint.
 * Supports address -> coordinates (`address=...`) and coordinates -> address (`lat=...&lng=...`).
 * Does not persist/cache restricted Google Maps data.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const address = searchParams.get("address")?.trim();
  const latRaw = searchParams.get("lat");
  const lngRaw = searchParams.get("lng");

  const hasAddress = Boolean(address && address.length >= 2 && address.length <= 200);
  const lat = latRaw !== null ? Number(latRaw) : Number.NaN;
  const lng = lngRaw !== null ? Number(lngRaw) : Number.NaN;
  const hasLatLng =
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180;

  if (!hasAddress && !hasLatLng) {
    return NextResponse.json(
      {
        error:
          "Provide a valid 'address' (2–200 chars) or valid 'lat' and 'lng' coordinates.",
      },
      { status: 400 },
    );
  }

  const serverKey = process.env.GOOGLE_MAPS_SERVER_API_KEY;
  if (!serverKey) {
    return NextResponse.json({
      configured: false,
      message: "Google Geocoding API requires GOOGLE_MAPS_SERVER_API_KEY.",
      result: null,
    });
  }

  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  if (hasAddress && address) {
    url.searchParams.set("address", `${address}, Bangladesh`);
  } else {
    url.searchParams.set("latlng", `${lat},${lng}`);
  }
  url.searchParams.set("key", serverKey);

  try {
    const response = await fetch(url.toString(), {
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      return NextResponse.json(
        { configured: true, result: null, error: "Geocoding request failed." },
        { status: 502 },
      );
    }

    const data = (await response.json()) as {
      status: string;
      results?: Array<{
        formatted_address: string;
        geometry: { location: { lat: number; lng: number } };
      }>;
    };

    const first = data.results?.[0];
    if (data.status !== "OK" || !first) {
      return NextResponse.json({
        configured: true,
        result: null,
        status: data.status,
      });
    }

    return NextResponse.json({
      configured: true,
      result: {
        formattedAddress: first.formatted_address,
        coordinates: first.geometry.location,
      },
    });
  } catch {
    return NextResponse.json(
      {
        configured: true,
        result: null,
        error: "Geocoding service temporarily unavailable.",
      },
      { status: 503 },
    );
  }
}
