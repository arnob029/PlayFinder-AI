import { getAccountSession } from "@/lib/auth/account-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { FacilitySummary } from "@/lib/data/contracts";

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export interface PendingFacilityPreviewRow {
  id: string; slug: string; name: string; division: string; district: string; area: string;
  facility_type: FacilitySummary["verifiedType"]; ground_type: FacilitySummary["groundType"] | null;
  verification_status: "pending_verification" | "active" | "under_construction"; sports: string[];
  display_address?: string; business_phone?: string | null; latitude?: number | null; longitude?: number | null;
}
function valid(row: unknown): row is PendingFacilityPreviewRow {
  if (!row || typeof row !== "object") return false;
  const value = row as PendingFacilityPreviewRow;
  return uuid.test(value.id) && [value.slug,value.name,value.division,value.district,value.area].every((field) => typeof field === "string") && value.slug.length > 0 && ["commercial_turf","public_playground","other"].includes(value.facility_type) && [null,"indoor_turf","outdoor_turf"].includes(value.ground_type ?? null) && ["pending_verification","active","under_construction"].includes(value.verification_status) && Array.isArray(value.sports) && value.sports.every((sport) => typeof sport === "string");
}

/** Owner-published authenticated catalog. Moderation is independent of listing. */
export async function getPlayerFacilityListings(slug?: string): Promise<FacilitySummary[] | null> {
  const session = await getAccountSession();
  if (!session.isAuthenticated || session.isMockSession || !session.userId || !["player","super_admin"].includes(session.role)) return null;
  try {
    const client = await createSupabaseServerClient();
    if (!client) return null;
    const facilities: FacilitySummary[] = [];
    const ids = new Set<string>(), slugs = new Set<string>();
    let after: string | null = null;
    for (;;) {
      const query = { p_after: after, p_limit: 100, p_slug: slug ?? null };
      let result = await client.rpc("list_player_facility_details", query);
      // Keep the authorized 018 catalog available until the separately approved details migration is installed.
      if (["PGRST202", "42883"].includes(result.error?.code ?? "")) result = await client.rpc("list_player_facility_catalog", query);
      if (result.error || !Array.isArray(result.data) || result.data.length > 100 || !result.data.every(valid)) return null;
      const rows: PendingFacilityPreviewRow[] = result.data;
      for (const row of rows) {
        if (ids.has(row.id) || slugs.has(row.slug) || (after && row.id <= after) || (slug && row.slug !== slug)) return null;
        ids.add(row.id); slugs.add(row.slug);
        const latitude = row.latitude, longitude = row.longitude;
        facilities.push({ facilityId: row.id,slug: row.slug,name: row.name,division: row.division,district: row.district,area: row.area,verifiedType: row.facility_type,groundType: row.ground_type ?? undefined,verificationStatus: row.verification_status,sports: row.sports,ownerId: null,amenities: [],ratingAvg: null,priceFrom: null,currency: "BDT",imageUrl: null,
          ...(typeof row.display_address === "string" ? { displayAddress: row.display_address } : {}),
          ...(typeof row.business_phone === "string" || row.business_phone === null ? { businessPhone: row.business_phone } : {}),
          ...(typeof latitude === "number" && Number.isFinite(latitude) && Math.abs(latitude) <= 90 && typeof longitude === "number" && Number.isFinite(longitude) && Math.abs(longitude) <= 180 ? { verifiedCoordinates: { lat: latitude, lng: longitude } } : {}),
        });
      }
      if (rows.length < 100 || slug) break;
      after = rows.at(-1)!.id;
    }
    return facilities;
  } catch { return null; }
}

/** Compatibility export for callers using the previous safe-preview contract. */
export const getPendingFacilityPreviews = getPlayerFacilityListings;
