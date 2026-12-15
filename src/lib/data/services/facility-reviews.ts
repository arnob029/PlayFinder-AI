import { getAccountSession } from "@/lib/auth/account-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { FacilityReviewRow } from "@/lib/data/contracts/facility-review";

const columns = "id,slug,name,area,district,division,display_address,description,verification_status";
const pageSize = 100;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function isReviewRow(row: unknown): row is FacilityReviewRow {
  if (!row || typeof row !== "object") return false;
  const value = row as Record<string, unknown>;
  return typeof value.id === "string" && uuid.test(value.id) &&
    typeof value.slug === "string" && value.slug.length > 0 &&
    typeof value.name === "string" && typeof value.area === "string" &&
    typeof value.district === "string" && typeof value.division === "string" && typeof value.display_address === "string" &&
    typeof value.description === "string" && value.verification_status === "pending_verification";
}

/** Request-cookie scoped. Pending facilities are never read through the public catalog. */
export async function getPendingFacilityReviews(): Promise<FacilityReviewRow[] | null> {
  try {
    const session = await getAccountSession();
    if (!session.isAuthenticated || !session.userId || session.isMockSession || session.role !== "super_admin") return null;
    const client = await createSupabaseServerClient();
    if (!client) return null;

    const facilities: FacilityReviewRow[] = [];
    const ids = new Set<string>();
    const slugs = new Set<string>();
    let total: number | undefined;
    do {
      const { data, error, count } = await client.from("facilities")
        .select(columns, { count: "exact" })
        .eq("verification_status", "pending_verification")
        .order("id")
        .range(facilities.length, facilities.length + pageSize - 1)
        .overrideTypes<FacilityReviewRow[], { merge: false }>();
      if (error || !Array.isArray(data) || !Number.isSafeInteger(count) || count === null || count < 0 ||
          (total !== undefined && total !== count) || !data.every(isReviewRow)) return null;
      total = count;
      if (data.length === 0 && facilities.length < total) return null;
      for (const row of data) {
        if (ids.has(row.id) || slugs.has(row.slug)) return null;
        ids.add(row.id);
        slugs.add(row.slug);
        // Project explicitly even if an upstream response includes extra private fields.
        facilities.push({ id: row.id, slug: row.slug, name: row.name, area: row.area, district: row.district, division: row.division,
          display_address: row.display_address, description: row.description, verification_status: row.verification_status });
      }
      if (facilities.length > total) return null;
    } while (facilities.length < total);
    return facilities;
  } catch {
    return null;
  }
}
