import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getMockSessionByRole,
  IS_REAL_AUTH,
  type MockSession,
} from "@/lib/auth/mock-session";
import { MOCK_DASHBOARD_DATA_ORIGIN } from "@/lib/data/mocks/dashboards.mock";
import {
  MOCK_FACILITIES,
  MOCK_FACILITY_DATA_ORIGIN,
} from "@/lib/data/mocks/facilities.mock";
import { MOCK_MATCH_DATA_ORIGIN } from "@/lib/data/mocks/matches.mock";
import { MOCK_PLAYER_DATA_ORIGIN } from "@/lib/data/mocks/players.mock";
import {
  mockDashboardService,
  mockFacilityService,
  mockMatchService,
  mockPlayerService,
} from "@/lib/data/services";

describe("M4 Mock Separation & Auth Boundaries", () => {
  it("clearly marks mock data and UI-only mock auth as non-production", () => {
    expect(IS_REAL_AUTH).toBe(false);
    expect(MOCK_FACILITY_DATA_ORIGIN).toBe("SYNTHETIC_MOCK_DATA_ONLY");
    expect(MOCK_PLAYER_DATA_ORIGIN).toBe("SYNTHETIC_MOCK_DATA_ONLY");
    expect(MOCK_MATCH_DATA_ORIGIN).toBe("SYNTHETIC_MOCK_DATA_ONLY");
    expect(MOCK_DASHBOARD_DATA_ORIGIN).toBe("SYNTHETIC_MOCK_DATA_ONLY");
    expect(getMockSessionByRole("guest").isAuthenticated).toBe(false);
    expect(getMockSessionByRole("player").isMockSession).toBe(true);
  });
});

