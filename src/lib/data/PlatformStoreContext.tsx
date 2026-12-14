"use client";

import * as React from "react";
import type {
  BookingMode,
  BookingRecord,
  BookingSlot,
  BookingSlotStatus,
  BookingStatus,
  CreateBookingPayload,
  CreateMatchPayload,
  FacilityDetailData,
  FacilitySummary,
  MatchDetailResponse,
  MatchStatus,
  MisconductReportStatus,
  NotificationItem,
  ParticipantStatus,
  PlayingStyle,
  PromotionSummary,
  SkillLevel,
  SportPositions,
} from "@/lib/data/contracts";
import {
  MOCK_BOOKING_SLOTS,
  MOCK_FACILITY_DETAILS,
  MOCK_PROMOTIONS,
} from "@/lib/data/mocks/facilities.mock";
import {
  MOCK_MATCH_RECORDS,
  type InternalMockMatchRecord,
} from "@/lib/data/mocks/matches.mock";
import {
  MOCK_ADMIN_DASHBOARD,
  MOCK_OWNER_DASHBOARD_BY_FACILITY,
  MOCK_PLAYER_DASHBOARD,
} from "@/lib/data/mocks/dashboards.mock";
import { MOCK_PLAYER_PROFILES } from "@/lib/data/mocks/players.mock";
import { useMockAuth } from "@/lib/auth/MockAuthContext";

export interface PlatformPlayerEditableProfile {
  displayName: string;
  username: string;
  preferredSports: string[];
  sportPositions: SportPositions;
  skillLevel: Exclude<SkillLevel, "any">;
  playingStyle: PlayingStyle;
  experience: string;
  preferredArea: string;
  preferredDistrict: string;
  availabilityWindows: string[];
  allowContactShareOnConfirmedMatch: boolean;
  allowAiMatchmakingConsent: boolean;
}

export interface PlatformInvitationItem {
  invitationId: string;
  matchId: string;
  sport: string;
  matchTitle: string;
  startsAt: string;
  generalLocation: string;
  organizerDisplayName: string;
  organizerUsername: string;
  inviteeUsername: string;
  inviteeDisplayName: string;
  status: "Pending" | "Accepted" | "Declined";
  createdAt: string;
}

export interface PlatformBlockedSlot {
  id: string;
  facilityId: string;
  date: string;
  startTime: string;
  endTime: string;
  reason: string;
}

export interface PlatformAdminUserRow {
  userId: string;
  username: string;
  displayName: string;
  role: "player" | "owner" | "super_admin";
  status: "active" | "suspended" | "banned";
  district: string;
}

export interface PlatformAuditLogRow {
  logId: string;
  actor: string;
  action: string;
  targetEntityType: string;
  targetEntityId: string;
  reason: string | null;
  newState: string | null;
  timestamp: string;
}

export interface PlatformStoreValue {
  facilities: FacilityDetailData[];
  facilitySummaries: FacilitySummary[];
  bookings: BookingRecord[];
  blockedSlots: PlatformBlockedSlot[];
  matches: InternalMockMatchRecord[];
  invitations: PlatformInvitationItem[];
  notifications: NotificationItem[];
  promotions: PromotionSummary[];
  favouriteFacilityIds: string[];
  playerProfile: PlatformPlayerEditableProfile;
  adminUsers: PlatformAdminUserRow[];
  misconductReports: {
    reportId: string;
    reporterUsername: string;
    reportedUsername: string;
    matchId: string | null;
    reportType: string;
    status: MisconductReportStatus;
    createdAt: string;
  }[];
  auditLogs: PlatformAuditLogRow[];

  // Booking actions
  getSlotsForFacilityDate: (
    slug: string,
    date: string,
    durationMin?: number,
  ) => BookingSlot[];
  createBooking: (payload: CreateBookingPayload) => BookingRecord;
  cancelBooking: (bookingId: string) => void;
  ownerRespondBooking: (
    bookingId: string,
    decision: "Confirmed" | "Rejected",
  ) => void;
  toggleFavouriteFacility: (facilityId: string) => void;

  // Match & Invitation actions
  createMatch: (payload: CreateMatchPayload) => InternalMockMatchRecord;
  linkBookingToMatch: (matchId: string, bookingId: string) => void;
  invitePlayerToMatch: (matchId: string, username: string) => void;
  respondToInvitation: (
    invitationId: string,
    decision: "Accepted" | "Declined",
  ) => void;
  requestJoinMatch: (matchId: string) => void;
  organizerUpdateParticipant: (
    matchId: string,
    participantId: string,
    nextStatus: ParticipantStatus,
    teamLabel?: string | null,
  ) => void;
  updateMatchStatus: (matchId: string, nextStatus: MatchStatus) => void;
  updateMatchDetails: (
    matchId: string,
    updates: Partial<
      Pick<
        InternalMockMatchRecord,
        "startsAt" | "endsAt" | "exactVenueDetails" | "meetingInstructions" | "description"
      >
    >,
  ) => void;
  getMatchDetailForCurrentSession: (matchId: string) => MatchDetailResponse | null;
  submitPostMatchReview: (payload: {
    matchId: string;
    reviewedUsername: string;
    teamwork: number;
    punctuality: number;
    sportsmanship: number;
    communication: number;
    reliability: number;
    comment: string;
  }) => void;
  submittedReviewKeys: string[];

  // Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Player profile
  updatePlayerProfile: (
    updates: Partial<PlatformPlayerEditableProfile>,
  ) => void;

  // Owner management
  createFacility: (facility: {
    name: string;
    division: string;
    district: string;
    area: string;
    displayAddress: string;
    sports: string[];
    groundType: "indoor_turf" | "outdoor_turf";
    bookingMode: BookingMode;
    pricePer60MinBdt: number;
    description: string;
  }) => FacilityDetailData;
  updateFacilityConfig: (
    facilityId: string,
    updates: Partial<
      Pick<
        FacilityDetailData,
        "bookingMode" | "cancellationPolicySummary" | "description" | "amenities"
      >
    >,
  ) => void;
  toggleBlockSlot: (
    facilityId: string,
    date: string,
    startTime: string,
    endTime: string,
    reason?: string,
  ) => void;
  createPromotion: (promo: {
    facilityId: string;
    title: string;
    description: string;
    endsAt: string;
    promoType: "offer" | "event" | "announcement";
  }) => void;

