import type { DiscoverFilters, FacilitySummary } from "./contracts";

const normalize = (value: string) => value.trim().normalize("NFKC").toLowerCase();

/** Deterministic preference matching, independent of the Player synergy model.
 * Each selected criterion has equal weight; missing database values never match.
 * Rank the complete catalog before any consumer slices it for pagination.
 */
export function rankFacilities(facilities: readonly FacilitySummary[], preferences: DiscoverFilters) {
  const tests: Array<(facility: FacilitySummary) => boolean> = [];
  const equal = (a: string | undefined, b: string) => Boolean(a && normalize(a) === normalize(b));
  if (preferences.sport) tests.push((f) => f.sports.some((s) => equal(s, preferences.sport!)));
  for (const field of ["division", "district", "area"] as const) {
    const value = preferences[field];
    if (value?.trim()) tests.push((f) => equal(f[field], value));
  }
  if (preferences.groundType) tests.push((f) => f.groundType === preferences.groundType);
  if (preferences.facilityType) tests.push((f) => f.verifiedType === preferences.facilityType);
  if (preferences.priceMin !== undefined || preferences.priceMax !== undefined) {
    tests.push((f) => f.priceFrom !== null &&
      (preferences.priceMin === undefined || f.priceFrom >= preferences.priceMin) &&
      (preferences.priceMax === undefined || f.priceFrom <= preferences.priceMax));
  }
  if (preferences.ratingMin !== undefined) tests.push((f) => f.ratingAvg !== null && f.ratingAvg >= preferences.ratingMin!);
  for (const amenity of new Set((preferences.amenities ?? []).map(normalize))) {
    tests.push((f) => f.amenities.some((a) => normalize(a) === amenity));
  }
  return facilities.map((facility) => ({ facility, matched: tests.filter((test) => test(facility)).length, total: tests.length }))
    .sort((a, b) => b.matched - a.matched ||
      normalize(a.facility.name).localeCompare(normalize(b.facility.name), "en") ||
      a.facility.slug.localeCompare(b.facility.slug, "en") ||
      a.facility.facilityId.localeCompare(b.facility.facilityId, "en"))
    .map((result, index) => ({ ...result, rank: index + 1 }));
}
