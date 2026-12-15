import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signIn, signOut } from "@/lib/auth/actions";
import { POST } from "@/app/api/ai/synergy/route";
vi.mock("@/lib/auth/api-account", () => ({ requireApiAccount: async () => null }));

const { createClient } = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: createClient }));

const features = {
  sport: "football",
  position_pair: "defender__forward",
  skill_gap: 1,
  experience_gap_years: 3,
  availability_overlap_ratio: 0.5,
  distance_km: 8,
  previous_shared_matches: 0,
  prior_teamwork_rating: null,
  average_reliability_score: 0.9,
  playing_style_pair: "attacking__balanced",
};

function request(body: unknown) {
  return new Request("https://playfinder.example.test/api/ai/synergy", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("PLAYER_SYNERGY_API_URL", "https://model.example.test");
  vi.stubEnv("PLAYER_SYNERGY_API_KEY", "synthetic");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("connected authentication errors", () => {
  it("distinguishes role denial from an unavailable profile service", async () => {
    const maybeSingle = vi.fn().mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: null, error: { code: "PGRST205" } });
    const remoteSignOut = vi.fn().mockResolvedValue({ error: null });
    createClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: "qa" } } }),
        signInWithPassword: vi.fn().mockResolvedValue({ error: null }),
        signOut: remoteSignOut,
      },
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
    });
    expect(await signIn("qa@example.test", "synthetic")).toEqual({ status: "denied" });
    expect(await signIn("qa@example.test", "synthetic")).toEqual({ status: "unavailable" });
    expect(remoteSignOut).toHaveBeenCalledTimes(2);
  });

  it("does not report successful sign-out without a client", async () => {
    createClient.mockResolvedValue(null);
    expect(await signOut()).toBe(false);
  });
});

describe("Player Synergy score provenance", () => {
  it("rejects unknown fields, private text inside a category, and invalid numeric ranges before inference", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    for (const invalid of [
      null,
      { features, name: "synthetic" },
      { features: { ...features, position_pair: "private@example.test__forward" } },
      { features: { ...features, distance_km: 501 } },
    ]) {
      expect((await POST(request(invalid))).status).toBe(400);
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it("returns only genuine upstream model scores and rejects malformed predictions", async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ compatibility_score: 76, model_version: "rf-test-v1" }))
      .mockResolvedValueOnce(Response.json({ compatibility_score: 101, model_version: "rf-test-v1" }));
    vi.stubGlobal("fetch", fetch);
    expect(await (await POST(request({ features }))).json()).toMatchObject({
      compatibilityScore: 76, source: "fastapi", modelVersion: "rf-test-v1",
    });
    expect(await (await POST(request({ features }))).json()).toMatchObject({
      error: "Model inference unavailable", code: "invalid_response",
    });
    expect(fetch).toHaveBeenCalledWith("https://model.example.test/predict", expect.objectContaining({
      body: JSON.stringify(features), redirect: "error",
    }));
  });

  it("reports unavailable inference instead of using a rule score in connected mode", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://staging.example.test");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ compatibility_score: 101 }, { status: 200 })));
    const response = await POST(request({ features }));
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "Model inference unavailable", code: "invalid_response" });
  });
});