  // Super Admin actions
  adminVerifyFacility: (
    facilityId: string,
    decision: "active" | "suspended",
    reason?: string,
  ) => void;
  adminResolveReport: (
    reportId: string,
    nextStatus: MisconductReportStatus,
    note?: string,
  ) => void;
  adminUpdateUserStatus: (
    userId: string,
    nextStatus: "active" | "suspended" | "banned",
    reason?: string,
  ) => void;
  adminApprovePromotion: (
    promoId: string,
    status: "Active" | "Removed",
  ) => void;
}

const PlatformStoreContext = React.createContext<PlatformStoreValue | null>(
  null,
);

const INITIAL_BOOKINGS: BookingRecord[] = [
  {
    bookingId: "mock-bk-1",
    facilityId: "mock-fac-1",
    facilitySlug: "mock-turf-arena-alpha",
    facilityName: "Mock Turf Arena Alpha",
    facilityArea: "Dhanmondi",
    facilityDistrict: "Dhaka",
    playerUserId: "mock-user-player-1",
    playerDisplayName: "Mock Player One",
    startsAt: "2026-12-15T11:00:00.000Z",
    endsAt: "2026-12-15T12:00:00.000Z",
    durationMin: 60,
    bookingMode: "request",
    status: "Confirmed",
    bookedPrice: 150000,
    currency: "BDT",
    paymentStatus: "not_required_mvp",
    createdAt: "2026-11-27T01:00:00.000Z",
  },
  {
    bookingId: "mock-bk-2",
    facilityId: "mock-fac-1",
    facilitySlug: "mock-turf-arena-alpha",
    facilityName: "Mock Turf Arena Alpha",
    facilityArea: "Dhanmondi",
    facilityDistrict: "Dhaka",
    playerUserId: "mock-user-player-2",
    playerDisplayName: "Mock Player Two",
    startsAt: "2026-12-16T12:00:00.000Z",
    endsAt: "2026-12-16T13:30:00.000Z",
    durationMin: 90,
    bookingMode: "request",
    status: "Pending",
    bookedPrice: 210000,
    currency: "BDT",
    paymentStatus: "not_required_mvp",
    createdAt: "2026-12-10T08:00:00.000Z",
  },
];

const INITIAL_INVITATIONS: PlatformInvitationItem[] = [
  {
    invitationId: "mock-inv-1",
    matchId: "mock-match-open",
    sport: "football",
    matchTitle: "Evening 5v5 Turf Friendly",
    startsAt: "2026-12-20T12:00:00.000Z",
    generalLocation: "Dhanmondi, Dhaka",
    organizerDisplayName: "Mock Organizer",
    organizerUsername: "mock_organizer",
    inviteeUsername: "mock_player_three",
    inviteeDisplayName: "Mock Player Three",
    status: "Pending",
    createdAt: "2026-12-10T10:00:00.000Z",
  },
];

const INITIAL_ADMIN_USERS: PlatformAdminUserRow[] = [
  {
    userId: "mock-user-player-1",
    username: "mock_player_one",
    displayName: "Mock Player One",
    role: "player",
    status: "active",
    district: "Dhaka",
  },
  {
    userId: "mock-user-player-2",
    username: "mock_player_two",
    displayName: "Mock Player Two",
    role: "player",
    status: "active",
    district: "Dhaka",
  },
  {
    userId: "mock-user-owner-1",
    username: "mock_owner_one",
    displayName: "Mock Turf Owner",
    role: "owner",
    status: "active",
    district: "Dhaka",
  },
];

function createId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function addMinutesToTime(hhmm: string, minutes: number): string {
  const [h, m] = hhmm.split(":").map(Number);
  const total = (h || 0) * 60 + (m || 0) + minutes;
  const endH = Math.floor(total / 60) % 24;
  const endM = total % 60;
  return `${String(endH).padStart(2, "0")}:${String(endM).padStart(2, "0")}`;
}

