import fs from "node:fs";
import path from "node:path";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import enAdmin from "../../../messages/en/admin.json";
import enAuth from "../../../messages/en/auth.json";
import enCommon from "../../../messages/en/common.json";
import enDiscover from "../../../messages/en/discover.json";
import enFacility from "../../../messages/en/facility.json";
import enOwner from "../../../messages/en/owner.json";

import { MockAuthProvider, useMockAuth } from "@/lib/auth/MockAuthContext";
import { getMockSessionByRole, type MockSession } from "@/lib/auth/mock-session";
import {
  PlatformStoreProvider,
  usePlatformStore,
} from "@/lib/data/PlatformStoreContext";
import {
  mockDashboardService,
  mockFacilityService,
  mockMatchService,
  mockPlayerService,
} from "@/lib/data/services";
import type { FacilityDetailData, FacilitySummary } from "@/lib/data/contracts";
import { FacilityDetailsPageContent } from "@/components/facility/FacilityDetailsPageContent";
import { DiscoverPageContent } from "@/components/discover/DiscoverPageContent";
import { RegisterPageContent } from "@/components/auth/RegisterPageContent";
import { AdminDashboardContent } from "@/components/dashboards/AdminDashboardContent";
import { addMockContactInquiry } from "@/lib/data/services/mock-contact-inquiries";
import { listPublishedSlots } from "@/lib/data/services/booking-actions";

vi.mock("@/lib/data/services/booking-actions", () => ({ listPublishedSlots: vi.fn(), reservePublishedSlot: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    back: vi.fn(),
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => "/en/admin/dashboard",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/components/map/FacilityMap", () => ({
  FacilityMap: () =>
    React.createElement("div", {
      "data-testid": "facility-map",
    }),
}));

const PENDING_FACILITY_FIXTURE: FacilityDetailData = {
  facilityId: "mock-fac-pending-1",
  slug: "mock-pending-turf-delta",
  name: "Mock Pending Turf Delta",
  ownerId: "mock-user-owner-1",
  verifiedType: "commercial_turf",
  groundType: "outdoor_turf",
  verificationStatus: "pending_verification",
  sports: ["football"],
  amenities: ["Floodlights"],
  description: "Unapproved private fixture that must stay hidden publicly.",
  location: {
    area: "Banani",
    district: "Dhaka",
    division: "Dhaka",
    lat: 23.7937,
    lng: 90.4066,
    displayAddress: "Mock Road 4, Banani, Dhaka",
    timeZone: "Asia/Dhaka",
  },
  priceInfo: [{ slotDurationMin: 60, pricePerSlot: 160000, currency: "BDT" }],
  openingHours: [{ day: "Friday", open: "06:00", close: "23:00", closed: false }],
  contact: { phone: "+880-1700-000004" },
  images: [],
  ratingAvg: null,
  reviewCount: 0,
  promotions: [],
  bookingMode: "request",
};

it("distinguishes a slot service failure from an empty result after retry", async () => {
  vi.mocked(listPublishedSlots).mockResolvedValueOnce(null).mockResolvedValueOnce([]);
  render(
    <AuthAndStoreWrapper>
      <FacilityDetailsPageContent facility={{ ...PENDING_FACILITY_FIXTURE, verificationStatus: "active" }} useFixtureStore={false} />
    </AuthAndStoreWrapper>,
  );
  expect(await screen.findByText(enFacility.booking.slots_unavailable)).toBeInTheDocument();
  expect(screen.queryByText(enFacility.booking.no_slots)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: enFacility.booking.retry_slots }));
  expect(await screen.findByText(enFacility.booking.no_slots)).toBeInTheDocument();
  expect(screen.queryByText(enFacility.booking.slots_unavailable)).not.toBeInTheDocument();
});

const TEST_MESSAGES = {
  common: enCommon,
  facility: enFacility,
  discover: enDiscover,
  auth: enAuth,
  admin: enAdmin,
  owner: enOwner,
};

function AuthAndStoreWrapper({ children }: { children: React.ReactNode }) {
  return (
    <NextIntlClientProvider locale="en" messages={TEST_MESSAGES}>
      <MockAuthProvider>
        <PlatformStoreProvider>{children}</PlatformStoreProvider>
      </MockAuthProvider>
    </NextIntlClientProvider>
  );
}

