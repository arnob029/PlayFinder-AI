import type { SupabaseClient } from "@supabase/supabase-js";
import { isValidSynergyFeatures } from "./features";
import { predictSynergy } from "./inference";
import { RECOMMENDATION_MODEL, RecommendationError } from "./recommendations";
import type { PlayerSynergyFeatureVector } from "@/lib/data/contracts";
import { getConnectedPlayer } from "@/lib/data/services/connected-players";
import { getPlayerActivity } from "@/lib/data/services/player-activity";
import { getAvatarUrls } from "@/lib/auth/avatars";

/** The largest string that sorts (byte-wise, "C" collation) just below `username`, so a keyset page starts exactly at it. */
function justBefore(username: string): string {
  const last = username.at(-1)!;
  const code = last.codePointAt(0)!;
  return code > 0 ? `${username.slice(0, -1)}${String.fromCodePoint(code - 1)}\u{10FFFF}` : username.slice(0, -1);
}

/**
 * Reads the real aggregate feature vector for ONE already-eligible player pair from the same secured
 * database function that powers the AI Player Recommendation list. Returns null when the selected
 * player is not an eligible candidate for this sport (for example: no shared sport profile or no
 * overlapping availability), so no score is ever produced for a pair the recommender could not compare.
 */
export async function fetchPairFeatures(client: SupabaseClient, username: string, sport: PlayerSynergyFeatureVector["sport"]) {
  const { data, error } = await client.rpc("list_player_recommendation_inputs", {
    p_after: justBefore(username), p_sport: sport, p_position: null, p_skill: null, p_district: null, p_style: null, p_limit: 1,
  });
  if (error) {
    throw new RecommendationError(["PGRST202", "42883"].includes(error.code) ? "setup_required"
      : error.code === "22023" ? (error.hint === "invalid" ? "invalid" : "profile_incomplete")
      : error.code === "42501" ? "denied" : "database");
  }
  if (!Array.isArray(data)) throw new RecommendationError("database");
  const row = data[0];
  if (!row || row.username !== username) return null;
  if (!isValidSynergyFeatures(row.features) || row.features.sport !== sport) throw new RecommendationError("database");
  return row.features as PlayerSynergyFeatureVector;
}

export async function scorePair(features: PlayerSynergyFeatureVector) {
  let result;
  try { result = await predictSynergy(features); } catch { throw new RecommendationError("model"); }
  if (result.modelVersion !== RECOMMENDATION_MODEL) throw new RecommendationError("model");
  return result;
}

export interface CompatibilityPlayerBrief {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  skillLevel: string;
  sports: string[];
  /** Position key for the requested sport (football/cricket role, or badminton format) when the profile has one. */
  position: string | null;
  /** Public sport-to-position map, so a Player's own card can show the position for whichever sport is chosen. */
  positions: Record<string, string[]>;
  district: string | null;
  xpPoints: number | null;
  level: number | null;
  matchesCompleted: number | null;
  ratingAverage: number | null;
  ratingCount: number;
}

/** Public-safe summary only: never an email, phone number or exact address. Each value is null/empty when the source has none. */
export async function getPlayerBrief(client: SupabaseClient, username: string, sport?: string): Promise<CompatibilityPlayerBrief | null> {
  const [player, activity, avatars] = await Promise.all([
    getConnectedPlayer(username).catch(() => null),
    getPlayerActivity(username, client),
    getAvatarUrls([username], client),
  ]);
  if (!player) return null;
  return {
    username: player.username, displayName: player.displayName, avatarUrl: avatars.get(username) ?? null,
    skillLevel: player.skillLevel, sports: player.preferredSports,
    position: sport ? player.sportPositions?.[sport]?.[0] ?? null : null,
    positions: player.sportPositions ?? {},
    district: player.preferredDistrict,
    xpPoints: activity?.xpPoints ?? null, level: activity?.level ?? null, matchesCompleted: activity?.matchesCompleted ?? null,
    ratingAverage: activity?.ratingAverage ?? null, ratingCount: activity?.ratingCount ?? 0,
  };
}
