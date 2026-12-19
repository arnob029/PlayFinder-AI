import type { FacilitySummary } from "./contracts";

type Rated = Pick<FacilitySummary, "name" | "slug" | "ratingAvg">;

/**
 * Highest recorded rating first. A facility without a rating is never treated as rated:
 * it follows every rated facility. Ties keep a fixed order (name, then slug) so the
 * order is identical on every render and for every page of results.
 */
export function compareByRating(a: Rated, b: Rated) {
  if (a.ratingAvg !== b.ratingAvg) {
    if (a.ratingAvg === null) return 1;
    if (b.ratingAvg === null) return -1;
    return b.ratingAvg - a.ratingAvg;
  }
  return a.name.trim().normalize("NFKC").toLowerCase().localeCompare(b.name.trim().normalize("NFKC").toLowerCase(), "en") ||
    a.slug.localeCompare(b.slug, "en");
}

export function sortByRating<T extends Rated>(facilities: readonly T[]) {
  return [...facilities].sort(compareByRating);
}
