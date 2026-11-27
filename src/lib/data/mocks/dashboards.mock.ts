import type {
  AdminDashboardData,
  OwnerDashboardData,
  PlayerDashboardData,
} from "@/lib/data/contracts";
import { MOCK_FACILITIES, MOCK_PROMOTIONS } from "./facilities.mock";

export const MOCK_DASHBOARD_DATA_ORIGIN = "SYNTHETIC_MOCK_DATA_ONLY" as const;

export const MOCK_PLAYER_DASHBOARD: PlayerDashboardData = {
  player: {
    displayName: "Mock Player One",
    username: "mock_player_one",
    avatarUrl: null,
  },
  upcomingMatches: [
    {
      matchId: "mock-match-open",
      sport: "football",
      status: "Open",
      startsAt: "2026-12-20T12:00:00.000Z",
      generalLocation: "Dhanmondi, Dhaka",
      viewerIsOrganizer: false,
    },
  ],
  recentBookings: [
    {
      bookingId: "mock-bk-1",
      facilityName: "Mock Turf Arena Alpha",
      facilitySlug: "mock-turf-arena-alpha",
      startsAt: "2026-12-15T11:00:00.000Z",
      endsAt: "2026-12-15T12:00:00.000Z",
      status: "Confirmed",
      bookedPrice: 150000,
      currency: "BDT",
    },
  ],
  favouriteFacilities: [MOCK_FACILITIES[0]],
  unreadNotificationCount: 1,
  notifications: [
    {
      id: "mock-notif-1",
      type: "booking_confirmed",
      message: "Your mock booking at Mock Turf Arena Alpha is confirmed.",
      relatedEntityType: "booking",
      relatedEntityId: "mock-bk-1",
      isRead: false,
      createdAt: "2026-11-27T01:00:00.000Z",
    },
  ],
};

export const MOCK_OWNER_DASHBOARD_BY_FACILITY: Record<string, OwnerDashboardData> = {
  "mock-fac-1": {
    owner: {
      displayName: "Mock Turf Owner",
      businessName: "Mock Sports Ventures",
    },
    facilities: [MOCK_FACILITIES[0], MOCK_FACILITIES[2]],
    activeFacilityId: "mock-fac-1",
    stats: {
      todayBookings: 2,
      upcomingBookings: 6,
      activePromotions: 1,
    },
    recentBookings: [
      {
        bookingId: "mock-bk-1",
        playerDisplayName: "Mock Player One",
        startsAt: "2026-12-15T11:00:00.000Z",
        endsAt: "2026-12-15T12:00:00.000Z",
        bookingMode: "request",
        status: "Confirmed",
        bookedPrice: 150000,
        currency: "BDT",
      },
    ],
    activePromotions: [MOCK_PROMOTIONS[0]],
  },
  "mock-fac-3": {
    owner: {
      displayName: "Mock Turf Owner",
      businessName: "Mock Sports Ventures",
    },
    facilities: [MOCK_FACILITIES[0], MOCK_FACILITIES[2]],
    activeFacilityId: "mock-fac-3",
    stats: {
      todayBookings: 0,
      upcomingBookings: 0,
      activePromotions: 0,
    },
    recentBookings: [],
    activePromotions: [],
  },
};

export const MOCK_ADMIN_DASHBOARD: AdminDashboardData = {
  stats: {
    pendingFacilityVerifications: 1,
    openMisconductReports: 1,
    openAppeals: 0,
    activeUsersToday: 42,
  },
  facilityQueue: [
    {
      facilityId: "mock-fac-pending-1",
      name: "Mock Pending Turf Delta",
      ownerDisplayName: "Mock Turf Owner",
      submittedAt: "2026-11-26T10:00:00.000Z",
      status: "pending_verification",
    },
  ],
  misconductReports: [
    {
      reportId: "mock-rep-1",
      reporterUsername: "mock_player_one",
      reportedUsername: "mock_player_two",
      matchId: "mock-match-verified",
      reportType: "unsportsmanlike_conduct",
      status: "Under Review",
      createdAt: "2026-11-25T14:00:00.000Z",
    },
  ],
  recentAuditLog: [
    {
      logId: "mock-audit-1",
      actor: "mock_super_admin",
      action: "facility_verified",
      targetEntityType: "facility",
      targetEntityId: "mock-fac-1",
      reason: "Initial mock verification",
      newState: "active",
      timestamp: "2026-11-24T08:00:00.000Z",
    },
  ],
};
