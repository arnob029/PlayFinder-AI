import type { MatchDetailPublic, MatchDiscoveryFilters, ParticipantStatus } from "@/lib/data/contracts";
import { getAccountSession } from "@/lib/auth/account-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const publicStatuses = ["Open", "Recruiting", "Full", "Ready"] as const;
const matchColumns = "id,sport_id,area,district,starts_at,ends_at,required_players,skill_level,status";
const sportColumns = "id,slug";
const pageSize = 24;

type CoarseMatch = Pick<MatchDetailPublic, "matchId" | "generalLocation" | "startsAt" | "endsAt" |
  "status" | "requiredPlayers" | "skillLevel"> & { sport: SportRow | null };

interface SportRow {
  id: string;
  slug: string;
}

interface MatchRow {
  id: string;
  sport_id: string;
  area: string | null;
  district: string | null;
  starts_at: string;
  ends_at: string;
  required_players: number;
  skill_level: CoarseMatch["skillLevel"];
  status: CoarseMatch["status"];
}

type ParticipationStatus = Extract<ParticipantStatus, "Invited" | "Joined" | "Confirmed">;
interface JoinRequest {
  username: string;
  display_name: string;
}
export interface MatchEditDetails {
  revision: string;
  starts_at: string;
  ends_at: string;
  required_players: number;
  skill: string;
  exact_venue: string | null;
  instructions: string | null;
}
type ConnectedMatchDetail = CoarseMatch & (
  | { accessTier: 1 }
  | { accessTier: 2; participantStatus: ParticipationStatus | null; venueUnavailable: boolean; canRequest?: boolean; canLeave?: boolean }
  | { accessTier: 3; participantStatus: ParticipationStatus | null; exactVenueDetails: string | null; meetingInstructions: string | null;
      joinRequests: JoinRequest[] | null; requestListUnavailable: boolean; canLeave: boolean; canConfirm: boolean;
      edit?: MatchEditDetails | null; editUnavailable?: boolean }
);

function mapMatch(row: MatchRow, sport?: SportRow): CoarseMatch {
  return {
    matchId: row.id,
    sport: sport ? { id: sport.id, slug: sport.slug } : null,
    generalLocation: [...new Set([row.area, row.district].filter(Boolean))].join(", "),
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    requiredPlayers: row.required_players,
    skillLevel: row.skill_level,
    status: row.status,
  };
}

export async function listCommunityMatchSports() {
  const client = await createSupabaseServerClient();
  if (!client) throw new Error("Public sports unavailable");
  const { data, error } = await client.from("sports").select(sportColumns).order("slug")
    .overrideTypes<SportRow[], { merge: false }>();
  if (error || !Array.isArray(data)) throw new Error("Public sports unavailable");
  return data;
}

export async function listConnectedMatches({ sport, skillLevel, area }: MatchDiscoveryFilters, page: number) {
  const client = await createSupabaseServerClient();
  if (!client) throw new Error("Public matches unavailable");
  const { data: sports, error: sportError } = await client.from("sports").select(sportColumns).order("slug")
    .overrideTypes<SportRow[], { merge: false }>();
  if (sportError || !Array.isArray(sports)) throw new Error("Public sports unavailable");
  const sportId = sports.find((item) => item.slug === sport)?.id;
  if ((sport && !sportId) || area?.includes("*")) return { matches: [], sports, hasMore: false };
  const offset = (page - 1) * pageSize;
  let query = client.from("matches").select(matchColumns).in("status", publicStatuses)
    .gt("starts_at", new Date().toISOString()).order("starts_at").order("id").range(offset, offset + pageSize);
  if (sportId) query = query.eq("sport_id", sportId);
  if (skillLevel && skillLevel !== "any") query = query.eq("skill_level", skillLevel);
  if (area) query = query.ilike("area", `%${area.replace(/[\\%_]/g, "\\$&")}%`);
  const { data, error } = await query.overrideTypes<MatchRow[], { merge: false }>();
  if (error || !Array.isArray(data)) throw new Error("Public matches unavailable");
  const sportsById = new Map(sports.map((item) => [item.id, item]));
  return {
    matches: data.slice(0, pageSize).map((row) => mapMatch(row, sportsById.get(row.sport_id))),
    sports,
    hasMore: data.length > pageSize,
  };
}

