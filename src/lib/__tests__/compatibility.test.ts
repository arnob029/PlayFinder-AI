import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildFactors, COMPAT_PURPOSES, isCompatPurpose, purposeView } from "@/lib/ai/compatibility-factors";
import { fetchPairFeatures } from "@/lib/ai/compatibility";
import { POST } from "@/app/api/ai/compatibility/route";
import { RECOMMENDATION_MODEL } from "@/lib/ai/recommendations";
import type { PlayerSynergyFeatureVector } from "@/lib/data/contracts";

const { predict, rpc, session, connect, player, activity, avatars } = vi.hoisted(() => ({
  predict: vi.fn(), rpc: vi.fn(), session: vi.fn(), connect: vi.fn(), player: vi.fn(), activity: vi.fn(), avatars: vi.fn(),
}));
vi.mock("@/lib/ai/inference", () => ({ predictSynergy: predict }));
vi.mock("@/lib/auth/account-session", () => ({ getAccountSession: session }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: connect }));
vi.mock("@/lib/data/services/connected-players", () => ({ getConnectedPlayer: player, PLAYER_SKILLS: ["beginner", "intermediate", "advanced", "professional"] }));
vi.mock("@/lib/data/services/player-activity", () => ({ getPlayerActivity: activity, getPlayerRatingSummaries: vi.fn() }));
vi.mock("@/lib/auth/avatars", () => ({ getAvatarUrls: avatars }));

const client = { rpc } as unknown as SupabaseClient;
const features: PlayerSynergyFeatureVector = {
  sport: "football", position_pair: "defender__forward", skill_gap: 1, experience_gap_years: 2, availability_overlap_ratio: 0.5,
  distance_km: 6.5, previous_shared_matches: 0, prior_teamwork_rating: null, average_reliability_score: 0.9, playing_style_pair: "attacking__balanced",
};
const request = (body: unknown) => new Request("https://playfinder.example.test/api/ai/compatibility", { method: "POST", body: JSON.stringify(body) });
const brief = (name: string) => ({
  username: name, displayName: name.toUpperCase(), skillLevel: "intermediate", preferredSports: ["football"], preferredDistrict: "Dhaka",
  sportPositions: { football: ["midfielder"] },
});

beforeEach(() => {
  vi.resetAllMocks();
  session.mockResolvedValue({ isAuthenticated: true, isMockSession: false, role: "player", username: "viewer_one" });
  connect.mockResolvedValue(client);
  rpc.mockResolvedValue({ data: [{ username: "partner_two", features }], error: null });
  predict.mockResolvedValue({ score: 61, modelVersion: RECOMMENDATION_MODEL });
  player.mockImplementation(async (name: string) => brief(name));
  activity.mockResolvedValue({ xpPoints: 120, level: 1, matchesCompleted: 3, ratingAverage: 4.5, ratingCount: 2 });
  avatars.mockResolvedValue(new Map());
});

describe("sport-specific purposes", () => {
  it("offers exactly the requested options per sport and rejects options from another sport", () => {
    expect(COMPAT_PURPOSES.football).toEqual(["team_combination", "regular_teammate", "practice_partner"]);
    expect(COMPAT_PURPOSES.cricket).toEqual(["batting_partnership", "bowling_combination", "overall_team"]);
    expect(COMPAT_PURPOSES.badminton).toEqual(["doubles_partnership", "practice_partner", "practice_opponent"]);
    expect(isCompatPurpose("football", "batting_partnership")).toBe(false);
    expect(isCompatPurpose("cricket", "doubles_partnership")).toBe(false);
    expect(isCompatPurpose("badminton", "doubles_partnership")).toBe(true);
  });
});

describe("explanations only describe real model features", () => {
  it("never treats the same role as a challenge and never invents history", () => {
    const view = purposeView({ ...features, position_pair: "forward__forward" }, "team_combination");
    expect(view.challenges.map((f) => f.key)).not.toContain("position");
    expect(view.factors.find((f) => f.key === "position")?.values.same).toBe(true);
    const history = view.factors.find((f) => f.key === "history")!;
    expect(history.status).toBe("unavailable");
    expect(history.values).toEqual({ matches: 0, teamwork: null });
    expect(view.unavailable.map((f) => f.key)).toEqual(["history"]);
  });
  it("reports recorded shared matches and teamwork only when the database supplied them", () => {
    const history = buildFactors({ ...features, previous_shared_matches: 3, prior_teamwork_rating: 4.5 }).find((f) => f.key === "history")!;
    expect(history).toMatchObject({ status: "positive", values: { matches: 3, teamwork: 4.5 } });
  });
  it("flags a large skill, experience or availability difference as a challenge", () => {
    const view = purposeView({ ...features, skill_gap: 3, experience_gap_years: 8, availability_overlap_ratio: 0.1 }, "practice_partner");
    expect(view.challenges.map((f) => f.key).sort()).toEqual(["availability", "experience", "skill"]);
  });
  it("states the missing sport-specific inputs instead of pretending to evaluate them", () => {
    expect(purposeView({ ...features, sport: "cricket", position_pair: "batter__bowler" }, "batting_partnership").limitation).toBe("batting_style");
    expect(purposeView({ ...features, sport: "cricket", position_pair: "batter__bowler" }, "bowling_combination").limitation).toBe("bowling_style");
    expect(purposeView({ ...features, sport: "badminton", position_pair: "doubles__doubles" }, "doubles_partnership").limitation).toBe("court_role");
    expect(purposeView(features, "team_combination").limitation).toBeNull();
  });
  it("uses the playing format as the badminton doubles finding", () => {
    const base = { ...features, sport: "badminton" as const };
    expect(purposeView({ ...base, position_pair: "doubles__doubles" }, "doubles_partnership").factors.find((f) => f.key === "position")?.status).toBe("positive");
    expect(purposeView({ ...base, position_pair: "doubles__singles" }, "doubles_partnership").factors.find((f) => f.key === "position")?.status).toBe("neutral");
  });
  it("does not change the feature vector or the score for different purposes", () => {
    const copy = JSON.stringify(features);
    for (const purpose of COMPAT_PURPOSES.football) purposeView(features, purpose);
    expect(JSON.stringify(features)).toBe(copy);
  });
});

