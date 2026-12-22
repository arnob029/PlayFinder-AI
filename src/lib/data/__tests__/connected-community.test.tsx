import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConnectedPlayerDirectory, ConnectedPlayerProfile } from "@/components/player/ConnectedPlayers";
import { ConnectedMatchCreation, ConnectedMatchDetails } from "@/components/matches/ConnectedMatches";
import { getConnectedMatch, listConnectedMatches } from "@/lib/data/services/connected-matches";
import { getConnectedPlayer, listConnectedPlayers } from "@/lib/data/services/connected-players";
import { changeCommunityParticipation, createCommunityMatch } from "@/lib/data/services/community-match-actions";

const { from, rpc, client, session } = vi.hoisted(() => ({
  from: vi.fn(), rpc: vi.fn(), client: vi.fn(), session: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: client }));
vi.mock("@/lib/auth/avatars", () => ({ getAvatarUrls: async () => new Map() }));
vi.mock("@/lib/auth/account-session", () => ({ getAccountSession: session, readAccountSession: session }));
vi.mock("next/navigation", async (importOriginal) => ({ ...(await importOriginal<typeof import("next/navigation")>()), useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next-intl/server", () => ({ getTranslations: () => Object.assign((key: string) => key, { has: () => true }) }));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));

const matchId = "12345678-1234-4234-8234-123456789abc";
const coarse = {
  id: matchId, sport_id: "sport-id", area: "Dhanmondi", district: "Dhaka",
  starts_at: "2099-04-08T12:00:00Z", ends_at: "2099-04-08T14:00:00Z",
  required_players: 10, skill_level: "beginner", status: "Open",
  exact_venue_details: "Undeclared private field",
};
const sport = { id: "sport-id", slug: "football" };
const guest = { isAuthenticated: false, role: "guest", isMockSession: false };
const player = { isAuthenticated: true, role: "player", userId: "signed-in", isMockSession: false };

function query(data: unknown, error: { code: string } | null = null) {
  const response = {
    overrideTypes: vi.fn().mockResolvedValue({ data, error }),
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    gt: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
    ilike: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockReturnThis(),
  };
  return response;
}

beforeEach(() => {
  vi.resetAllMocks();
  client.mockResolvedValue({ from, rpc });
  session.mockResolvedValue(guest);
  from.mockImplementation((table: string) => query(table === "matches" ? coarse : sport));
});

describe("Connected Player directory", () => {
  const players = [
    { username: "first_player", display_name: "First Player", skill_level: "beginner", preferred_district: "Dhaka",
      preferred_sports: ["cricket", "football"], sport_positions: { cricket: ["bowler"], football: ["defender"] }, private_phone: "private-phone" },
    { username: "second_player", display_name: "Second Player", skill_level: "advanced", preferred_district: null,
      preferred_sports: [], sport_positions: {} },
  ];

  it("uses the approved RPC and strips unprojected fields", async () => {
    rpc.mockReturnValue(query(players));
    const result = await listConnectedPlayers();
    expect(result.players[0]).toEqual({
      username: "first_player", displayName: "First Player", skillLevel: "beginner", preferredDistrict: "Dhaka",
      preferredSports: ["cricket", "football"], sportPositions: { cricket: ["bowler"], football: ["defender"] },
    });
    expect(rpc).toHaveBeenCalledWith("search_community_players", {
      p_after: null, p_search: null, p_skill: null, p_sport: null, p_position: null, p_district: null, p_limit: 26,
    });
    expect(from).not.toHaveBeenCalled();
  });

  it("filters by name and skill and links the real profile", async () => {
    rpc.mockImplementation((name: string) => name === "search_community_players" ? query(players.slice(0, 1)) : name === "get_community_player" ? query(players[0]) : Promise.resolve({ data: null, error: null }));
    render(await ConnectedPlayerDirectory({ locale: "bn", searchParams: Promise.resolve({ search: "@first", skillLevel: "beginner" }) }));
    expect(screen.getByRole("link", { name: "First Player" })).toHaveAttribute("href", "/bn/players/first_player");
    expect(screen.queryByText("Second Player")).not.toBeInTheDocument();
    expect(screen.queryByText("private-phone")).not.toBeInTheDocument();
    render(await ConnectedPlayerProfile({ locale: "bn", username: "FIRST_PLAYER" }));
    expect(screen.getByRole("heading", { name: "First Player", level: 1 })).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith("get_community_player", { p_username: "FIRST_PLAYER" });
  });

  it("renders an unavailable alert instead of falling back to fixture data", async () => {
    rpc.mockReturnValue(query(null, { code: "PGRST202" }));
    render(await ConnectedPlayerDirectory({ locale: "en", searchParams: Promise.resolve({}) }));
    expect(screen.getByRole("alert")).toHaveTextContent("discovery.error");
    expect(screen.queryByText("discovery.empty")).not.toBeInTheDocument();
  });

  it.each([null, { preferred_sports: null }, { sport_positions: [] },
    { sport_positions: { football: null } }, { preferred_district: {} }])(
    "rejects malformed public projections without a fixture fallback: %j", async (invalid) => {
      rpc.mockReturnValue(query([invalid === null ? null : { ...players[0], ...invalid }]));
      render(await ConnectedPlayerDirectory({ locale: "en", searchParams: Promise.resolve({}) }));
      expect(screen.getByRole("alert")).toHaveTextContent("discovery.error");
      expect(screen.queryByText("First Player")).not.toBeInTheDocument();
    },
  );

  it("shows an empty directory and distinguishes lookup misses from failures", async () => {
    rpc.mockReturnValueOnce(query([]));
    render(await ConnectedPlayerDirectory({ locale: "en", searchParams: Promise.resolve({}) }));
    expect(screen.getByText("design.no_eligible")).toBeInTheDocument();
    rpc.mockReturnValueOnce(query(null));
    expect(await getConnectedPlayer("unlisted")).toBeNull();
    rpc.mockReturnValueOnce(query(null, { code: "PGRST202" }));
    await expect(listConnectedPlayers()).rejects.toThrow("Public player directory unavailable");
  });

  it("uses a cursor and a dedicated lookup beyond the first 100 players", async () => {
    rpc.mockReturnValueOnce(query(Array.from({ length: 26 }, (_, index) => ({
      ...players[0], username: `player_${101 + index}`,
    })))).mockReturnValueOnce(query({ ...players[0], username: "player_141" }));
    const page = await listConnectedPlayers({ after: "player_100", sport: "football", position: "defender", district: "dhaka" });
    expect(page.players).toHaveLength(25);
    expect(page.nextCursor).toBe("player_125");
    expect(rpc).toHaveBeenLastCalledWith("search_community_players", expect.objectContaining({
      p_after: "player_100", p_sport: "football", p_position: "defender", p_district: "dhaka",
    }));
    expect((await getConnectedPlayer("player_141"))?.username).toBe("player_141");
  });
});

describe("Connected Matches authorization", () => {
  it("applies filters to the approved public projection and requests a paging sentinel", async () => {
    const rows = query(Array.from({ length: 25 }, (_, i) => ({ ...coarse, id: String(i) })));
    const sports = query([sport]);
    from.mockImplementation((table: string) => table === "matches" ? rows : sports);
    const result = await listConnectedMatches({ area: "Dhanmondi", sport: "football", skillLevel: "beginner" }, 2);
    expect(result.matches).toHaveLength(24);
    expect(result.hasMore).toBe(true);
    expect(rows.range).toHaveBeenCalledWith(24, 48);
    expect(rows.in).toHaveBeenCalledWith("status", ["Open", "Recruiting", "Full", "Ready"]);
    expect(rows.gt).toHaveBeenCalledWith("starts_at", expect.any(String));
    expect(rows.eq.mock.calls).toEqual([["sport_id", sport.id], ["skill_level", "beginner"]]);
    expect(rows.ilike).toHaveBeenCalledWith("area", "%Dhanmondi%");
    expect(sports.select).toHaveBeenCalledExactlyOnceWith("id,slug");
    expect(result.matches[0]).not.toHaveProperty("exact_venue_details");
  });

  it.each([guest, { ...player, role: "owner" }, { ...player, isMockSession: true }])
  ("keeps guests, other roles, and mock sessions outside the private RPC", async (viewer) => {
    session.mockResolvedValue(viewer);
    rpc.mockReturnValue(query({ ...coarse, viewer_participant_status: null }));
    const detail = await getConnectedMatch(matchId);
    expect(detail?.accessTier).toBe(viewer.role === "owner" ? 2 : 1);
    expect(detail).not.toHaveProperty("exactVenueDetails");
    expect(rpc).not.toHaveBeenCalledWith("get_match_tier3_details", expect.anything());
  });

  it.each(["Invited", "Joined", null])("keeps private venue out of a denied Player response (%s)", async (status) => {
    session.mockResolvedValue(player);
    rpc.mockReturnValueOnce(query({ ...coarse, viewer_participant_status: status }))
      .mockReturnValueOnce(query(null, { code: "42501" }));
    render(await ConnectedMatchDetails({ locale: "en", matchId }));
    expect(screen.getByText("connected.venue_restricted")).toBeInTheDocument();
    expect(screen.queryByText("Undeclared private field")).not.toBeInTheDocument();
  });

  it.each(["Confirmed", null])("renders venue only after the Tier 3 RPC grants access (%s)", async (status) => {
    session.mockResolvedValue(player);
    rpc.mockReturnValueOnce(query({ ...coarse, viewer_participant_status: status }))
      .mockReturnValueOnce(query({ match_id: matchId, exact_venue_details: "Approved venue", meeting_instructions: "Gate A", booking_id: "private-booking" }))
      .mockReturnValueOnce(status ? query(null, { code: "42501" }) : query([{ username: "pending", display_name: "Pending", email: "private" }]))
      .mockReturnValueOnce(query(null));
    const detail = await getConnectedMatch(matchId);
    expect(detail).toMatchObject({ accessTier: 3, exactVenueDetails: "Approved venue", meetingInstructions: "Gate A" });
    expect(detail).not.toHaveProperty("booking_id");
    expect(detail).toMatchObject({ canLeave: !!status, joinRequests: status ? null : [{ username: "pending", display_name: "Pending" }] });
    if (status) expect(rpc).not.toHaveBeenCalledWith("get_my_community_match_edit", expect.anything());
    else expect(rpc).toHaveBeenCalledWith("get_my_community_match_edit", { p_match_id: matchId });
  });

  it("fails closed on mismatched venue records and invalid IDs", async () => {
    session.mockResolvedValue(player);
    rpc.mockReturnValueOnce(query({ ...coarse, viewer_participant_status: "Confirmed" }))
      .mockReturnValueOnce(query({ match_id: "different-match", exact_venue_details: "Wrong venue" }));
    expect(await getConnectedMatch(matchId)).toMatchObject({ accessTier: 2, venueUnavailable: true });
    await expect(getConnectedMatch("mock-match-open")).resolves.toBeNull();
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it.each([null, {}, [null], [{ username: "pending" }]])(
    "does not enable organizer actions for malformed join requests: %j", async (requests) => {
      session.mockResolvedValue(player);
      rpc.mockReturnValueOnce(query({ ...coarse, viewer_participant_status: null }))
        .mockReturnValueOnce(query({ match_id: matchId, exact_venue_details: "Approved venue", meeting_instructions: null }))
        .mockReturnValueOnce(query(requests));
      expect(await getConnectedMatch(matchId)).toMatchObject({
        accessTier: 3, joinRequests: null, requestListUnavailable: true, canConfirm: false,
      });
      expect(rpc).not.toHaveBeenCalledWith("get_my_community_match_edit", expect.anything());
    },
  );

  it("shows connected guests the sign-in prompt and makes no write call", async () => {
    render(await ConnectedMatchCreation({ locale: "en" }));
    expect(screen.getByText("create.login_required")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(rpc).not.toHaveBeenCalled();
    expect(from).not.toHaveBeenCalled();
  });

  it("renders a creation form for a connected Player without writing during render", async () => {
    session.mockResolvedValue(player);
    const sports = query([sport]);
    from.mockReturnValue(sports);
    render(await ConnectedMatchCreation({ locale: "en" }));
    expect(screen.getByRole("button", { name: "create.submit_button" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "sport.football" })).toHaveValue("football");
    expect(sports.select).toHaveBeenCalledExactlyOnceWith("id,slug");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("denies authenticated non-Players and rejects invalid mutation parameters", async () => {
    session.mockResolvedValue({ ...player, role: "owner" });
    const form = new FormData();
    form.set("action", "request_join");
    expect(await changeCommunityParticipation("en", matchId, "idle", form)).toBe("denied");
    expect(await createCommunityMatch("en", "idle", new FormData())).toBe("invalid");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("binds participation to the connected RPC and maps an authorization denial", async () => {
    session.mockResolvedValue(player);
    rpc.mockResolvedValueOnce({ data: "Joined", error: null }).mockResolvedValueOnce({ data: null, error: { code: "42501" } });
    const form = new FormData();
    form.set("action", "request_join");
    expect(await changeCommunityParticipation("bn", matchId, "idle", form)).toBe("saved");
    expect(rpc).toHaveBeenCalledWith("change_community_participation", {
      p_match_id: matchId, p_action: "request_join", p_username: null,
    });
    expect(await changeCommunityParticipation("bn", matchId, "idle", form)).toBe("denied");
  });
});
