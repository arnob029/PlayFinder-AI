import type { MockSession } from "@/lib/auth/mock-session";
import type {
  MatchDetailAuthenticated,
  MatchDetailParticipant,
  MatchDetailPublic,
  MatchDetailResponse,
  MatchDiscoveryData,
  MatchDiscoveryFilters,
  MatchSummary,
} from "@/lib/data/contracts";
import { MOCK_MATCH_RECORDS } from "@/lib/data/mocks/matches.mock";
import type { MatchService } from "./types";

export const mockMatchService: MatchService = {
  /**
   * Public match discovery (/matches):
   * Strictly returns Open matches and upcoming Full matches only.
   * Excludes In Progress, Completed, Verified, Cancelled, Disputed, and non-upcoming Full.
   */
  async discoverMatches(
    filters: MatchDiscoveryFilters = {},
    referenceDate: Date = new Date(),
  ): Promise<MatchDiscoveryData> {
    const nowMs = referenceDate.getTime();

    const visible: MatchSummary[] = MOCK_MATCH_RECORDS.filter((record) => {
      if (record.status === "Open") {
        // Open matches are shown in discovery
      } else if (record.status === "Full") {
        // Full matches are shown ONLY while upcoming
        if (new Date(record.startsAt).getTime() <= nowMs) {
          return false;
        }
      } else {
        // In Progress, Completed, Verified, Cancelled, Disputed are excluded
        return false;
      }

      if (
        filters.sport &&
        record.sport.toLowerCase() !== filters.sport.toLowerCase()
      ) {
        return false;
      }
      if (filters.skillLevel && record.skillLevel !== filters.skillLevel) {
        return false;
      }
      if (
        filters.area &&
        !record.generalLocation
          .toLowerCase()
          .includes(filters.area.toLowerCase())
      ) {
        return false;
      }

      return true;
    }).map((record) => {
      const confirmedCount = record.participants.filter(
        (p) => p.status === "Confirmed",
      ).length;
      return {
        matchId: record.matchId,
        sport: record.sport,
        status: record.status as "Open" | "Full",
        startsAt: record.startsAt,
        generalLocation: record.generalLocation,
        skillLevel: record.skillLevel,
        requiredPlayers: record.requiredPlayers,
        confirmedPlayers: confirmedCount,
        slotsRemaining: Math.max(0, record.requiredPlayers - confirmedCount),
        organizer: {
          displayName: record.organizer.displayName,
          username: record.organizer.username,
          avatarUrl: record.organizer.avatarUrl,
        },
      };
    });

    return {
      matches: visible,
      totalCount: visible.length,
    };
  },

  /**
   * Tiered match detail access (/matches/[matchId]):
   * - Tier 1: Unauthenticated
   * - Tier 2: Authenticated non-confirmed participant
   * - Tier 3: Confirmed participant OR authorized match organizer
   */
  async getMatchDetail(
    matchId: string,
    session: MockSession,
  ): Promise<MatchDetailResponse | null> {
    const record = MOCK_MATCH_RECORDS.find((m) => m.matchId === matchId);
    if (!record) return null;

    const confirmedParticipants = record.participants.filter(
      (p) => p.status === "Confirmed",
    );

    const basePublic: Omit<MatchDetailPublic, "accessTier"> = {
      matchId: record.matchId,
      sport: record.sport,
      status: record.status,
      startsAt: record.startsAt,
      endsAt: record.endsAt,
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

    const viewerIsOrganizer = record.organizer.userId === session.userId;
    const viewerRecord = record.participants.find(
      (p) => p.userId === session.userId,
    );
    const isConfirmedParticipant = viewerRecord?.status === "Confirmed";

    if (!isConfirmedParticipant && !viewerIsOrganizer) {
      const tier2Status: MatchDetailAuthenticated["viewerParticipantStatus"] =
        viewerRecord?.status === "Invited" || viewerRecord?.status === "Joined"
          ? viewerRecord.status
          : "none";

      return {
        accessTier: 2,
        ...basePublic,
        viewerParticipantStatus: tier2Status,
        canJoin: record.status === "Open" && tier2Status === "none",
      };
    }

    const tier3: MatchDetailParticipant = {
      accessTier: 3,
      ...basePublic,
      viewerParticipantStatus: isConfirmedParticipant ? "Confirmed" : null,
      viewerIsOrganizer,
      exactVenueDetails: record.exactVenueDetails,
      meetingInstructions: record.meetingInstructions,
      bookingReference: record.bookingReference,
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

    return tier3;
  },
};