export function PlatformStoreProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { session } = useMockAuth();

  const [facilities, setFacilities] = React.useState<FacilityDetailData[]>(
    () => [
      ...MOCK_FACILITY_DETAILS,
      {
        facilityId: "mock-fac-pending-1",
        slug: "mock-pending-turf-delta",
        name: "Mock Pending Turf Delta",
        ownerId: "mock-user-owner-1",
        verifiedType: "commercial_turf",
        groundType: "outdoor_turf",
        verificationStatus: "pending_verification",
        sports: ["football"],
        amenities: ["Floodlights", "Parking"],
        description: "Pending verification synthetic fixture for admin approval queue.",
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
      },
    ],
  );

  const [bookings, setBookings] = React.useState<BookingRecord[]>(INITIAL_BOOKINGS);
  const [blockedSlots, setBlockedSlots] = React.useState<PlatformBlockedSlot[]>([]);
  const [matches, setMatches] =
    React.useState<InternalMockMatchRecord[]>(MOCK_MATCH_RECORDS);
  const [invitations, setInvitations] =
    React.useState<PlatformInvitationItem[]>(INITIAL_INVITATIONS);
  const [notifications, setNotifications] = React.useState<NotificationItem[]>(
    MOCK_PLAYER_DASHBOARD.notifications,
  );
  const [promotions, setPromotions] = React.useState<PromotionSummary[]>(
    MOCK_PROMOTIONS.map((p) => ({ ...p, status: "Active", promoType: "offer" })),
  );
  const [favouriteFacilityIds, setFavouriteFacilityIds] = React.useState<string[]>([
    "mock-fac-1",
  ]);
  const [submittedReviewKeys, setSubmittedReviewKeys] = React.useState<string[]>([]);

  const initialPlayer = MOCK_PLAYER_PROFILES[0];
  const [playerProfile, setPlayerProfile] =
    React.useState<PlatformPlayerEditableProfile>({
      displayName: initialPlayer.displayName,
      username: initialPlayer.username,
      preferredSports: initialPlayer.preferredSports,
      sportPositions: initialPlayer.sportPositions ?? {},
      skillLevel: initialPlayer.skillLevel,
      playingStyle: initialPlayer.playingStyle ?? "balanced",
      experience: initialPlayer.experience ?? "3 years recreational turf play",
      preferredArea: initialPlayer.preferredArea ?? "Dhanmondi",
      preferredDistrict: initialPlayer.preferredDistrict ?? "Dhaka",
      availabilityWindows: initialPlayer.availabilityWindows ?? ["weekend_evening"],
      allowContactShareOnConfirmedMatch: false,
      allowAiMatchmakingConsent: true,
    });

  const [adminUsers, setAdminUsers] =
    React.useState<PlatformAdminUserRow[]>(INITIAL_ADMIN_USERS);
  const [misconductReports, setMisconductReports] = React.useState(
    MOCK_ADMIN_DASHBOARD.misconductReports,
  );
  const [auditLogs, setAuditLogs] = React.useState<PlatformAuditLogRow[]>(
    MOCK_ADMIN_DASHBOARD.recentAuditLog,
  );

  const pushNotification = React.useCallback(
    (
      type: string,
      message: string,
      relatedEntityType: NotificationItem["relatedEntityType"],
      relatedEntityId: string | null,
    ) => {
      setNotifications((prev) => [
        {
          id: createId("notif"),
          type,
          message,
          relatedEntityType,
          relatedEntityId,
          isRead: false,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
    },
    [],
  );

  const appendAuditLog = React.useCallback(
    (
      action: string,
      targetEntityType: string,
      targetEntityId: string,
      reason: string | null,
      newState: string | null,
    ) => {
      setAuditLogs((prev) => [
        {
          logId: createId("audit"),
          actor: session.username ?? "system",
          action,
          targetEntityType,
          targetEntityId,
          reason,
          newState,
          timestamp: new Date().toISOString(),
        },
        ...prev,
      ]);
    },
    [session.username],
  );

  const facilitySummaries: FacilitySummary[] = React.useMemo(
    () =>
      facilities.map((f) => ({
        facilityId: f.facilityId,
        slug: f.slug,
        name: f.name,
        ownerId: f.ownerId,
        area: f.location.area,
        district: f.location.district,
        division: f.location.division,
        sports: f.sports,
        amenities: f.amenities,
        verifiedType: f.verifiedType,
        groundType: f.groundType,
        verificationStatus: f.verificationStatus,
        ratingAvg: f.ratingAvg,
        priceFrom: f.priceInfo[0]?.pricePerSlot ?? null,
        currency: "BDT",
        imageUrl: f.images[0] ?? null,
      })),
    [facilities],
  );

  const getSlotsForFacilityDate = React.useCallback(
    (slug: string, date: string, durationMin = 60): BookingSlot[] => {
      const facility = facilities.find((f) => f.slug === slug);
      if (!facility) return [];

      // Preserve exact mock fixture slots when requesting the seeded fixture date + 60m
      if (date === "2026-12-15" && durationMin === 60 && MOCK_BOOKING_SLOTS[slug]) {
        return MOCK_BOOKING_SLOTS[slug].map((slot) => {
          const matchingBooking = bookings.find(
            (b) =>
              b.facilitySlug === slug &&
              b.startsAt.startsWith(date) &&
              (b.status === "Confirmed" || b.status === "Pending") &&
              b.startsAt.includes(slot.startTime),
          );
          const isBlocked = blockedSlots.some(
            (bs) =>
              bs.facilityId === facility.facilityId &&
              bs.date === date &&
              bs.startTime === slot.startTime,
          );
          return {
            ...slot,
            durationMin,
            status: isBlocked
              ? "blocked"
              : matchingBooking
                ? "booked"
                : slot.status,
          };
        });
      }

      const matchingTier =
        facility.priceInfo.find((p) => p.slotDurationMin === durationMin) ??
        facility.priceInfo[0];
      const basePrice = matchingTier
        ? Math.round(
            (matchingTier.pricePerSlot / matchingTier.slotDurationMin) *
              durationMin,
          )
        : 0;

      const startTimes = ["07:00", "09:00", "16:00", "17:30", "19:00", "20:30"];
      return startTimes.map((startTime, idx) => {
        const endTime = addMinutesToTime(startTime, durationMin);
        const startIsoPrefix = `${date}T`;
        const isBooked = bookings.some((b) => {
          if (b.facilityId !== facility.facilityId) return false;
          if (b.status !== "Confirmed" && b.status !== "Pending") return false;
          if (!b.startsAt.startsWith(startIsoPrefix)) return false;
          const bLocalHourMin = b.startsAt.slice(11, 16);
          return bLocalHourMin === startTime;
        });
        const isBlocked = blockedSlots.some(
          (bs) =>
            bs.facilityId === facility.facilityId &&
            bs.date === date &&
            bs.startTime === startTime,
        );
        const status: BookingSlotStatus = isBlocked
          ? "blocked"
          : isBooked
            ? "booked"
            : "available";
        return {
          slotId: `${facility.facilityId}-${date}-${durationMin}-${idx}`,
          date,
          startTime,
          endTime,
          durationMin,
          status,
          pricePerSlot: basePrice,
          currency: "BDT",
        };
      });
    },
    [facilities, bookings, blockedSlots],
  );

  const createBooking = React.useCallback(
    (payload: CreateBookingPayload): BookingRecord => {
      const facility = facilities.find(
        (f) => f.facilityId === payload.facilityId || f.slug === payload.facilitySlug,
      );
      const status: BookingStatus =
        payload.bookingMode === "instant" ? "Confirmed" : "Pending";
      const record: BookingRecord = {
        bookingId: createId("bk"),
        facilityId: payload.facilityId,
        facilitySlug: payload.facilitySlug,
        facilityName: payload.facilityName,
        facilityArea: facility?.location.area ?? "Dhaka",
        facilityDistrict: facility?.location.district ?? "Dhaka",
        playerUserId: session.userId ?? "mock-user-player-1",
        playerDisplayName: session.displayName ?? "Mock Player One",
        startsAt: `${payload.date}T${payload.startTime}:00+06:00`,
        endsAt: `${payload.date}T${payload.endTime}:00+06:00`,
        durationMin: payload.durationMin,
        bookingMode: payload.bookingMode,
        status,
        bookedPrice: payload.bookedPrice,
        currency: "BDT",
        paymentStatus: "not_required_mvp",
        createdAt: new Date().toISOString(),
        notes: payload.notes,
      };
      setBookings((prev) => [record, ...prev]);
      pushNotification(
        status === "Confirmed" ? "booking_confirmed" : "booking_requested",
        status === "Confirmed"
          ? `Instant booking confirmed at ${payload.facilityName} (${payload.date} ${payload.startTime}).`
          : `Booking request submitted for ${payload.facilityName} (${payload.date} ${payload.startTime}). Awaiting owner approval.`,
        "booking",
        record.bookingId,
      );
      return record;
    },
    [facilities, pushNotification, session.displayName, session.userId],
  );

  const cancelBooking = React.useCallback(
    (bookingId: string) => {
      if (!session.isAuthenticated || !session.userId) return;
      const target = bookings.find((b) => b.bookingId === bookingId);
      if (!target) return;
      const facility = facilities.find(
        (f) => f.facilityId === target.facilityId,
      );
      const isAuthorized =
        target.playerUserId === session.userId ||
        session.role === "super_admin" ||
        (session.role === "owner" && facility?.ownerId === session.userId);
      if (!isAuthorized) return;

      setBookings((prev) =>
        prev.map((b) =>
          b.bookingId === bookingId ? { ...b, status: "Cancelled" } : b,
        ),
      );
      pushNotification(
        "booking_cancelled",
        `Booking ${bookingId} was cancelled.`,
        "booking",
        bookingId,
      );
    },
    [bookings, facilities, pushNotification, session.isAuthenticated, session.role, session.userId],
  );

  const ownerRespondBooking = React.useCallback(
    (bookingId: string, decision: "Confirmed" | "Rejected") => {
      if (!session.isAuthenticated || !session.userId) return;
      const target = bookings.find((b) => b.bookingId === bookingId);
      if (!target) return;
      const facility = facilities.find(
        (f) => f.facilityId === target.facilityId,
      );
      const isAuthorized =
        session.role === "super_admin" ||
        (session.role === "owner" && facility?.ownerId === session.userId);
      if (!isAuthorized) return;

      setBookings((prev) =>
        prev.map((b) =>
          b.bookingId === bookingId ? { ...b, status: decision } : b,
        ),
      );
      pushNotification(
        decision === "Confirmed" ? "booking_confirmed" : "booking_rejected",
        `Your booking (${bookingId}) was ${decision.toLowerCase()} by the turf owner.`,
        "booking",
        bookingId,
      );
    },
    [bookings, facilities, pushNotification, session.isAuthenticated, session.role, session.userId],
  );

  const toggleFavouriteFacility = React.useCallback((facilityId: string) => {
    setFavouriteFacilityIds((prev) =>
      prev.includes(facilityId)
        ? prev.filter((id) => id !== facilityId)
        : [...prev, facilityId],
    );
  }, []);

  const createMatch = React.useCallback(
    (payload: CreateMatchPayload): InternalMockMatchRecord => {
      const organizerId = session.userId ?? "mock-user-player-1";
      const organizerUsername = session.username ?? "mock_player_one";
      const organizerDisplay = session.displayName ?? "Mock Player One";

      const linkedBooking = payload.bookingId
        ? bookings.find((b) => b.bookingId === payload.bookingId)
        : undefined;

      const startsAt = linkedBooking
        ? linkedBooking.startsAt
        : `${payload.date}T${payload.startTime}:00+06:00`;
      const endsAt = linkedBooking
        ? linkedBooking.endsAt
        : `${payload.date}T${payload.endTime}:00+06:00`;

      const invitedParticipants = (payload.invitedUsernames ?? [])
        .filter((u) => u !== organizerUsername)
        .map((uname) => {
          const profile = MOCK_PLAYER_PROFILES.find((p) => p.username === uname);
          return {
            participantId: createId("mp"),
            userId: `user-${uname}`,
            displayName: profile?.displayName ?? uname,
            username: uname,
            avatarUrl: profile?.avatarUrl ?? null,
            status: "Invited" as const,
            teamLabel: null,
          };
        });

      const matchId = createId("match");
      const newMatch: InternalMockMatchRecord = {
        matchId,
        sport: payload.sport,
        status: payload.status ?? "Open",
        startsAt,
        endsAt,
        timeZone: "Asia/Dhaka",
        generalLocation: linkedBooking
          ? `${linkedBooking.facilityArea}, ${linkedBooking.facilityDistrict}`
          : `${payload.area}, ${payload.district}`,
        skillLevel: payload.skillLevel,
        requiredPlayers: payload.requiredPlayers,
        description: payload.description,
        organizer: {
          userId: organizerId,
          displayName: organizerDisplay,
          username: organizerUsername,
          avatarUrl: null,
        },
        exactVenueDetails: linkedBooking
          ? `${linkedBooking.facilityName}, ${linkedBooking.facilityArea}, ${linkedBooking.facilityDistrict}`
          : payload.exactVenueDetails || `${payload.area}, ${payload.district} (TBD)`,
        meetingInstructions: payload.meetingInstructions,
        bookingReference: linkedBooking ? linkedBooking.bookingId : payload.bookingId,
        participants: [
          {
            participantId: createId("mp"),
            userId: organizerId,
            displayName: organizerDisplay,
            username: organizerUsername,
            avatarUrl: null,
            status: "Confirmed",
            teamLabel: "Team A",
          },
          ...invitedParticipants,
        ],
      };

      setMatches((prev) => [newMatch, ...prev]);

      if (invitedParticipants.length > 0) {
        const createdInvites: PlatformInvitationItem[] = invitedParticipants.map(
          (p) => ({
            invitationId: createId("inv"),
            matchId,
            sport: newMatch.sport,
            matchTitle: payload.title || `${newMatch.sport} match`,
            startsAt: newMatch.startsAt,
            generalLocation: newMatch.generalLocation,
            organizerDisplayName: organizerDisplay,
            organizerUsername,
            inviteeUsername: p.username,
            inviteeDisplayName: p.displayName,
            status: "Pending",
            createdAt: new Date().toISOString(),
          }),
        );
        setInvitations((prev) => [...createdInvites, ...prev]);
        pushNotification(
          "match_invitation_sent",
          `Sent ${invitedParticipants.length} match invitation(s) for ${newMatch.sport}.`,
          "match",
          matchId,
        );
      }

      return newMatch;
    },
    [bookings, pushNotification, session.displayName, session.userId, session.username],
  );

  const linkBookingToMatch = React.useCallback(
    (matchId: string, bookingId: string) => {
      if (!session.isAuthenticated || !session.userId) return;
      const match = matches.find((m) => m.matchId === matchId);
      const booking = bookings.find((b) => b.bookingId === bookingId);
      if (!match || !booking) return;
      const isOrganizer =
        match.organizer.userId === session.userId ||
        match.organizer.username === session.username;
      const ownsBooking = booking.playerUserId === session.userId;
      if (session.role !== "super_admin" && (!isOrganizer || !ownsBooking)) {
        return;
      }

      setMatches((prev) =>
        prev.map((m) =>
          m.matchId === matchId
            ? {
                ...m,
                bookingReference: booking.bookingId,
                startsAt: booking.startsAt,
                endsAt: booking.endsAt,
                generalLocation: `${booking.facilityArea}, ${booking.facilityDistrict}`,
                exactVenueDetails: `${booking.facilityName}, ${booking.facilityArea}, ${booking.facilityDistrict}`,
                status: m.status === "Draft" ? "Open" : m.status,
              }
            : m,
        ),
      );
      pushNotification(
        "match_booking_updated",
        `Venue and schedule synced from booking ${booking.bookingId} (${booking.facilityName}).`,
        "match",
        matchId,
      );
    },
    [bookings, matches, pushNotification, session.isAuthenticated, session.role, session.userId, session.username],
  );

  const invitePlayerToMatch = React.useCallback(
    (matchId: string, username: string) => {
      if (!session.isAuthenticated || !session.userId) return;
      const match = matches.find((m) => m.matchId === matchId);
      if (!match) return;
      const isAuthorized =
        match.organizer.userId === session.userId ||
        match.organizer.username === session.username ||
        session.role === "super_admin";
      if (!isAuthorized) return;

      const profile = MOCK_PLAYER_PROFILES.find((p) => p.username === username);
      const displayName = profile?.displayName ?? username;

      setMatches((prev) =>
        prev.map((m) => {
          if (m.matchId !== matchId) return m;
          if (m.participants.some((p) => p.username === username)) return m;
          return {
            ...m,
            participants: [
              ...m.participants,
              {
                participantId: createId("mp"),
                userId: `user-${username}`,
                displayName,
                username,
                avatarUrl: profile?.avatarUrl ?? null,
                status: "Invited", // Pending invitation does NOT count as confirmed roster member
                teamLabel: null,
              },
            ],
          };
        }),
      );

      setInvitations((prev) => [
        {
          invitationId: createId("inv"),
          matchId,
          sport: match.sport,
          matchTitle: `${match.sport} match`,
          startsAt: match.startsAt,
          generalLocation: match.generalLocation,
          organizerDisplayName: match.organizer.displayName,
          organizerUsername: match.organizer.username,
          inviteeUsername: username,
          inviteeDisplayName: displayName,
          status: "Pending",
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);

      pushNotification(
        "match_invitation",
        `Invited @${username} to ${match.sport} match in ${match.generalLocation}.`,
        "match",
        matchId,
      );
    },
    [matches, pushNotification, session.isAuthenticated, session.role, session.userId, session.username],
  );

  const respondToInvitation = React.useCallback(
    (invitationId: string, decision: "Accepted" | "Declined") => {
      if (!session.isAuthenticated) return;
      const invite = invitations.find((i) => i.invitationId === invitationId);
      if (!invite) return;

      setInvitations((prev) =>
        prev.map((i) =>
          i.invitationId === invitationId ? { ...i, status: decision } : i,
        ),
      );

      setMatches((prev) =>
        prev.map((m) => {
          if (m.matchId !== invite.matchId) return m;
          const updatedParticipants =
            decision === "Accepted"
              ? m.participants.map((p) =>
                  p.username === invite.inviteeUsername
                    ? { ...p, status: "Confirmed" as const }
                    : p,
                )
              : m.participants.filter(
                  (p) => p.username !== invite.inviteeUsername,
                );
          return { ...m, participants: updatedParticipants };
        }),
      );

      pushNotification(
        decision === "Accepted" ? "invitation_accepted" : "invitation_declined",
        `@${invite.inviteeUsername} ${decision.toLowerCase()} the invitation for ${invite.sport}.`,
        "match",
        invite.matchId,
      );
    },
    [invitations, pushNotification, session.isAuthenticated],
  );

  const requestJoinMatch = React.useCallback(
    (matchId: string) => {
      if (!session.isAuthenticated || !session.userId || !session.username) {
        return;
      }
      setMatches((prev) =>
        prev.map((m) => {
          if (m.matchId !== matchId) return m;
          if (m.participants.some((p) => p.userId === session.userId)) return m;
          return {
            ...m,
            participants: [
              ...m.participants,
              {
                participantId: createId("mp"),
                userId: session.userId!,
                displayName: session.displayName ?? session.username!,
                username: session.username!,
                avatarUrl: null,
                status: "Joined",
                teamLabel: null,
              },
            ],
          };
        }),
      );
      pushNotification(
        "match_join_requested",
        `Join request submitted for match ${matchId}.`,
        "match",
        matchId,
      );
    },
    [pushNotification, session],
  );

  const organizerUpdateParticipant = React.useCallback(
    (
      matchId: string,
      participantId: string,
      nextStatus: ParticipantStatus,
      teamLabel?: string | null,
    ) => {
      if (!session.isAuthenticated || !session.userId) return;
      const targetMatch = matches.find((m) => m.matchId === matchId);
      if (!targetMatch) return;
      const isAuthorized =
        targetMatch.organizer.userId === session.userId ||
        targetMatch.organizer.username === session.username ||
        session.role === "super_admin";
      if (!isAuthorized) return;

      setMatches((prev) =>
        prev.map((m) => {
          if (m.matchId !== matchId) return m;
          return {
            ...m,
            participants: m.participants.map((p) =>
              p.participantId === participantId
                ? {
                    ...p,
                    status: nextStatus,
                    teamLabel:
                      teamLabel !== undefined ? teamLabel : p.teamLabel,
                  }
                : p,
            ),
          };
        }),
      );
      pushNotification(
        "match_roster_updated",
        `Roster updated in match ${matchId} (${nextStatus}).`,
        "match",
        matchId,
      );
    },
    [matches, pushNotification, session.isAuthenticated, session.role, session.userId, session.username],
  );

  const updateMatchStatus = React.useCallback(
    (matchId: string, nextStatus: MatchStatus) => {
      if (!session.isAuthenticated || !session.userId) return;
      const targetMatch = matches.find((m) => m.matchId === matchId);
      if (!targetMatch) return;
      const isAuthorized =
        targetMatch.organizer.userId === session.userId ||
        targetMatch.organizer.username === session.username ||
        session.role === "super_admin";
      if (!isAuthorized) return;

      setMatches((prev) =>
        prev.map((m) =>
          m.matchId === matchId ? { ...m, status: nextStatus } : m,
        ),
      );
      const messageMap: Partial<Record<MatchStatus, string>> = {
        Cancelled: `Match ${matchId} has been cancelled.`,
        Completed: `Match ${matchId} marked as completed. Verification pending.`,
        Verified: `Match ${matchId} is verified! Post-match participant feedback is now open.`,
        Confirmed: `Match ${matchId} is confirmed.`,
      };
      pushNotification(
        `match_${nextStatus.toLowerCase().replace(/\s+/g, "_")}`,
        messageMap[nextStatus] ?? `Match ${matchId} status updated to ${nextStatus}.`,
        "match",
        matchId,
      );
    },
    [matches, pushNotification, session.isAuthenticated, session.role, session.userId, session.username],
  );

  const updateMatchDetails = React.useCallback(
    (
      matchId: string,
      updates: Partial<
        Pick<
          InternalMockMatchRecord,
          "startsAt" | "endsAt" | "exactVenueDetails" | "meetingInstructions" | "description"
        >
      >,
    ) => {
      if (!session.isAuthenticated || !session.userId) return;
      const targetMatch = matches.find((m) => m.matchId === matchId);
      if (!targetMatch) return;
      const isAuthorized =
        targetMatch.organizer.userId === session.userId ||
        targetMatch.organizer.username === session.username ||
        session.role === "super_admin";
      if (!isAuthorized) return;

      setMatches((prev) =>
        prev.map((m) => (m.matchId === matchId ? { ...m, ...updates } : m)),
      );
      pushNotification(
        "match_details_updated",
        `Schedule or venue details updated for match ${matchId}.`,
        "match",
        matchId,
      );
    },
    [matches, pushNotification, session.isAuthenticated, session.role, session.userId, session.username],
  );

  const getMatchDetailForCurrentSession = React.useCallback(
    (matchId: string): MatchDetailResponse | null => {
      const record = matches.find((m) => m.matchId === matchId);
      if (!record) return null;

      const confirmedParticipants = record.participants.filter(
        (p) => p.status === "Confirmed",
      );

      const linkedBookingRecord = record.bookingReference
        ? bookings.find((b) => b.bookingId === record.bookingReference)
        : undefined;

      const basePublic = {
        matchId: record.matchId,
        sport: record.sport,
        status: record.status,
        startsAt: linkedBookingRecord?.startsAt ?? record.startsAt,
        endsAt: linkedBookingRecord?.endsAt ?? record.endsAt,
        timeZone: record.timeZone,
        generalLocation: record.generalLocation,
        skillLevel: record.skillLevel,
        requiredPlayers: record.requiredPlayers,
        confirmedPlayers: confirmedParticipants.length,
        description: record.description,
        organizer: {
          displayName: record.organizer.displayName,
          username: record.organizer.username,
          avatarUrl: record.organizer.avatarUrl,
        },
      };

      if (!session.isAuthenticated || !session.userId) {
        return {
          accessTier: 1,
          ...basePublic,
        };
      }

      const viewerIsOrganizer =
        record.organizer.userId === session.userId ||
        record.organizer.username === session.username;
      const viewerRecord = record.participants.find(
        (p) => p.userId === session.userId || p.username === session.username,
      );
      const isConfirmedParticipant = viewerRecord?.status === "Confirmed";

      if (!isConfirmedParticipant && !viewerIsOrganizer) {
        const tier2Status =
          viewerRecord?.status === "Invited" || viewerRecord?.status === "Joined"
            ? viewerRecord.status
            : "none";

        return {
          accessTier: 2,
          ...basePublic,
          viewerParticipantStatus: tier2Status,
          canJoin:
            (record.status === "Open" || record.status === "Recruiting") &&
            tier2Status === "none",
        };
      }

      return {
        accessTier: 3,
        ...basePublic,
        viewerParticipantStatus: isConfirmedParticipant ? "Confirmed" : null,
        viewerIsOrganizer,
        exactVenueDetails: linkedBookingRecord
          ? `${linkedBookingRecord.facilityName}, ${linkedBookingRecord.facilityArea}, ${linkedBookingRecord.facilityDistrict}`
          : record.exactVenueDetails,
        meetingInstructions: record.meetingInstructions,
        bookingReference: record.bookingReference,
        linkedBooking: linkedBookingRecord
          ? {
              bookingId: linkedBookingRecord.bookingId,
              facilityName: linkedBookingRecord.facilityName,
              facilitySlug: linkedBookingRecord.facilitySlug,
              status: linkedBookingRecord.status,
              startsAt: linkedBookingRecord.startsAt,
              endsAt: linkedBookingRecord.endsAt,
            }
          : null,
        participants: confirmedParticipants.map((p) => ({
          participantId: p.participantId,
          displayName: p.displayName,
          username: p.username,
          avatarUrl: p.avatarUrl,
          status: "Confirmed" as const,
          teamLabel: p.teamLabel,
        })),
        ...(viewerIsOrganizer
          ? {
              organizerManagedParticipants: record.participants
                .filter((p) => p.status === "Invited" || p.status === "Joined")
                .map((p) => ({
                  participantId: p.participantId,
                  displayName: p.displayName,
                  username: p.username,
                  avatarUrl: p.avatarUrl,
                  status: p.status as "Invited" | "Joined",
                })),
            }
          : {}),
        canWriteReview: record.status === "Verified" && isConfirmedParticipant,
      };
    },
    [bookings, matches, session],
  );

  const submitPostMatchReview = React.useCallback(
    (payload: {
      matchId: string;
      reviewedUsername: string;
      teamwork: number;
      punctuality: number;
      sportsmanship: number;
      communication: number;
      reliability: number;
      comment: string;
    }) => {
      const key = `${payload.matchId}:${payload.reviewedUsername}`;
      setSubmittedReviewKeys((prev) =>
        prev.includes(key) ? prev : [...prev, key],
      );
      pushNotification(
        "review_submitted",
        `Verified post-match feedback submitted for @${payload.reviewedUsername}.`,
        "review",
        payload.matchId,
      );
    },
    [pushNotification],
  );

  const markNotificationRead = React.useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
    );
  }, []);

  const markAllNotificationsRead = React.useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }, []);

  const updatePlayerProfile = React.useCallback(
    (updates: Partial<PlatformPlayerEditableProfile>) => {
      setPlayerProfile((prev) => ({ ...prev, ...updates }));
    },
    [],
  );

  const createFacility = React.useCallback(
    (input: {
      name: string;
      division: string;
      district: string;
      area: string;
      displayAddress: string;
      sports: string[];
      groundType: "indoor_turf" | "outdoor_turf";
      bookingMode: BookingMode;
      pricePer60MinBdt: number;
      description: string;
    }): FacilityDetailData => {
      const id = createId("fac");
      const slug = `${input.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")}-${id.slice(-4)}`;
      const created: FacilityDetailData = {
        facilityId: id,
        slug,
        name: input.name,
        ownerId: session.userId ?? "mock-user-owner-1",
        verifiedType: "commercial_turf",
        groundType: input.groundType,
        verificationStatus: "pending_verification",
        sports: input.sports,
        amenities: ["Floodlights", "Parking"],
        description: input.description,
        location: {
          area: input.area,
          district: input.district,
          division: input.division,
          lat: 23.8103,
          lng: 90.4125,
          displayAddress: input.displayAddress,
          timeZone: "Asia/Dhaka",
        },
        priceInfo: [
          {
            slotDurationMin: 60,
            pricePerSlot: Math.round(input.pricePer60MinBdt * 100),
            currency: "BDT",
          },
        ],
        openingHours: [
          { day: "Friday", open: "06:00", close: "23:00", closed: false },
          { day: "Saturday", open: "06:00", close: "23:00", closed: false },
        ],
        contact: {},
        images: [],
        ratingAvg: null,
        reviewCount: 0,
        promotions: [],
        bookingMode: input.bookingMode,
      };
      setFacilities((prev) => [created, ...prev]);
      return created;
    },
    [session.userId],
  );

  const updateFacilityConfig = React.useCallback(
    (
      facilityId: string,
      updates: Partial<
        Pick<
          FacilityDetailData,
          "bookingMode" | "cancellationPolicySummary" | "description" | "amenities"
        >
      >,
    ) => {
      if (!session.isAuthenticated || !session.userId) return;
      const facility = facilities.find((f) => f.facilityId === facilityId);
      if (!facility) return;
      const isAuthorized =
        session.role === "super_admin" ||
        (session.role === "owner" && facility.ownerId === session.userId);
      if (!isAuthorized) return;

      setFacilities((prev) =>
        prev.map((f) => (f.facilityId === facilityId ? { ...f, ...updates } : f)),
      );
    },
    [facilities, session.isAuthenticated, session.role, session.userId],
  );

  const toggleBlockSlot = React.useCallback(
    (
      facilityId: string,
      date: string,
      startTime: string,
      endTime: string,
      reason = "Owner maintenance block",
    ) => {
      if (!session.isAuthenticated || !session.userId) return;
      const facility = facilities.find((f) => f.facilityId === facilityId);
      if (!facility) return;
      const isAuthorized =
        session.role === "super_admin" ||
        (session.role === "owner" && facility.ownerId === session.userId);
      if (!isAuthorized) return;

      setBlockedSlots((prev) => {
        const exists = prev.some(
          (b) =>
            b.facilityId === facilityId &&
            b.date === date &&
            b.startTime === startTime,
        );
        if (exists) {
          return prev.filter(
            (b) =>
              !(
                b.facilityId === facilityId &&
                b.date === date &&
                b.startTime === startTime
              ),
          );
        }
        return [
          ...prev,
          { id: createId("blk"), facilityId, date, startTime, endTime, reason },
        ];
      });
    },
    [facilities, session.isAuthenticated, session.role, session.userId],
  );

  const createPromotion = React.useCallback(
    (promo: {
      facilityId: string;
      title: string;
      description: string;
      endsAt: string;
      promoType: "offer" | "event" | "announcement";
    }) => {
      const facility = facilities.find((f) => f.facilityId === promo.facilityId);
      setPromotions((prev) => [
        {
          id: createId("promo"),
          facilityId: promo.facilityId,
          facilityName: facility?.name ?? "Turf Facility",
          facilitySlug: facility?.slug ?? "",
          title: promo.title,
          description: promo.description,
          endsAt: promo.endsAt,
          isSponsored: true,
          promoType: promo.promoType,
          status: "Pending",
        },
        ...prev,
      ]);
    },
    [facilities],
  );

  const adminVerifyFacility = React.useCallback(
    (facilityId: string, decision: "active" | "suspended", reason?: string) => {
      if (
        !session.isAuthenticated ||
        session.role !== "super_admin"
      ) {
        return;
      }
      setFacilities((prev) =>
        prev.map((f) =>
          f.facilityId === facilityId
            ? { ...f, verificationStatus: decision }
            : f,
        ),
      );
      appendAuditLog(
        decision === "active" ? "facility_verified" : "facility_suspended",
        "facility",
        facilityId,
        reason ?? null,
        decision,
      );
    },
    [appendAuditLog, session.isAuthenticated, session.role],
  );

  const adminResolveReport = React.useCallback(
    (
      reportId: string,
      nextStatus: MisconductReportStatus,
      note?: string,
    ) => {
      if (
        !session.isAuthenticated ||
        session.role !== "super_admin"
      ) {
        return;
      }
      setMisconductReports((prev) =>
        prev.map((r) =>
          r.reportId === reportId ? { ...r, status: nextStatus } : r,
        ),
      );
      appendAuditLog(
        "misconduct_report_updated",
        "misconduct_report",
        reportId,
        note ?? null,
        nextStatus,
      );
    },
    [appendAuditLog, session.isAuthenticated, session.role],
  );

  const adminUpdateUserStatus = React.useCallback(
    (
      userId: string,
      nextStatus: "active" | "suspended" | "banned",
      reason?: string,
    ) => {
      if (!session.isAuthenticated || session.role !== "super_admin") {
        return;
      }
      setAdminUsers((prev) =>
        prev.map((u) => (u.userId === userId ? { ...u, status: nextStatus } : u)),
      );
      appendAuditLog(
        `user_${nextStatus}`,
        "user",
        userId,
        reason ?? null,
        nextStatus,
      );
    },
    [appendAuditLog, session.isAuthenticated, session.role],
  );

  const adminApprovePromotion = React.useCallback(
    (promoId: string, status: "Active" | "Removed") => {
      if (!session.isAuthenticated || session.role !== "super_admin") {
        return;
      }
      setPromotions((prev) =>
        prev.map((p) => (p.id === promoId ? { ...p, status } : p)),
      );
      appendAuditLog(
        status === "Active" ? "promotion_approved" : "promotion_removed",
        "promotion",
        promoId,
        null,
        status,
      );
    },
    [appendAuditLog, session.isAuthenticated, session.role],
  );

  const value: PlatformStoreValue = React.useMemo(
    () => ({
      facilities,
      facilitySummaries,
      bookings,
      blockedSlots,
      matches,
      invitations,
      notifications,
      promotions,
      favouriteFacilityIds,
      playerProfile,
      adminUsers,
      misconductReports,
      auditLogs,
      getSlotsForFacilityDate,
      createBooking,
      cancelBooking,
      ownerRespondBooking,
      toggleFavouriteFacility,
      createMatch,
      linkBookingToMatch,
      invitePlayerToMatch,
      respondToInvitation,
      requestJoinMatch,
      organizerUpdateParticipant,
      updateMatchStatus,
      updateMatchDetails,
      getMatchDetailForCurrentSession,
      submitPostMatchReview,
      submittedReviewKeys,
      markNotificationRead,
      markAllNotificationsRead,
      updatePlayerProfile,
      createFacility,
      updateFacilityConfig,
      toggleBlockSlot,
      createPromotion,
      adminVerifyFacility,
      adminResolveReport,
      adminUpdateUserStatus,
      adminApprovePromotion,
    }),
    [
      facilities,
      facilitySummaries,
      bookings,
      blockedSlots,
      matches,
      invitations,
      notifications,
      promotions,
      favouriteFacilityIds,
      playerProfile,
      adminUsers,
      misconductReports,
      auditLogs,
      getSlotsForFacilityDate,
      createBooking,
      cancelBooking,
      ownerRespondBooking,
      toggleFavouriteFacility,
      createMatch,
      linkBookingToMatch,
      invitePlayerToMatch,
      respondToInvitation,
      requestJoinMatch,
      organizerUpdateParticipant,
      updateMatchStatus,
      updateMatchDetails,
      getMatchDetailForCurrentSession,
      submitPostMatchReview,
      submittedReviewKeys,
      markNotificationRead,
      markAllNotificationsRead,
      updatePlayerProfile,
      createFacility,
      updateFacilityConfig,
      toggleBlockSlot,
      createPromotion,
      adminVerifyFacility,
      adminResolveReport,
      adminUpdateUserStatus,
      adminApprovePromotion,
    ],
  );

  return (
    <PlatformStoreContext.Provider value={value}>
      {children}
    </PlatformStoreContext.Provider>
  );
}

export function usePlatformStore(): PlatformStoreValue {
  const ctx = React.useContext(PlatformStoreContext);
  if (!ctx) {
    throw new Error(
      "usePlatformStore must be used within a PlatformStoreProvider",
    );
  }
  return ctx;
}

export function useOptionalPlatformStore(): PlatformStoreValue | null {
  return React.useContext(PlatformStoreContext);
}

export { MOCK_OWNER_DASHBOARD_BY_FACILITY };