describe("Security Regression: Facility Visibility & Pending Route Authorization", () => {
  it("excludes pending_verification facilities from mockFacilityService public discovery & slug lookup", async () => {
    const discovered = await mockFacilityService.discoverFacilities({});
    expect(
      discovered.facilities.some(
        (f) =>
          f.slug === "mock-pending-turf-delta" ||
          f.verificationStatus === "pending_verification",
      ),
    ).toBe(false);

    const directLookup = await mockFacilityService.getFacilityBySlug(
      "mock-pending-turf-delta",
    );
    expect(directLookup).toBeNull();
  });

  it("excludes pending_verification facilities from DiscoverPageContent rendered results and markers", () => {
    const publicSummary: FacilitySummary = {
      facilityId: "mock-fac-1",
      slug: "mock-turf-arena-alpha",
      name: "Mock Turf Arena Alpha",
      ownerId: "mock-user-owner-1",
      area: "Dhanmondi",
      district: "Dhaka",
      division: "Dhaka",
      sports: ["football"],
      amenities: ["Floodlights"],
      verifiedType: "commercial_turf",
      verificationStatus: "active",
      ratingAvg: 4.5,
      priceFrom: 150000,
      currency: "BDT",
      imageUrl: null,
    };
    const pendingSummary: FacilitySummary = {
      facilityId: "mock-fac-pending-1",
      slug: "mock-pending-turf-delta",
      name: "Mock Pending Turf Delta",
      ownerId: "mock-user-owner-1",
      area: "Banani",
      district: "Dhaka",
      division: "Dhaka",
      sports: ["football"],
      amenities: ["Floodlights"],
      verifiedType: "commercial_turf",
      verificationStatus: "pending_verification",
      ratingAvg: null,
      priceFrom: 160000,
      currency: "BDT",
      imageUrl: null,
    };

    render(
      <AuthAndStoreWrapper>
        <DiscoverPageContent
          locale="en"
          facilities={[publicSummary, pendingSummary]}
          markers={[
            {
              id: "mock-fac-1",
              title: "Mock Turf Arena Alpha",
              subtitle: "Dhanmondi, Dhaka",
              coordinates: { lat: 23.747, lng: 90.375 },
              facilityType: "commercial_turf",
            },
          ]}
        />
      </AuthAndStoreWrapper>,
    );

    expect(screen.getByText("Mock Turf Arena Alpha")).toBeInTheDocument();
    expect(screen.queryByText("Mock Pending Turf Delta")).not.toBeInTheDocument();
  });

  it("blocks unauthenticated guests and unrelated players from viewing unapproved facility details while allowing owner and Super Admin", () => {
    function PendingFacilityProbe({
      targetRole,
    }: {
      targetRole: "guest" | "player" | "owner" | "super_admin";
    }) {
      const { setRole } = useMockAuth();
      React.useEffect(() => {
        setRole(targetRole);
      }, [setRole, targetRole]);

      return <FacilityDetailsPageContent facility={PENDING_FACILITY_FIXTURE} />;
    }

    const { rerender } = render(
      <AuthAndStoreWrapper>
        <PendingFacilityProbe targetRole="guest" />
      </AuthAndStoreWrapper>,
    );

    expect(
      screen.queryByText("Unapproved private fixture that must stay hidden publicly."),
    ).not.toBeInTheDocument();

    rerender(
      <AuthAndStoreWrapper>
        <PendingFacilityProbe targetRole="player" />
      </AuthAndStoreWrapper>,
    );

    expect(
      screen.queryByText("Unapproved private fixture that must stay hidden publicly."),
    ).not.toBeInTheDocument();

    rerender(
      <AuthAndStoreWrapper>
        <PendingFacilityProbe targetRole="owner" />
      </AuthAndStoreWrapper>,
    );

    expect(
      screen.getByRole("heading", { name: "Mock Pending Turf Delta" }),
    ).toBeInTheDocument();

    rerender(
      <AuthAndStoreWrapper>
        <PendingFacilityProbe targetRole="super_admin" />
      </AuthAndStoreWrapper>,
    );

    expect(
      screen.getByRole("heading", { name: "Mock Pending Turf Delta" }),
    ).toBeInTheDocument();
  });
});

