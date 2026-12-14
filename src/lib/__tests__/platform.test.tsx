import { describe, expect, it } from "vitest";
import { renderHook, act } from "@testing-library/react";
import * as React from "react";

import {
  ALL_BANGLADESH_DISTRICTS,
  BANGLADESH_DIVISIONS,
  SPORT_POSITIONS_BY_SPORT,
} from "@/lib/data/bangladesh-locations";
import {
  buildSynergyFeatureVector,
  computeRuleBasedCompatibilityScore,
} from "@/lib/ai/features";
import { MOCK_PLAYERS } from "@/lib/data/mocks/players.mock";
import { MockAuthProvider, useMockAuth } from "@/lib/auth/MockAuthContext";
import {
  PlatformStoreProvider,
  usePlatformStore,
} from "@/lib/data/PlatformStoreContext";
import { POST as synergyPost } from "@/app/api/ai/synergy/route";
import { GET as placesGet } from "@/app/api/maps/places/route";
import { GET as geocodeGet } from "@/app/api/maps/geocode/route";
import { POST as routesPost } from "@/app/api/maps/routes/route";

describe("Bangladesh 64-District Coverage & Sport-Specific Positions", () => {
  it("contains all 64 districts across Bangladesh divisions without duplicating districts", () => {
    expect(BANGLADESH_DIVISIONS.length).toBeGreaterThanOrEqual(7);
    expect(ALL_BANGLADESH_DISTRICTS).toHaveLength(64);
    const uniqueSlugs = new Set(ALL_BANGLADESH_DISTRICTS.map((d) => d.slug));
    expect(uniqueSlugs.size).toBe(64);
  });

  it("defines distinct sport-specific positions for football, cricket, and badminton", () => {
    expect(SPORT_POSITIONS_BY_SPORT.football.map((p) => p.key)).toEqual([
      "goalkeeper",
      "defender",
      "midfielder",
      "forward",
    ]);
    expect(SPORT_POSITIONS_BY_SPORT.cricket.map((p) => p.key)).toEqual([
      "batter",
      "bowler",
      "all_rounder",
      "wicket_keeper",
    ]);
    expect(SPORT_POSITIONS_BY_SPORT.badminton.map((p) => p.key)).toEqual([
      "singles",
      "doubles",
    ]);
  });
});

describe("Player Synergy AI Feature Boundary & API Route", () => {
  it("builds a 10-feature vector with zero PII and produces a Compatibility Score in 0..100", async () => {
    const viewer = {
      preferredSports: ["football", "cricket"],
      sportPositions: { football: ["Midfielder"], cricket: ["Batter"] },
      skillLevel: "intermediate" as const,
      experienceYears: 3,
      availabilityWindows: ["weekend_evening"],
      preferredDistrict: "Dhaka",
      preferredArea: "Dhanmondi",
      reliabilityScore: 0.92,
      playingStyle: "balanced" as const,
    };

    const features = buildSynergyFeatureVector({
      viewer,
      candidate: MOCK_PLAYERS[1]!,
      sport: "football",
    });

    expect(Object.keys(features).sort()).toEqual([
      "availability_overlap_ratio",
      "average_reliability_score",
      "distance_km",
      "experience_gap_years",
      "playing_style_pair",
      "position_pair",
      "previous_shared_matches",
      "prior_teamwork_rating",
      "skill_gap",
      "sport",
    ]);

    const fallbackScore = computeRuleBasedCompatibilityScore(features);
    expect(fallbackScore).toBeGreaterThanOrEqual(0);
    expect(fallbackScore).toBeLessThanOrEqual(100);

    const res = await synergyPost(
      new Request("http://localhost/api/ai/synergy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ features }),
      }),
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      compatibilityScore: number;
      modelVersion: string;
      source: string;
      disclaimer: string;
    };
    expect(json.modelVersion).toBe("player-synergy-rules-1.0.0");
    expect(json.source).toBe("rule_fallback");
    expect(json.compatibilityScore).toBeGreaterThanOrEqual(0);
    expect(json.compatibilityScore).toBeLessThanOrEqual(100);
    expect(json.disclaimer.toLowerCase()).not.toContain("92% probability");
  });

  it("rejects PII fields passed to /api/ai/synergy", async () => {
    const res = await synergyPost(
      new Request("http://localhost/api/ai/synergy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          features: {
            sport: "football",
            position_pair: "defender__midfielder",
            skill_gap: 1,
            experience_gap_years: 1,
            availability_overlap_ratio: 0.5,
            distance_km: 3,
            previous_shared_matches: 0,
            prior_teamwork_rating: null,
            average_reliability_score: 0.9,
            playing_style_pair: "balanced__balanced",
            email: "private@example.com",
          },
        }),
      }),
    );
    expect(res.status).toBe(400);
  });
});