/** Current and upcoming accessible matches; no private venue fields are selected. */
export async function listPlayerDashboardMatches() {
  const session = await getAccountSession();
  if (!session.isAuthenticated || !session.userId || session.isMockSession || session.role !== "player") return null;
  try {
    const client = await createSupabaseServerClient();
    if (!client) return null;
    const [sportResult, matchResult] = await Promise.all([
      client.from("sports").select(sportColumns).order("slug").overrideTypes<SportRow[], { merge: false }>(),
      client.from("matches").select(matchColumns).in("status", publicStatuses)
        .gt("ends_at", new Date().toISOString()).order("starts_at").order("id").limit(6)
        .overrideTypes<MatchRow[], { merge: false }>(),
    ]);
    if (sportResult.error || matchResult.error || !Array.isArray(sportResult.data) || !Array.isArray(matchResult.data)) return null;
    const sports = new Map(sportResult.data.map((sport) => [sport.id, sport]));
    return matchResult.data.map((row) => mapMatch(row, sports.get(row.sport_id)));
  } catch { return null; }
}

export async function getConnectedMatch(matchId: string): Promise<ConnectedMatchDetail | null> {
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(matchId)) return null;
  const client = await createSupabaseServerClient();
  if (!client) throw new Error("Match details unavailable");
  const session = await getAccountSession();
  const authenticated = session.isAuthenticated && !!session.userId && !session.isMockSession;
  const { data, error } = authenticated
    ? await client.rpc("get_match_participation_summary", { p_match_id: matchId }).maybeSingle()
      .overrideTypes<MatchRow & { viewer_participant_status: ParticipationStatus | null }, { merge: false }>()
    : await client.from("matches").select(matchColumns).eq("id", matchId).maybeSingle()
      .overrideTypes<MatchRow, { merge: false }>();
  if (error) throw new Error("Match details unavailable");
  if (!data) return null;
  const { data: sport, error: sportError } = await client.from("sports").select(sportColumns)
    .eq("id", data.sport_id).maybeSingle().overrideTypes<SportRow, { merge: false }>();
  if (sportError) throw new Error("Match sport unavailable");
  const match = mapMatch(data, sport ?? undefined);
  if (!authenticated) return { ...match, accessTier: 1 };

  const viewerStatus = "viewer_participant_status" in data ? data.viewer_participant_status : null;
  const participantStatus = viewerStatus === "Invited" || viewerStatus === "Joined" || viewerStatus === "Confirmed"
    ? viewerStatus : null;
  if (session.role !== "player") return { ...match, accessTier: 2, participantStatus, venueUnavailable: false };

  // The RPC grants venue access only to confirmed participants or the organizer.
  const { data: venue, error: venueError } = await client.rpc("get_match_tier3_details", { p_match_id: matchId })
    .maybeSingle().overrideTypes<{ match_id: string; exact_venue_details: string | null; meeting_instructions: string | null }, { merge: false }>();
  if (venueError || venue?.match_id !== data.id) {
    const upcoming = Date.parse(match.startsAt) > Date.now();
    return {
      ...match, accessTier: 2, participantStatus, venueUnavailable: venueError?.code !== "42501",
      canRequest: venueError?.code === "42501" && !participantStatus && upcoming && ["Open", "Recruiting"].includes(match.status),
      canLeave: participantStatus === "Joined" && upcoming && publicStatuses.some((status) => status === match.status),
    };
  }
  const { data: requests, error: requestsError } = await client.rpc("list_community_join_requests", { p_match_id: matchId })
    .overrideTypes<JoinRequest[], { merge: false }>();
  const upcoming = Date.parse(match.startsAt) > Date.now();
  const validRequests = !requestsError && Array.isArray(requests) && requests.every((request) => request &&
    typeof request.username === "string" && typeof request.display_name === "string");
  const editable = validRequests && upcoming && publicStatuses.some((status) => status === match.status);
  const edit = editable ? await client.rpc("get_my_community_match_edit", { p_match_id: matchId })
    .maybeSingle().overrideTypes<MatchEditDetails, { merge: false }>() : undefined;
  return {
    ...match,
    accessTier: 3,
    participantStatus,
    exactVenueDetails: venue.exact_venue_details,
    meetingInstructions: venue.meeting_instructions,
    joinRequests: validRequests ? requests.map(({ username, display_name }) => ({ username, display_name })) : null,
    requestListUnavailable: !validRequests && requestsError?.code !== "42501",
    canConfirm: validRequests && upcoming && ["Open", "Recruiting"].includes(match.status),
    canLeave: participantStatus === "Confirmed" && requestsError?.code === "42501" && upcoming
      && publicStatuses.some((status) => status === match.status),
    ...(edit ? { edit: edit.error ? null : edit.data, editUnavailable: !!edit.error } : {}),
  };
}