describe("Security Regression: Booking, Match & Owner Authorization", () => {
  it("prevents unauthorized booking cancellations and owner approval decisions", () => {
    const { result } = renderHook(
      () => ({ auth: useMockAuth(), store: usePlatformStore() }),
      { wrapper: AuthAndStoreWrapper },
    );

    // Guest cannot cancel player 1's booking
    act(() => {
      result.current.auth.setRole("guest");
    });
    act(() => {
      result.current.store.cancelBooking("mock-bk-1");
    });
    expect(
      result.current.store.bookings.find((b) => b.bookingId === "mock-bk-1")?.status,
    ).toBe("Confirmed");

    // Player 1 cannot cancel Player 2's booking
    act(() => {
      result.current.auth.setRole("player");
    });
    act(() => {
      result.current.store.cancelBooking("mock-bk-2");
    });
    expect(
      result.current.store.bookings.find((b) => b.bookingId === "mock-bk-2")?.status,
    ).toBe("Pending");

    // Player 1 cannot approve/reject bookings as a turf owner
    act(() => {
      result.current.store.ownerRespondBooking("mock-bk-2", "Confirmed");
    });
    expect(
      result.current.store.bookings.find((b) => b.bookingId === "mock-bk-2")?.status,
    ).toBe("Pending");

    // Legitimate facility owner (mock-user-owner-1 for mock-fac-1) CAN confirm mock-bk-2
    act(() => {
      result.current.auth.setRole("owner");
    });
    act(() => {
      result.current.store.ownerRespondBooking("mock-bk-2", "Confirmed");
    });
    expect(
      result.current.store.bookings.find((b) => b.bookingId === "mock-bk-2")?.status,
    ).toBe("Confirmed");
  });

  it("blocks non-owners from mutating facility configuration or blocking slots", async () => {
    const { result } = renderHook(
      () => ({ auth: useMockAuth(), store: usePlatformStore() }),
      { wrapper: AuthAndStoreWrapper },
    );

    const beforeDesc = result.current.store.facilities.find(
      (f) => f.facilityId === "mock-fac-1",
    )?.description;

    act(() => {
      result.current.auth.setRole("player");
    });
    act(() => {
      result.current.store.updateFacilityConfig("mock-fac-1", {
        description: "Unauthorized edit attempt",
      });
      result.current.store.toggleBlockSlot(
        "mock-fac-1",
        "2026-12-20",
        "10:00",
        "11:00",
      );
    });

    expect(
      result.current.store.facilities.find((f) => f.facilityId === "mock-fac-1")
        ?.description,
    ).toBe(beforeDesc);
    expect(result.current.store.blockedSlots).toHaveLength(0);

    // Non-owner also cannot return an owner dashboard view
    expect(
      await mockDashboardService.getOwnerDashboard(getMockSessionByRole("player")),
    ).toBeNull();
  });

  it("blocks non-organizers from modifying match roster, inviting players, or linking others' bookings", () => {
    const { result } = renderHook(
      () => ({ auth: useMockAuth(), store: usePlatformStore() }),
      { wrapper: AuthAndStoreWrapper },
    );

    // Player 1 is a confirmed participant in mock-match-open, NOT the organizer (mock_organizer)
    act(() => {
      result.current.auth.setRole("player");
    });

    const beforeCount = result.current.store.matches.find(
      (m) => m.matchId === "mock-match-open",
    )?.participants.length;

    act(() => {
      result.current.store.invitePlayerToMatch("mock-match-open", "mock_player_four");
      result.current.store.updateMatchDetails("mock-match-open", {
        exactVenueDetails: "Hijacked Venue",
      });
      result.current.store.organizerUpdateParticipant(
        "mock-match-open",
        "mp-2",
        "Confirmed",
      );
    });

    const afterAttempt = result.current.store.matches.find(
      (m) => m.matchId === "mock-match-open",
    );
    expect(afterAttempt?.participants.length).toBe(beforeCount);
    expect(afterAttempt?.exactVenueDetails).not.toBe("Hijacked Venue");
    expect(
      afterAttempt?.participants.find((p) => p.participantId === "mp-2")?.status,
    ).toBe("Joined");

    // Organizer cannot hijack another player's booking (mock-bk-2) onto their own match
    let ownMatchId = "";
    act(() => {
      const m = result.current.store.createMatch({
        sport: "football",
        division: "Dhaka",
        district: "Dhaka",
        area: "Dhanmondi",
        bookingId: null,
        date: "2026-12-22",
        startTime: "18:00",
        endTime: "19:00",
        requiredPlayers: 10,
        skillLevel: "intermediate",
        status: "Draft",
        description: "Ownership check",
        exactVenueDetails: null,
        meetingInstructions: null,
      });
      ownMatchId = m.matchId;
    });
    act(() => {
      result.current.store.linkBookingToMatch(ownMatchId, "mock-bk-2");
    });
    expect(
      result.current.store.matches.find((m) => m.matchId === ownMatchId)
        ?.bookingReference,
    ).toBeNull();
  });
});

