import type { MatchStatus, ParticipantStatus, SkillLevel } from "./enums";

/** Public discovery card: only Open and upcoming Full appear on /matches */
export interface MatchSummary {
  matchId: string;
  sport: string;
  status: Extract<MatchStatus, "Open" | "Full">;
  startsAt: string; // ISO 8601 UTC
  generalLocation: string; // area + district only
  skillLevel: SkillLevel;
  requiredPlayers: number;
  confirmedPlayers: number;
  slotsRemaining: number;
  organizer: {
    displayName: string;
    username: string;
    avatarUrl: string | null;
  };
}

export interface MatchDiscoveryFilters {
  sport?: string;
  skillLevel?: SkillLevel;
  area?: string;
}

export interface MatchDiscoveryData {
  matches: MatchSummary[];
  totalCount: number;
}

export interface CreateMatchPayload {
  sport: string;
  area: string;
  district: string;
  division: string;
  /** Nullable FK to optional facility booking (ADR-006) */
  bookingId: string | null;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  requiredPlayers: number;
  skillLevel: SkillLevel;
  description: string | null;
  /** PRIVATE — Tier 3 only */
  meetingInstructions: string | null;
  /** PRIVATE — Tier 3 only */
  exactVenueDetails: string | null;
}

/** Tier 1 — Public view (always safe for unauthenticated / non-participating viewers) */
export interface MatchDetailPublic {
  accessTier: 1;
  matchId: string;
  sport: string;
  status: MatchStatus;
  startsAt: string; // ISO 8601 UTC
  endsAt: string; // ISO 8601 UTC
  timeZone: string;
  generalLocation: string;
  skillLevel: SkillLevel;
  requiredPlayers: number;
  confirmedPlayers: number;
  description: string | null;
  organizer: {
    displayName: string;
    username: string;
    avatarUrl: string | null;
  };
}

/** Tier 2 — Authenticated non-confirmed participant */
export interface MatchDetailAuthenticated extends Omit<MatchDetailPublic, "accessTier"> {
  accessTier: 2;
  viewerParticipantStatus: "none" | Extract<ParticipantStatus, "Invited" | "Joined">;
  canJoin: boolean;
}

/** Tier 3 — Confirmed participant OR authorized match organizer */
export interface MatchDetailParticipant extends Omit<MatchDetailPublic, "accessTier"> {
  accessTier: 3;
  viewerParticipantStatus: "Confirmed" | null;
  viewerIsOrganizer: boolean;
  /** PRIVATE — Tier 3 only */
  exactVenueDetails: string;
  /** PRIVATE — Tier 3 only */
  meetingInstructions: string | null;
  /** PRIVATE — Tier 3 only */
  bookingReference: string | null;
  /** Regular participant list contains ONLY Confirmed participants */
  participants: {
    participantId: string;
    displayName: string;
    username: string;
    avatarUrl: string | null;
    status: "Confirmed";
    teamLabel: string | null;
  }[];
  /** Organizer-only unconfirmed list; never exposed to ordinary participants */
  organizerManagedParticipants?: {
    participantId: string;
    displayName: string;
    username: string;
    avatarUrl: string | null;
    status: Extract<ParticipantStatus, "Invited" | "Joined">;
  }[];
  /** True only when match status is Verified and viewer is a Confirmed participant */
  canWriteReview: boolean;
}

export type MatchDetailResponse =
  | MatchDetailPublic
  | MatchDetailAuthenticated
  | MatchDetailParticipant;