describe("Google Maps Server API Route Validation & Graceful Unconfigured Behaviour", () => {
  it("rejects a JSON null route request without a server error", async () => {
    const response = await routesPost(new Request("http://localhost/api/maps/routes", {
      method: "POST", body: "null",
    }));
    expect(response.status).toBe(400);
  });

  it("validates inputs and reports unconfigured server keys cleanly without crashing", async () => {
    const badPlaces = await placesGet(
      new Request("http://localhost/api/maps/places?q=a"),
    );
    expect(badPlaces.status).toBe(400);

    const placesOk = await placesGet(
      new Request("http://localhost/api/maps/places?q=Dhanmondi"),
    );
    expect(placesOk.status).toBe(200);
    const placesJson = (await placesOk.json()) as { configured: boolean };
    expect(placesJson.configured).toBe(false);

    const badGeocode = await geocodeGet(
      new Request("http://localhost/api/maps/geocode"),
    );
    expect(badGeocode.status).toBe(400);

    const geocodeOk = await geocodeGet(
      new Request("http://localhost/api/maps/geocode?address=Dhanmondi"),
    );
    expect(geocodeOk.status).toBe(200);

    const badRoute = await routesPost(
      new Request("http://localhost/api/maps/routes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ origin: { lat: 999, lng: 90 } }),
      }),
    );
    expect(badRoute.status).toBe(400);
  });
});

describe("Unified Booking, Draft Match & Invitation Roster Semantics", () => {
  function wrapper({ children }: { children: React.ReactNode }) {
    return (
      <MockAuthProvider>
        <PlatformStoreProvider>{children}</PlatformStoreProvider>
      </MockAuthProvider>
    );
  }

  it("keeps pending invitations out of confirmed roster until accepted and links bookings to draft matches", () => {
    const { result } = renderHook(
      () => ({ auth: useMockAuth(), store: usePlatformStore() }),
      { wrapper },
    );

    act(() => {
      result.current.auth.setRole("player");
    });

    // Create instant booking
    let createdBookingId = "";
    act(() => {
      const bk = result.current.store.createBooking({
        facilityId: "mock-fac-2",
        facilitySlug: "mock-public-ground-beta",
        facilityName: "Mock Public Ground Beta",
        date: "2026-12-18",
        startTime: "16:00",
        endTime: "17:00",
        durationMin: 60,
        bookedPrice: 0,
        bookingMode: "instant",
      });
      createdBookingId = bk.bookingId;
    });

    // Create Draft match with 1 invited player
    let createdMatchId = "";
    act(() => {
      const m = result.current.store.createMatch({
        sport: "football",
        division: "Dhaka",
        district: "Dhaka",
        area: "Dhanmondi",
        bookingId: null,
        date: "2026-12-18",
        startTime: "16:00",
        endTime: "17:00",
        requiredPlayers: 10,
        skillLevel: "intermediate",
        status: "Draft",
        invitedUsernames: ["mock_player_two"],
        description: "Draft match test",
        exactVenueDetails: null,
        meetingInstructions: null,
      });
      createdMatchId = m.matchId;
    });

    // Only organizer is Confirmed (1), invited player must NOT count in confirmed roster
    const beforeAccept = result.current.store.matches.find(
      (m) => m.matchId === createdMatchId,
    );
    expect(
      beforeAccept?.participants.filter((p) => p.status === "Confirmed"),
    ).toHaveLength(1);

    // Link booking later (Workflow B)
    act(() => {
      result.current.store.linkBookingToMatch(createdMatchId, createdBookingId);
    });

    const afterLink = result.current.store.matches.find(
      (m) => m.matchId === createdMatchId,
    );
    expect(afterLink?.bookingReference).toBe(createdBookingId);
    expect(afterLink?.status).toBe("Open");

    // Accept invitation -> confirmed count increases to 2
    const invite = result.current.store.invitations.find(
      (i) => i.matchId === createdMatchId && i.inviteeUsername === "mock_player_two",
    );
    expect(invite).toBeDefined();
    act(() => {
      result.current.store.respondToInvitation(invite!.invitationId, "Accepted");
    });

    const afterAccept = result.current.store.matches.find(
      (m) => m.matchId === createdMatchId,
    );
    expect(
      afterAccept?.participants.filter((p) => p.status === "Confirmed"),
    ).toHaveLength(2);
  });
});