describe("Security Regression: Tier 1 / Tier 2 / Tier 3 Venue Privacy & Pending Invitations", () => {
  it("enforces Tier 1, Tier 2, and Tier 3 privacy and denies Tier 3 venue details to Invited/Joined users", async () => {
    // Tier 1: Anonymous guest
    const tier1 = await mockMatchService.getMatchDetail(
      "mock-match-open",
      getMockSessionByRole("guest"),
    );
    expect(tier1?.accessTier).toBe(1);
    expect(tier1).not.toHaveProperty("exactVenueDetails");
    expect(tier1).not.toHaveProperty("meetingInstructions");
    expect(tier1).not.toHaveProperty("bookingReference");
    expect(tier1).not.toHaveProperty("participants");

    // Tier 2: Authenticated non-participant
    const tier2Outsider = await mockMatchService.getMatchDetail(
      "mock-match-open",
      getMockSessionByRole("owner"),
    );
    expect(tier2Outsider?.accessTier).toBe(2);
    expect(tier2Outsider).not.toHaveProperty("exactVenueDetails");
    expect(tier2Outsider).not.toHaveProperty("meetingInstructions");
    expect(tier2Outsider).not.toHaveProperty("bookingReference");

    // Tier 2: Invited user (pending invitation MUST NOT grant Tier 3 privileges)
    const invitedSession: MockSession = {
      isAuthenticated: true,
      role: "player",
      userId: "mock-user-player-3",
      username: "mock_player_three",
      displayName: "Mock Player Three",
      isMockSession: true,
    };
    const tier2Invited = await mockMatchService.getMatchDetail(
      "mock-match-open",
      invitedSession,
    );
    expect(tier2Invited?.accessTier).toBe(2);
    if (tier2Invited?.accessTier === 2) {
      expect(tier2Invited.viewerParticipantStatus).toBe("Invited");
    }
    expect(tier2Invited).not.toHaveProperty("exactVenueDetails");
    expect(tier2Invited).not.toHaveProperty("meetingInstructions");
    expect(tier2Invited).not.toHaveProperty("bookingReference");

    // Tier 2: Joined (pending approval) user MUST NOT receive Tier 3 privileges
    const joinedSession: MockSession = {
      isAuthenticated: true,
      role: "player",
      userId: "mock-user-player-2",
      username: "mock_player_two",
      displayName: "Mock Player Two",
      isMockSession: true,
    };
    const tier2Joined = await mockMatchService.getMatchDetail(
      "mock-match-open",
      joinedSession,
    );
    expect(tier2Joined?.accessTier).toBe(2);
    if (tier2Joined?.accessTier === 2) {
      expect(tier2Joined.viewerParticipantStatus).toBe("Joined");
    }
    expect(tier2Joined).not.toHaveProperty("exactVenueDetails");
    expect(tier2Joined).not.toHaveProperty("meetingInstructions");

    // Tier 3: Confirmed participant receives exact venue and sees only confirmed roster
    const tier3Confirmed = await mockMatchService.getMatchDetail(
      "mock-match-open",
      getMockSessionByRole("player"),
    );
    expect(tier3Confirmed?.accessTier).toBe(3);
    if (tier3Confirmed?.accessTier === 3) {
      expect(tier3Confirmed.exactVenueDetails).toContain("PRIVATE MOCK VENUE");
      expect(tier3Confirmed.meetingInstructions).toContain("Gate B");
      expect(tier3Confirmed.participants.every((p) => p.status === "Confirmed")).toBe(
        true,
      );
      expect(tier3Confirmed.confirmedPlayers).toBe(1);
    }
  });
});

