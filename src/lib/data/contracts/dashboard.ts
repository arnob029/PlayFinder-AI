import type {
  BookingMode,
  BookingStatus,
  MatchStatus,
  MisconductReportStatus,
  UserRole,
} from "./enums";
import type { FacilitySummary, PromotionSummary } from "./facility";

export interface LoginPayload {
  email: string;
  password: string;
}

export interface LoginResponse {
  role: UserRole;
  redirectTo: string;
}

export interface RegisterPlayerPayload {
  role: "player";
  displayName: string;
  username: string;
  email: string;
  password: string;
}

export interface RegisterOwnerPayload {
  role: "owner";
  businessName: string;
  contactName: string;
  email: string;
  password: string;
}

export interface BookingSummary {
  bookingId: string;
  facilityName: string;
  facilitySlug: string;
  startsAt: string; // ISO 8601 UTC
  endsAt: string; // ISO 8601 UTC
  status: BookingStatus;
  /** Historical price snapshot in smallest currency unit (paisa) */
  bookedPrice: number;
  currency: "BDT";
}

export interface NotificationItem {
  id: string;
  type: string;
  message: string;
  relatedEntityType: "match" | "booking" | "review" | "account" | "platform";
  relatedEntityId: string | null;
  isRead: boolean;
  createdAt: string; // ISO 8601 UTC
}

export interface PlayerDashboardMatchItem {
  matchId: string;
  sport: string;
  status: MatchStatus;
  startsAt: string;
  generalLocation: string;
  viewerIsOrganizer: boolean;
}

export interface PlayerDashboardData {
  player: {
    displayName: string;
    username: string;
    avatarUrl: string | null;
  };
  upcomingMatches: PlayerDashboardMatchItem[];
  recentBookings: BookingSummary[];
  favouriteFacilities: FacilitySummary[];
  unreadNotificationCount: number;
  notifications: NotificationItem[];
}

export interface OwnerBookingSummary {
  bookingId: string;
  playerDisplayName: string; // public display name only
  startsAt: string;
  endsAt: string;
  bookingMode: BookingMode;
  status: BookingStatus;
  bookedPrice: number;
  currency: "BDT";
}

export interface OwnerDashboardData {
  owner: {
    displayName: string;
    businessName: string;
  };
  facilities: FacilitySummary[];
  activeFacilityId: string;
  stats: {
    todayBookings: number;
    upcomingBookings: number;
    activePromotions: number;
  };
  recentBookings: OwnerBookingSummary[];
  activePromotions: PromotionSummary[];
}

export interface AdminDashboardData {
  stats: {
    pendingFacilityVerifications: number;
    openMisconductReports: number;
    openAppeals: number;
    activeUsersToday: number;
  };
  facilityQueue: {
    facilityId: string;
    name: string;
    ownerDisplayName: string;
    submittedAt: string;
    status: "pending_verification";
  }[];
  misconductReports: {
    reportId: string;
    reporterUsername: string;
    reportedUsername: string;
    matchId: string | null;
    reportType: string;
    status: MisconductReportStatus;
    createdAt: string;
  }[];
  recentAuditLog: {
    logId: string;
    actor: string;
    action: string;
    targetEntityType: string;
    targetEntityId: string;
    reason: string | null;
    newState: string | null;
    timestamp: string;
  }[];
}
