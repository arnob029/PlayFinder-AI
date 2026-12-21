import type {
  MatchStatus,
  ParticipantStatus,
  SkillLevel,
} from "@/lib/data/contracts";

export const MOCK_MATCH_DATA_ORIGIN = "SYNTHETIC_MOCK_DATA_ONLY" as const;

export interface InternalMockMatchRecord {
  matchId: string;
  sport: string;
  status: MatchStatus;
  startsAt: string;
  endsAt: string;
  timeZone: string;
  generalLocation: string;
  skillLevel: SkillLevel;
  requiredPlayers: number;
  description: string | null;
  organizer: {
    userId: string;
    displayName: string;
    username: string;
    avatarUrl: string | null;
  };
  /** Tier 3 private fields — never exposed to Tier 1/2 */
  exactVenueDetails: string;
  meetingInstructions: string | null;
  bookingReference: string | null;
  participants: {
    participantId: string;
    userId: string;
    displayName: string;
    username: string;
    avatarUrl: string | null;
    status: ParticipantStatus;
    teamLabel: string | null;
  }[];
}

export const MOCK_MATCH_RECORDS: InternalMockMatchRecord[] = [
  {
    matchId: "mock-match-open",
    sport: "football",
    status: "Open",
    startsAt: "2026-12-20T12:00:00.000Z",
    endsAt: "2026-12-20T13:30:00.000Z",
    timeZone: "Asia/Dhaka",
    generalLocation: "Dhanmondi, Dhaka",
    skillLevel: "intermediate",
    requiredPlayers: 10,
    description: "Open 5v5 match.",
    organizer: {
      userId: "mock-user-organizer-1",
      displayName: "Match Organizer",
      username: "mock_organizer",
      avatarUrl: null,
    },
    exactVenueDetails: "Private venue: Pitch 2, Turf Arena Alpha",
    meetingInstructions: "PRIVATE: Meet at Gate B 15 minutes early.",
    bookingReference: "MOCK-BK-1001",
    participants: [
      {
        participantId: "mp-1",
        userId: "mock-user-player-1",
        displayName: "Player One",
        username: "mock_player_one",
        avatarUrl: null,
        status: "Confirmed",
        teamLabel: "Team A",
      },
      {
        participantId: "mp-2",
        userId: "mock-user-player-2",
        displayName: "Player Two",
        username: "mock_player_two",
        avatarUrl: null,
        status: "Joined", // Unconfirmed — must NOT appear in Tier 3 regular participant list
        teamLabel: null,
      },
      {
        participantId: "mp-3",
        userId: "mock-user-player-3",
        displayName: "Player Three",
        username: "mock_player_three",
        avatarUrl: null,
        status: "Invited", // Unconfirmed — organizer-only
        teamLabel: null,
      },
    ],
  },
  {
    matchId: "mock-match-full-upcoming",
    sport: "cricket",
    status: "Full",
    startsAt: "2026-12-22T10:00:00.000Z",
    endsAt: "2026-12-22T12:00:00.000Z",
    timeZone: "Asia/Dhaka",
    generalLocation: "Mirpur, Dhaka",
    skillLevel: "advanced",
    requiredPlayers: 2,
    description: "Upcoming match with a full roster.",
    organizer: {
      userId: "mock-user-organizer-1",
      displayName: "Match Organizer",
      username: "mock_organizer",
      avatarUrl: null,
    },
    exactVenueDetails: "Private venue: Nets 1, Mirpur Turf",
    meetingInstructions: null,
    bookingReference: null,
    participants: [
      {
        participantId: "mp-4",
        userId: "mock-user-player-1",
        displayName: "Player One",
        username: "mock_player_one",
        avatarUrl: null,
        status: "Confirmed",
        teamLabel: null,
      },
      {
        participantId: "mp-5",
        userId: "mock-user-player-2",
        displayName: "Player Two",
        username: "mock_player_two",
        avatarUrl: null,
        status: "Confirmed",
        teamLabel: null,
      },
    ],
  },
  {
    matchId: "mock-match-full-past",
    sport: "football",
    status: "Full",
    startsAt: "2026-10-01T10:00:00.000Z",
    endsAt: "2026-10-01T11:30:00.000Z",
    timeZone: "Asia/Dhaka",
    generalLocation: "Uttara, Dhaka",
    skillLevel: "any",
    requiredPlayers: 2,
    description: "Non-upcoming full match (must be excluded from /matches discovery).",
    organizer: {
      userId: "mock-user-organizer-1",
      displayName: "Match Organizer",
      username: "mock_organizer",
      avatarUrl: null,
    },
    exactVenueDetails: "Private venue: Past Pitch",
    meetingInstructions: null,
    bookingReference: null,
    participants: [],
  },
  {
    matchId: "mock-match-in-progress",
    sport: "badminton",
    status: "In Progress",
    startsAt: "2026-11-26T22:00:00.000Z",
    endsAt: "2026-11-26T23:30:00.000Z",
    timeZone: "Asia/Dhaka",
    generalLocation: "Banani, Dhaka",
    skillLevel: "intermediate",
    requiredPlayers: 4,
    description: "In Progress match (excluded from /matches discovery, noindex).",
    organizer: {
      userId: "mock-user-organizer-1",
      displayName: "Match Organizer",
      username: "mock_organizer",
      avatarUrl: null,
    },
    exactVenueDetails: "Private venue: Court 1",
    meetingInstructions: null,
    bookingReference: null,
    participants: [],
  },
  {
    matchId: "mock-match-completed",
    sport: "football",
    status: "Completed",
    startsAt: "2026-10-15T12:00:00.000Z",
    endsAt: "2026-10-15T13:30:00.000Z",
    timeZone: "Asia/Dhaka",
    generalLocation: "Dhanmondi, Dhaka",
    skillLevel: "intermediate",
    requiredPlayers: 10,
    description: "Completed match awaiting verification (reviews locked).",
    organizer: {
      userId: "mock-user-organizer-1",
      displayName: "Match Organizer",
      username: "mock_organizer",
      avatarUrl: null,
    },
    exactVenueDetails: "Private venue: Completed Pitch",
    meetingInstructions: null,
    bookingReference: null,
    participants: [
      {
        participantId: "mp-6",
        userId: "mock-user-player-1",
        displayName: "Player One",
        username: "mock_player_one",
        avatarUrl: null,
        status: "Confirmed",
        teamLabel: "Team A",
      },
    ],
  },
  {
    matchId: "mock-match-verified",
    sport: "football",
    status: "Verified",
    startsAt: "2026-10-10T12:00:00.000Z",
    endsAt: "2026-10-10T13:30:00.000Z",
    timeZone: "Asia/Dhaka",
    generalLocation: "Dhanmondi, Dhaka",
    skillLevel: "intermediate",
    requiredPlayers: 10,
    description: "Verified match (reviews unlocked for confirmed participants).",
    organizer: {
      userId: "mock-user-organizer-1",
      displayName: "Match Organizer",
      username: "mock_organizer",
      avatarUrl: null,
    },
    exactVenueDetails: "Private venue: Verified Pitch",
    meetingInstructions: null,
    bookingReference: "MOCK-BK-0999",
    participants: [
      {
        participantId: "mp-7",
        userId: "mock-user-player-1",
        displayName: "Player One",
        username: "mock_player_one",
        avatarUrl: null,
        status: "Confirmed",
        teamLabel: "Team A",
      },
    ],
  },
  {
    matchId: "mock-match-cancelled",
    sport: "cricket",
    status: "Cancelled",
    startsAt: "2026-12-25T10:00:00.000Z",
    endsAt: "2026-12-25T12:00:00.000Z",
    timeZone: "Asia/Dhaka",
    generalLocation: "Mirpur, Dhaka",
    skillLevel: "any",
    requiredPlayers: 12,
    description: "Cancelled match.",
    organizer: {
      userId: "mock-user-organizer-1",
      displayName: "Match Organizer",
      username: "mock_organizer",
      avatarUrl: null,
    },
    exactVenueDetails: "Private venue: Cancelled Ground",
    meetingInstructions: null,
    bookingReference: null,
    participants: [],
  },
  {
    matchId: "mock-match-disputed",
    sport: "football",
    status: "Disputed",
    startsAt: "2026-10-05T14:00:00.000Z",
    endsAt: "2026-10-05T15:30:00.000Z",
    timeZone: "Asia/Dhaka",
    generalLocation: "Gulshan, Dhaka",
    skillLevel: "advanced",
    requiredPlayers: 10,
    description: "Disputed match.",
    organizer: {
      userId: "mock-user-organizer-1",
      displayName: "Match Organizer",
      username: "mock_organizer",
      avatarUrl: null,
    },
    exactVenueDetails: "Private venue: Disputed Pitch",
    meetingInstructions: null,
    bookingReference: null,
    participants: [],
  },
];