describe("reliability is never a displayed finding", () => {
  it("has no reliability factor for any sport or purpose", () => {
    for (const [sport, purposes] of Object.entries(COMPAT_PURPOSES)) {
      for (const purpose of purposes) {
        const view = purposeView({ ...features, sport: sport as "football" }, purpose);
        expect(view.factors.map((f) => f.key)).not.toContain("reliability");
        expect(JSON.stringify(view)).not.toMatch(/reliab|0\.9/i);
      }
    }
  });
});

describe("pair features come from the secured recommendation function", () => {
  it("starts the keyset page just before the selected username and accepts only that exact player", async () => {
    expect(await fetchPairFeatures(client, "partner_two", "football")).toEqual(features);
    const args = rpc.mock.calls[0][1];
    expect(args).toMatchObject({ p_sport: "football", p_limit: 1, p_position: null });
    expect(args.p_after < "partner_two" && args.p_after > "partner_tw").toBe(true);
    rpc.mockResolvedValueOnce({ data: [{ username: "partner_zzz", features }], error: null });
    expect(await fetchPairFeatures(client, "partner_two", "football")).toBeNull();
    rpc.mockResolvedValueOnce({ data: [], error: null });
    expect(await fetchPairFeatures(client, "partner_two", "football")).toBeNull();
  });
  it("rejects a malformed or wrong-sport vector instead of scoring it", async () => {
    rpc.mockResolvedValueOnce({ data: [{ username: "partner_two", features: { ...features, skill_gap: 9 } }], error: null });
    await expect(fetchPairFeatures(client, "partner_two", "football")).rejects.toMatchObject({ code: "database" });
    rpc.mockResolvedValueOnce({ data: [{ username: "partner_two", features }], error: null });
    await expect(fetchPairFeatures(client, "partner_two", "cricket")).rejects.toMatchObject({ code: "database" });
  });
  it("maps database setup and incomplete-profile errors to stable codes", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: "PGRST202" } });
    await expect(fetchPairFeatures(client, "partner_two", "football")).rejects.toMatchObject({ code: "setup_required" });
    rpc.mockResolvedValueOnce({ data: null, error: { code: "22023", hint: "profile_incomplete" } });
    await expect(fetchPairFeatures(client, "partner_two", "football")).rejects.toMatchObject({ code: "profile_incomplete" });
  });
});

describe("POST /api/ai/compatibility", () => {
  it("scores the selected pair with the real server-read vector and returns public-safe summaries", async () => {
    const response = await POST(request({ username: "partner_two", sport: "football" }));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(predict).toHaveBeenCalledWith(features);
    expect(body).toMatchObject({ score: 61, modelVersion: RECOMMENDATION_MODEL, sport: "football", features });
    expect(body.viewer).toMatchObject({ username: "viewer_one", position: "midfielder", xpPoints: 120 });
    expect(body.candidate.username).toBe("partner_two");
    expect(JSON.stringify(body)).not.toMatch(/email|phone|whatsapp/i);
  });
  it("accepts only username and sport, so the browser cannot inject model inputs", async () => {
    for (const bad of [{ username: "partner_two", sport: "football", features }, { username: "partner_two" }, { username: "bad name!", sport: "football" },
      { username: "partner_two", sport: "tennis" }, { username: "viewer_one", sport: "football" }, "x"]) {
      expect((await POST(request(bad))).status).toBe(400);
    }
    expect(predict).not.toHaveBeenCalled();
  });
  it("requires an authenticated, non-mock Player", async () => {
    session.mockResolvedValueOnce({ isAuthenticated: false });
    expect((await POST(request({ username: "partner_two", sport: "football" }))).status).toBe(401);
    session.mockResolvedValueOnce({ isAuthenticated: true, isMockSession: false, role: "owner", username: "o" });
    expect((await POST(request({ username: "partner_two", sport: "football" }))).status).toBe(403);
  });
  it("does not score a player the recommender could not compare in this sport", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    const response = await POST(request({ username: "partner_two", sport: "cricket" }));
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "not_eligible" });
    expect(predict).not.toHaveBeenCalled();
  });
  it("returns an honest error, never a substitute score, when the model is unavailable or reports another version", async () => {
    predict.mockRejectedValueOnce(new Error("down"));
    const down = await POST(request({ username: "partner_two", sport: "football" }));
    expect(down.status).toBe(503);
    expect(await down.json()).toEqual({ error: "model" });
    predict.mockResolvedValueOnce({ score: 50, modelVersion: "other-model" });
    expect((await POST(request({ username: "partner_two", sport: "football" }))).status).toBe(503);
  });
  it("reports an incomplete requesting profile", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "22023", hint: "profile_incomplete" } });
    const response = await POST(request({ username: "partner_two", sport: "football" }));
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "profile_incomplete" });
  });
});
