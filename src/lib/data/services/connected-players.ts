import type { PlayerSummary } from "@/lib/data/contracts";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ConnectedPlayer = Pick<PlayerSummary, "username" | "displayName" | "skillLevel" |
  "preferredSports" | "sportPositions" | "preferredDistrict">;
const pageSize = 25;
export const PLAYER_SKILLS = ["beginner", "intermediate", "advanced", "professional"] as const;

interface PublicPlayerRow {
  username: string;
  display_name: string;
  skill_level: ConnectedPlayer["skillLevel"];
  preferred_district: string | null;
  preferred_sports: string[];
  sport_positions: NonNullable<ConnectedPlayer["sportPositions"]>;
}

export interface ConnectedPlayerFilters {
  after?: string;
  search?: string;
  skill?: string;
  sport?: string;
  position?: string;
  district?: string;
}

function mapPlayer(row: PublicPlayerRow): ConnectedPlayer {
  if (!row || typeof row !== "object") throw new Error("Invalid public player record");
  const { username, display_name, skill_level, preferred_district, preferred_sports, sport_positions } = row;
  if (typeof username !== "string" || typeof display_name !== "string" || !PLAYER_SKILLS.includes(skill_level) ||
      (preferred_district !== null && typeof preferred_district !== "string") ||
      !Array.isArray(preferred_sports) || !preferred_sports.every((sport) => typeof sport === "string") ||
      !sport_positions || typeof sport_positions !== "object" || Array.isArray(sport_positions) ||
      !Object.values(sport_positions).every((positions) => Array.isArray(positions) && positions.every((position) => typeof position === "string"))) {
    throw new Error("Invalid public player record");
  }
  return {
    username, displayName: display_name, skillLevel: skill_level,
    preferredDistrict: preferred_district, preferredSports: preferred_sports, sportPositions: sport_positions,
  };
}

export async function listConnectedPlayers(filters: ConnectedPlayerFilters = {}) {
  const client = await createSupabaseServerClient();
  if (!client) throw new Error("Public player directory unavailable");
  const { data, error } = await client.rpc("search_community_players", {
    p_after: filters.after || null, p_search: filters.search || null, p_skill: filters.skill || null,
    p_sport: filters.sport || null, p_position: filters.position || null, p_district: filters.district || null,
    p_limit: pageSize + 1,
  })
    .overrideTypes<PublicPlayerRow[], { merge: false }>();
  if (error || !Array.isArray(data)) throw new Error("Public player directory unavailable");
  const players = data.slice(0, pageSize).map(mapPlayer);
  return { players, nextCursor: data.length > pageSize ? players.at(-1)?.username : undefined };
}

export async function getConnectedPlayer(username: string) {
  const client = await createSupabaseServerClient();
  if (!client) throw new Error("Public player profile unavailable");
  const { data, error } = await client.rpc("get_community_player", { p_username: username }).maybeSingle()
    .overrideTypes<PublicPlayerRow, { merge: false }>();
  if (error) throw new Error("Public player profile unavailable");
  return data ? mapPlayer(data) : null;
}
