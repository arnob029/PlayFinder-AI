import { NextResponse } from "next/server";
import { requireApiAccount } from "@/lib/auth/api-account";
import { getPublicFacilityCatalog } from "@/lib/data/services/public-facilities";

interface GooglePlacesResponse {
  places?: Array<{
    id: string;
    displayName?: { text?: string };
    formattedAddress?: string;
    location?: { latitude: number; longitude: number };
  }>;
}

/**
 * Places API (New) server-side endpoint.
 * - Uses GOOGLE_MAPS_SERVER_API_KEY (never exposed to browser).
 * - Uses strict FieldMask for quota optimization.
 * - Filters duplicates against PlayFinder owner-managed facilities so Places
 *   data never overwrites verified slots, prices, or owner info.
 */
export async function GET(request: Request) {
  const denied = await requireApiAccount();
  if (denied) return denied;
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim();

  if (!query || query.length < 2 || query.length > 120) {
    return NextResponse.json(
      { error: "Query parameter 'q' must be 2–120 characters." },
      { status: 400 },
    );
  }

  const serverKey = process.env.GOOGLE_MAPS_SERVER_API_KEY;
  if (!serverKey) {
    return NextResponse.json({
      configured: false,
      attribution: "Google Places API (New) requires GOOGLE_MAPS_SERVER_API_KEY",
      places: [],
    });
  }

  try {
    const response = await fetch(
      "https://places.googleapis.com/v1/places:searchText",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": serverKey,
          "X-Goog-FieldMask":
            "places.id,places.displayName,places.formattedAddress,places.location",
        },
        body: JSON.stringify({
          textQuery: `${query} sports turf Bangladesh`,
          maxResultCount: 5,
          regionCode: "BD",
        }),
        signal: AbortSignal.timeout(5000),
      },
    );

    if (!response.ok) {
      return NextResponse.json(
        {
          configured: true,
          places: [],
          error: "Google Places API request failed.",
        },
        { status: 502 },
      );
    }

    const data = (await response.json()) as GooglePlacesResponse;
    const { facilities } = await getPublicFacilityCatalog();
    const knownNames = new Set(facilities.map((facility) => facility.name.trim().toLowerCase()));

    const places = (data.places ?? [])
      .filter((p) => {
        const name = p.displayName?.text?.trim().toLowerCase();
        return Boolean(name) && !knownNames.has(name!);
      })
      .map((p) => ({
        placeId: p.id,
        name: p.displayName?.text ?? "External Sports Place",
        formattedAddress: p.formattedAddress ?? "",
        coordinates: p.location
          ? { lat: p.location.latitude, lng: p.location.longitude }
          : null,
        source: "google_places" as const,
        // Never fabricate PlayFinder prices/slots from Places API
        playfinderVerifiedBookingAvailable: false,
      }));

    return NextResponse.json({
      configured: true,
      attribution: "Powered by Google",
      places,
    });
  } catch {
    return NextResponse.json(
      {
        configured: true,
        places: [],
        error: "Google Places service temporarily unavailable.",
      },
      { status: 503 },
    );
  }
}
