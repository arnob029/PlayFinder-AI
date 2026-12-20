import type { SupabaseClient } from "@supabase/supabase-js";
import type { PlayerRatingSummary } from "./player-activity-format";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface PlayerActivity {
  xpPoints: number;
  level: number;
  xpIntoLevel: number;
  matchesCompleted: number;
  ratingCount: number;
  ratingAverage: number | null;
  ratingDimensions: Record<"teamwork" | "punctuality" | "sportsmanship" | "communication" | "reliability", number> | null;
  recentMatches: { sport: string; title: string | null; district: string; playedOn: string }[];
  recentReviews: { reviewerName: string; reviewerUsername: string | null; rating: number; comment: string | null; reviewedOn: string; sport: string }[];
}

const DIMENSIONS = ["teamwork", "punctuality", "sportsmanship", "communication", "reliability"] as const;
const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isString = (value: unknown): value is string => typeof value === "string";

/** Validates the public-safe activity summary; anything unexpected is rejected instead of displayed. */
export function parsePlayerActivity(value: unknown): PlayerActivity | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (![v.xp_points, v.level, v.xp_into_level, v.matches_completed, v.rating_count].every(isNumber)) return null;
  if (v.rating_average !== null && !isNumber(v.rating_average)) return null;
  const dimensions = v.rating_dimensions;
  if (dimensions !== null && (typeof dimensions !== "object" || !DIMENSIONS.every((key) => isNumber((dimensions as Record<string, unknown>)[key])))) return null;
  if (!Array.isArray(v.recent_matches) || !Array.isArray(v.recent_reviews)) return null;
  const recentMatches = v.recent_matches.map((row) => {
    const r = row as Record<string, unknown>;
    return isString(r?.sport) && isString(r.district) && isString(r.played_on) && (r.title === null || isString(r.title))
      ? { sport: r.sport, title: r.title as string | null, district: r.district, playedOn: r.played_on } : null;
  });
  const recentReviews = v.recent_reviews.map((row) => {
    const r = row as Record<string, unknown>;
    return isString(r?.reviewer_name) && isNumber(r.rating) && isString(r.reviewed_on) && isString(r.sport) &&
      (r.comment === null || isString(r.comment)) && (r.reviewer_username === null || isString(r.reviewer_username))
      ? { reviewerName: r.reviewer_name, reviewerUsername: r.reviewer_username as string | null, rating: r.rating, comment: r.comment as string | null, reviewedOn: r.reviewed_on, sport: r.sport } : null;
  });
  if (recentMatches.includes(null) || recentReviews.includes(null)) return null;
  return {
    xpPoints: v.xp_points as number, level: v.level as number, xpIntoLevel: v.xp_into_level as number,
    matchesCompleted: v.matches_completed as number, ratingCount: v.rating_count as number,
    ratingAverage: v.rating_average as number | null,
    ratingDimensions: dimensions as PlayerActivity["ratingDimensions"],
    recentMatches: recentMatches as NonNullable<(typeof recentMatches)[number]>[],
    recentReviews: recentReviews as NonNullable<(typeof recentReviews)[number]>[],
  };
}

/** Returns null when the summary is unavailable (service missing or error), so the page keeps its existing fallback. */
export async function getPlayerActivity(username: string, existingClient?: SupabaseClient | null): Promise<PlayerActivity | null> {
  const client = existingClient ?? await createSupabaseServerClient();
  if (!client) return null;
  const { data, error } = await client.rpc("get_community_player_activity", { p_username: username });
  if (error) return null;
  return parsePlayerActivity(data);
}

/** Rating shown on listing cards. Derived from the same activity summary as the profile page, never calculated separately. */
export type { PlayerRatingSummary } from "./player-activity-format";

export function summarizeRating(activity: PlayerActivity | null): PlayerRatingSummary | null {
  return activity ? { average: activity.ratingAverage, count: activity.ratingCount } : null;
}

/** Ratings for a page of listed Players, using the profile page's own RPC. A Player whose summary cannot be loaded is simply absent from the map. */
export async function getPlayerRatingSummaries(usernames: string[], existingClient?: SupabaseClient | null): Promise<Map<string, PlayerRatingSummary>> {
  const result = new Map<string, PlayerRatingSummary>();
  const client = existingClient ?? await createSupabaseServerClient();
  if (!client) return result;
  const unique = [...new Set(usernames)];
  for (let offset = 0; offset < unique.length; offset += 10) {
    await Promise.all(unique.slice(offset, offset + 10).map(async (username) => {
      const summary = summarizeRating(await getPlayerActivity(username, client).catch(() => null));
      if (summary) result.set(username, summary);
    }));
  }
  return result;
}
