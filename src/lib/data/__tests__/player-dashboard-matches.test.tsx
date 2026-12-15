import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { listPlayerDashboardMatches } from "../services/connected-matches";
import { PlayerMatchCards } from "@/components/dashboards/PlayerMatchCards";

const { session, connect, from, gt, select } = vi.hoisted(() => ({ session: vi.fn(), connect: vi.fn(), from: vi.fn(), gt: vi.fn(), select: vi.fn() }));
vi.mock("@/lib/auth/account-session", () => ({ getAccountSession: session }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: connect }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => Object.assign((key: string) => key, { has: () => true }) }));

// Explicitly synthetic service contract fixture, never a real staging match.
const match = { id: "synthetic-match", sport_id: "synthetic-sport", area: "Synthetic area", district: "Synthetic district", starts_at: "2099-01-01T12:00:00Z", ends_at: "2099-01-01T13:00:00Z", required_players: 10, skill_level: "beginner", status: "Open", exact_venue_details: "PRIVATE SYNTHETIC" };
beforeEach(() => {
  vi.resetAllMocks();
  session.mockResolvedValue({ isAuthenticated: true, role: "player", userId: "synthetic-player", isMockSession: false });
  connect.mockResolvedValue({ from });
  from.mockImplementation((table) => {
    const query = { select, order: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(), gt, limit: vi.fn().mockReturnThis(), overrideTypes: vi.fn().mockResolvedValue({ data: table === "sports" ? [{ id: "synthetic-sport", slug: "football" }] : [match], error: null }) };
    select.mockReturnValue(query); gt.mockReturnValue(query); return query;
  });
});

describe("Player dashboard match cards", () => {
  it("queries current and upcoming accessible matches without private venue fields", async () => {
    const result = await listPlayerDashboardMatches();
    expect(result).toHaveLength(1);
    expect(gt).toHaveBeenCalledWith("ends_at", expect.any(String));
    expect(select).toHaveBeenCalledWith("id,sport_id,area,district,starts_at,ends_at,required_players,skill_level,status");
    expect(JSON.stringify(result)).not.toContain("PRIVATE");
    render(await PlayerMatchCards({ locale: "en" }));
    expect(screen.getByRole("link", { name: "sport.football" })).toHaveAttribute("href", "/en/matches/synthetic-match");
  });
  it("denies guests before reading data", async () => {
    session.mockResolvedValue({ isAuthenticated: false });
    expect(await listPlayerDashboardMatches()).toBeNull();
    expect(connect).not.toHaveBeenCalled();
  });
  it("distinguishes unavailable data from an empty catalog", async () => {
    connect.mockResolvedValue(null);
    render(await PlayerMatchCards({ locale: "bn" }));
    expect(screen.getByRole("alert")).toHaveTextContent("design.matches_unavailable");
  });
});