describe("M4 Facility Service", () => {
  it("supports homepage, filtering, nullable ownerId public playgrounds, and slots", async () => {
    const home = await mockFacilityService.getHomepageData();
    expect(home.featuredFacilities.length).toBeGreaterThan(0);

    const playgrounds = await mockFacilityService.discoverFacilities({
      facilityType: "public_playground",
    });
    expect(playgrounds.facilities).toHaveLength(1);
    expect(playgrounds.facilities[0]?.ownerId).toBeNull();

    const detail = await mockFacilityService.getFacilityBySlug(
      "mock-turf-arena-alpha",
    );
    expect(detail?.location.timeZone).toBe("Asia/Dhaka");

    const slots = await mockFacilityService.getFacilitySlots(
      "mock-turf-arena-alpha",
      "2026-12-15",
    );
    expect(slots).toHaveLength(3);
  });

  it("references existing local placeholder assets in public/ for mock facility images", () => {
    for (const facility of MOCK_FACILITIES) {
      if (facility.imageUrl) {
        const assetPath = path.join(
          process.cwd(),
          "public",
          facility.imageUrl.replace(/^\//, ""),
        );
        expect(fs.existsSync(assetPath)).toBe(true);
      }
    }
  });
});

describe("M4 Player Service & Public PII Protection", () => {
  it("never exposes private PII fields in player discovery or public profiles", async () => {
    const discovery = await mockPlayerService.discoverPlayers({
      sport: "football",
    });
    expect(discovery.players.length).toBeGreaterThan(0);

    const profile = await mockPlayerService.getPlayerProfile("mock_player_one");
    expect(profile).not.toBeNull();

    const serialized = JSON.stringify({ discovery, profile });
    expect(serialized).not.toContain('"email"');
    expect(serialized).not.toContain('"phone"');
    expect(serialized).not.toContain('"address"');
    expect(serialized).not.toContain('"homeAddress"');
  });
});

describe("M4 Match Discovery & Tiered Privacy / Review Eligibility", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("uses runtime Date() by default when referenceDate is omitted", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-23T00:00:00.000Z"));

    const result = await mockMatchService.discoverMatches();
    const ids = result.matches.map((m) => m.matchId);
    expect(ids).toContain("mock-match-open");
    // mock-match-full-upcoming starts 2026-12-22T10:00:00Z, so on 2026-12-23 it is past
    expect(ids).not.toContain("mock-match-full-upcoming");
  });

  it("surfaces only Open and upcoming Full matches in /matches discovery", async () => {
    const refNow = new Date("2026-11-27T05:00:00.000Z");
    const result = await mockMatchService.discoverMatches({}, refNow);

    const ids = result.matches.map((m) => m.matchId);
    expect(ids).toEqual(["mock-match-open", "mock-match-full-upcoming"]);
    expect(ids).not.toContain("mock-match-full-past");
    expect(ids).not.toContain("mock-match-in-progress");
    expect(ids).not.toContain("mock-match-completed");
    expect(ids).not.toContain("mock-match-verified");
    expect(ids).not.toContain("mock-match-cancelled");
    expect(ids).not.toContain("mock-match-disputed");
  });

  it("enforces Tier 1, Tier 2, and Tier 3 privacy and organizer-only unconfirmed lists", async () => {
    // Tier 1: Guest
    const tier1 = await mockMatchService.getMatchDetail(
      "mock-match-open",
      getMockSessionByRole("guest"),
    );
    expect(tier1?.accessTier).toBe(1);
    expect(tier1 && "exactVenueDetails" in tier1).toBe(false);
    expect(tier1 && "participants" in tier1).toBe(false);

    // Tier 2: Authenticated non-confirmed user (even if status is Joined)
    const joinedUserSession: MockSession = {
      isAuthenticated: true,
      role: "player",
      userId: "mock-user-player-2",
      username: "mock_player_two",
      displayName: "Mock Player Two",
      isMockSession: true,
    };
    const tier2Joined = await mockMatchService.getMatchDetail(
      "mock-match-open",
      joinedUserSession,
    );
    expect(tier2Joined?.accessTier).toBe(2);
    if (tier2Joined?.accessTier === 2) {
      expect(tier2Joined.viewerParticipantStatus).toBe("Joined");
      expect(tier2Joined.canJoin).toBe(false);
    }
    expect(tier2Joined && "exactVenueDetails" in tier2Joined).toBe(false);

    // Tier 3: Confirmed participant (sees Confirmed-only list, NO organizerManagedParticipants)
    const tier3Player = await mockMatchService.getMatchDetail(
      "mock-match-open",
      getMockSessionByRole("player"),
    );
    expect(tier3Player?.accessTier).toBe(3);
    if (tier3Player?.accessTier === 3) {
      expect(tier3Player.viewerParticipantStatus).toBe("Confirmed");
      expect(tier3Player.viewerIsOrganizer).toBe(false);
      expect(tier3Player.exactVenueDetails).toContain("Pitch 2");
      expect(tier3Player.participants).toHaveLength(1);
      expect(tier3Player.participants[0]?.status).toBe("Confirmed");
      expect(tier3Player.organizerManagedParticipants).toBeUndefined();
    }

    // Tier 3: Non-playing authorized organizer (sees Confirmed list + organizerManagedParticipants)
    const organizerSession: MockSession = {
      isAuthenticated: true,
      role: "player",
      userId: "mock-user-organizer-1",
      username: "mock_organizer",
      displayName: "Mock Organizer",
      isMockSession: true,
    };
    const tier3Organizer = await mockMatchService.getMatchDetail(
      "mock-match-open",
      organizerSession,
    );
    expect(tier3Organizer?.accessTier).toBe(3);
    if (tier3Organizer?.accessTier === 3) {
      expect(tier3Organizer.viewerParticipantStatus).toBeNull();
      expect(tier3Organizer.viewerIsOrganizer).toBe(true);
      expect(tier3Organizer.participants).toHaveLength(1);
      expect(tier3Organizer.organizerManagedParticipants).toHaveLength(2);
    }
  });

  it("unlocks reviews only when match status is Verified (not Completed)", async () => {
    const player = getMockSessionByRole("player");

    const completed = await mockMatchService.getMatchDetail(
      "mock-match-completed",
      player,
    );
    expect(completed?.accessTier).toBe(3);
    if (completed?.accessTier === 3) {
      expect(completed.canWriteReview).toBe(false);
    }

    const verified = await mockMatchService.getMatchDetail(
      "mock-match-verified",
      player,
    );
    expect(verified?.accessTier).toBe(3);
    if (verified?.accessTier === 3) {
      expect(verified.canWriteReview).toBe(true);
    }
  });
});

describe("M4 Dashboard Services & Role Separation", () => {
  it("enforces role boundaries and supports owner multi-facility switching", async () => {
    const player = getMockSessionByRole("player");
    const owner = getMockSessionByRole("owner");
    const moderator = getMockSessionByRole("moderator");

    expect(await mockDashboardService.getPlayerDashboard(player)).not.toBeNull();
    expect(await mockDashboardService.getPlayerDashboard(owner)).toBeNull();

    const ownerFac3 = await mockDashboardService.getOwnerDashboard(
      owner,
      "mock-fac-3",
    );
    expect(ownerFac3?.activeFacilityId).toBe("mock-fac-3");
    expect(ownerFac3?.facilities).toHaveLength(2);

    expect(await mockDashboardService.getAdminDashboard(player)).toBeNull();
    expect(await mockDashboardService.getAdminDashboard(moderator)).not.toBeNull();
  });
});