describe("Security Regression: Player Private Data Protection", () => {
  it("never leaks phone numbers, emails, passwords, or exact home addresses in public player discovery or profiles", async () => {
    const discovery = await mockPlayerService.discoverPlayers({});
    expect(discovery.players.length).toBeGreaterThan(0);

    for (const card of discovery.players) {
      const serialized = JSON.stringify(card).toLowerCase();
      expect(serialized).not.toContain("@example.com");
      expect(serialized).not.toContain("+880");
      expect(card).not.toHaveProperty("email");
      expect(card).not.toHaveProperty("phone");
      expect(card).not.toHaveProperty("phoneNumber");
      expect(card).not.toHaveProperty("password");
    }

    const profile = await mockPlayerService.getPlayerProfile("mock_player_one");
    expect(profile).not.toBeNull();
    expect(profile).not.toHaveProperty("email");
    expect(profile).not.toHaveProperty("phone");
    expect(profile).not.toHaveProperty("phoneNumber");
    expect(profile).not.toHaveProperty("password");
  });
});

describe("Security Regression: Supported Accounts & Registration Boundary", () => {
  it("shows a tab-local demo inquiry only in the authorized admin view", () => {
    const form = new FormData();
    form.set("name", "QA Demo Sender");
    form.set("email", "qa@example.test");
    form.set("message", "QA demo inquiry");
    expect(addMockContactInquiry(form)).toBe(true);
    function Inbox({ admin }: { admin: boolean }) {
      const { setRole } = useMockAuth();
      React.useEffect(() => { setRole(admin ? "super_admin" : "player"); }, [admin, setRole]);
      return <AdminDashboardContent />;
    }
    const { rerender } = render(<AuthAndStoreWrapper><Inbox admin={false} /></AuthAndStoreWrapper>);
    expect(screen.queryByText("QA Demo Sender")).not.toBeInTheDocument();
    rerender(<AuthAndStoreWrapper><Inbox admin /></AuthAndStoreWrapper>);
    expect(screen.getByRole("heading", { name: "Contact Inquiries" })).toBeInTheDocument();
    expect(screen.getByText("QA Demo Sender")).toBeInTheDocument();
  });

  it("only exposes Player and Owner registration options publicly", () => {
    render(
      <AuthAndStoreWrapper>
        <RegisterPageContent />
      </AuthAndStoreWrapper>,
    );

    const buttons = screen.getAllByRole("button");
    const buttonText = buttons.map((b) => b.textContent?.toLowerCase() ?? "").join(" ");
    expect(buttonText).toContain("player");
    expect(buttonText).toContain("owner");
    expect(buttonText).not.toContain("super admin");
  });

  it("reserves facility verification, user status updates and promotion approvals for Super Admin", () => {
    const { result } = renderHook(
      () => ({ auth: useMockAuth(), store: usePlatformStore() }),
      { wrapper: AuthAndStoreWrapper },
    );

    act(() => {
      result.current.auth.setRole("owner");
    });

    const beforeStatus = result.current.store.adminUsers.find(
      (u) => u.userId === "mock-user-player-1",
    )?.status;
    const beforePromoStatus = result.current.store.promotions[0]?.status;

    act(() => {
      result.current.store.adminUpdateUserStatus("mock-user-player-1", "suspended");
      result.current.store.adminApprovePromotion(
        result.current.store.promotions[0]!.id,
        "Removed",
      );
    });

    expect(
      result.current.store.adminUsers.find((u) => u.userId === "mock-user-player-1")
        ?.status,
    ).toBe(beforeStatus);
    expect(result.current.store.promotions[0]?.status).toBe(beforePromoStatus);

    // Turf Owners cannot verify their own facilities
    act(() => {
      result.current.store.adminVerifyFacility("mock-fac-pending-1", "active");
    });
    expect(
      result.current.store.facilities.find(
        (f) => f.facilityId === "mock-fac-pending-1",
      )?.verificationStatus,
    ).toBe("pending_verification");

    // Super Admin can verify facilities and update user status
    act(() => {
      result.current.auth.setRole("super_admin");
    });
    act(() => {
      result.current.store.adminUpdateUserStatus("mock-user-player-1", "suspended");
      result.current.store.adminVerifyFacility("mock-fac-pending-1", "active");
    });
    expect(result.current.store.facilities.find((f) => f.facilityId === "mock-fac-pending-1")?.verificationStatus).toBe("active");
    expect(
      result.current.store.adminUsers.find((u) => u.userId === "mock-user-player-1")
        ?.status,
    ).toBe("suspended");
  });

  it("restricts administrative dashboard sections to Super Admin", () => {
    function AdminProbe({ role }: { role: "owner" | "super_admin" }) {
      const { setRole } = useMockAuth();
      React.useEffect(() => {
        setRole(role);
      }, [role, setRole]);
      return <AdminDashboardContent />;
    }

    const { rerender } = render(
      <AuthAndStoreWrapper>
        <AdminProbe role="owner" />
      </AuthAndStoreWrapper>,
    );

    expect(screen.getByText(enAdmin.auth_required)).toBeInTheDocument();
    expect(screen.queryByText(enAdmin.sections.verification)).not.toBeInTheDocument();
    expect(screen.queryByText(enAdmin.sections.users)).not.toBeInTheDocument();
    expect(screen.queryByText(enAdmin.sections.promotions)).not.toBeInTheDocument();

    rerender(
      <AuthAndStoreWrapper>
        <AdminProbe role="super_admin" />
      </AuthAndStoreWrapper>,
    );

    expect(screen.getByText(enAdmin.title_super_admin)).toBeInTheDocument();
    expect(screen.getByText(enAdmin.sections.users)).toBeInTheDocument();
    expect(screen.getByText(enAdmin.sections.promotions)).toBeInTheDocument();
  });
});

