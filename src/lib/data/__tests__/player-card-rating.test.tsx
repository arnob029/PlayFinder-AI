import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConnectedPlayerDirectory, ConnectedPlayerProfile } from "@/components/player/ConnectedPlayers";
import { formatRatingBadge } from "@/lib/data/services/player-activity-format";
import { getPlayerRatingSummaries } from "@/lib/data/services/player-activity";

const { rpc, client, session } = vi.hoisted(() => ({ rpc: vi.fn(), client: vi.fn(), session: vi.fn() }));
vi.mock("next/navigation", async (importOriginal) => ({ ...(await importOriginal<typeof import("next/navigation")>()), useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: client }));
vi.mock("@/lib/auth/avatars", () => ({ getAvatarUrls: async () => new Map() }));
vi.mock("@/lib/auth/account-session", () => ({ getAccountSession: session, readAccountSession: session }));
vi.mock("next-intl/server", () => ({ getTranslations: () => Object.assign((key: string, values?: Record<string, unknown>) => (values?.count !== undefined ? `${key}:${values.count}` : key), { has: () => true }) }));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));

const row = (username: string, name: string) => ({
  username, display_name: name, skill_level: "beginner", preferred_district: "Dhaka",
  preferred_sports: ["football"], sport_positions: { football: ["defender"] },
});
const directory = [row("rated_twelve", "Rated Twelve"), row("rated_six", "Rated Six"), row("unrated", "Unrated"), row("broken", "Broken Lookup")];
const activity = (average: number | null, count: number) => ({
  xp_points: 100, level: 1, xp_into_level: 100, matches_completed: 1, rating_count: count, rating_average: average,
  rating_dimensions: average === null ? null : { teamwork: average, punctuality: average, sportsmanship: average, communication: average, reliability: average },
  recent_matches: [], recent_reviews: [],
});
const activities: Record<string, unknown> = {
  rated_twelve: activity(4.8, 12), rated_six: activity(4.5, 6), unrated: activity(null, 0),
};

function builder(data: unknown) {
  const b: Record<string, unknown> = {};
  for (const key of ["select", "eq", "in", "gt", "order", "range", "ilike", "maybeSingle"]) b[key] = vi.fn().mockReturnValue(b);
  b.overrideTypes = vi.fn().mockResolvedValue({ data, error: null });
  return b;
}

beforeEach(() => {
  vi.resetAllMocks();
  client.mockResolvedValue({ rpc, from: vi.fn() });
  session.mockResolvedValue({ isAuthenticated: true, role: "player", userId: "viewer", isMockSession: false });
  rpc.mockImplementation((name: string, args: { p_username?: string }) => {
    if (name === "search_community_players") return builder(directory);
    if (name === "get_community_player") return builder(directory.find((entry) => entry.username === args.p_username) ?? null);
    if (name === "get_community_player_activity") {
      const data = activities[args.p_username as string];
      return Promise.resolve(data === undefined ? { data: null, error: { code: "XX000" } } : { data, error: null });
    }
    return builder(null);
  });
});


describe("listing card ratings match the profile", () => {
  it("shows each Player's own rating and count on the card", async () => {
    render(await ConnectedPlayerDirectory({ locale: "en", searchParams: Promise.resolve({}) }));
    expect(within(screen.getByText("Rated Twelve").closest("li") as HTMLElement).getByText("★ 4.8 (12)")).toBeInTheDocument();
    expect(within(screen.getByText("Rated Six").closest("li") as HTMLElement).getByText("★ 4.5 (6)")).toBeInTheDocument();
    expect(within(screen.getByText("Rated Twelve").closest("li") as HTMLElement).queryByText("design.rating_unavailable")).toBeNull();
  });

  it("shows 'Rating unavailable' only without valid ratings or when the summary cannot be loaded", async () => {
    render(await ConnectedPlayerDirectory({ locale: "en", searchParams: Promise.resolve({}) }));
    expect(within(screen.getByText("Unrated").closest("li") as HTMLElement).getByText("design.rating_unavailable")).toBeInTheDocument();
    expect(within(screen.getByText("Broken Lookup").closest("li") as HTMLElement).getByText("design.rating_unavailable")).toBeInTheDocument();
  });

  it("uses the same rating the profile page shows for the same Player", async () => {
    render(await ConnectedPlayerDirectory({ locale: "en", searchParams: Promise.resolve({}) }));
    const card = within(screen.getByText("Rated Twelve").closest("li") as HTMLElement).getByText(/★/).textContent;
    expect(card).toBe("★ 4.8 (12)");
    document.body.innerHTML = "";
    render(await ConnectedPlayerProfile({ locale: "en", username: "rated_twelve" }));
    expect(screen.getByTestId("activity-rating")).toHaveTextContent("4.8 / 5");
    expect(screen.getByText("activity.rating_count:12")).toBeInTheDocument();
  });

  it("loads ratings with the profile RPC for every listed Player and never mixes Players", async () => {
    const map = await getPlayerRatingSummaries(["rated_twelve", "rated_six", "unrated", "broken", "rated_six"]);
    expect(rpc.mock.calls.filter(([name]) => name === "get_community_player_activity").map(([, args]) => args.p_username).sort())
      .toEqual(["broken", "rated_six", "rated_twelve", "unrated"]);
    expect(map.get("rated_twelve")).toEqual({ average: 4.8, count: 12 });
    expect(map.get("rated_six")).toEqual({ average: 4.5, count: 6 });
    expect(map.get("unrated")).toEqual({ average: null, count: 0 });
    expect(map.has("broken")).toBe(false);
  });

  it("formats badges without inventing values", () => {
    expect(formatRatingBadge({ average: 4.75, count: 3 })).toBe("★ 4.8 (3)");
    expect(formatRatingBadge({ average: null, count: 0 })).toBeNull();
    expect(formatRatingBadge({ average: 4, count: 0 })).toBeNull();
    expect(formatRatingBadge(undefined)).toBeNull();
  });
});