describe("Security Regression: Supabase Corrective Migration 003 Structural Verification", () => {
  it("defines non-recursive RLS helpers, Tier 3 isolation, booking WITH CHECK invariants, and all 7 missing table policies", () => {
    const sqlPath = path.join(
      process.cwd(),
      "supabase",
      "migrations",
      "003_security_rls_fixes.sql",
    );
    expect(fs.existsSync(sqlPath)).toBe(true);
    const sql = fs.readFileSync(sqlPath, "utf8");

    // No blanket USING (true) policies outside public sports/amenities lookup tables
    const sqlWithoutPublicLookups = sql
      .replace(/CREATE POLICY sports_public_select[\s\S]*?USING \(true\);/, "")
      .replace(/CREATE POLICY amenities_public_select[\s\S]*?USING \(true\);/, "");
    expect(sqlWithoutPublicLookups).not.toMatch(/USING\s*\(\s*true\s*\)/i);

    // Non-recursive SECURITY DEFINER helpers with locked search_path
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.current_user_role()");
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.is_match_organizer(");
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.is_confirmed_match_member(");
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.is_facility_owner(");
    expect(sql).toContain("SET search_path = public, pg_temp");

    // Recursive match_members_select replaced cleanly
    expect(sql).toContain("CREATE POLICY match_members_select ON public.match_members");

    // Tier 3 venue privacy isolation (separate table + column privilege revoke + RPC)
    expect(sql).toContain("CREATE TABLE IF NOT EXISTS public.match_private_details");
    expect(sql).toContain("REVOKE SELECT ON public.matches FROM anon, authenticated;");
    const grantBlockMatch = sql.match(/GRANT SELECT \([\s\S]*?\) ON public\.matches/);
    expect(grantBlockMatch).not.toBeNull();
    expect(grantBlockMatch![0]).not.toContain("exact_venue_details");
    expect(grantBlockMatch![0]).not.toContain("meeting_instructions");
    expect(grantBlockMatch![0]).not.toContain("booking_id");
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.get_match_tier3_details(");

    // Bookings WITH CHECK policies + immutable column trigger
    expect(sql).toContain("CREATE POLICY bookings_player_cancel ON public.bookings");
    expect(sql).toContain("CREATE POLICY bookings_owner_respond ON public.bookings");
    expect(sql).toContain("CREATE POLICY bookings_super_admin_update ON public.bookings");
    expect(sql).toContain("WITH CHECK");
    expect(sql).toContain("enforce_booking_update_invariants");

    // All 7 previously policy-less RLS tables have minimum scoped policies
    for (const table of [
      "public.owners",
      "public.facility_images",
      "public.facility_slot_configs",
      "public.facility_blocked_slots",
      "public.match_invitations",
      "public.post_match_ai_feedback",
      "public.promotions_events",
    ]) {
      expect(sql).toContain(`ON ${table}`);
    }

    // Signup role restriction prevents creating privileged accounts via client insert
    expect(sql).toContain("role_key IN ('player', 'owner')");
  });
});
