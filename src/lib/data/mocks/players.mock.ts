import type { PlayerProfileData, PlayerSummary } from "@/lib/data/contracts";

export const MOCK_PLAYER_DATA_ORIGIN = "SYNTHETIC_MOCK_DATA_ONLY" as const;

export const MOCK_PLAYER_PROFILES: PlayerProfileData[] = [
  {
    username: "mock_player_one",
    displayName: "Mock Player One",
    avatarUrl: null,
    preferredSports: ["football", "cricket"],
    skillLevel: "intermediate",
    playingPosition: "Midfielder",
    experience: "3 years recreational turf play",
    preferredArea: "Dhanmondi",
    preferredDistrict: "Dhaka",
    matchesPlayed: 14,
    ratings: {
      teamwork: 4.6,
      punctuality: 4.8,
      sportsmanship: 4.9,
      communication: 4.5,
      reliability: 4.7,
      overall: 4.7,
      reviewCount: 8,
    },
    recentMatchHistory: [
      {
        matchId: "mock-match-verified",
        sport: "football",
        date: "2026-10-10T12:00:00.000Z",
        generalLocation: "Dhanmondi, Dhaka",
      },
    ],
    reviews: [
      {
        reviewId: "mock-rev-1",
        reviewerDisplayName: "Mock Player Two",
        reviewerUsername: "mock_player_two",
        reviewerAvatarUrl: null,
        ratings: {
          teamwork: 5,
          punctuality: 5,
          sportsmanship: 5,
          communication: 4,
          reliability: 5,
        },
        comment: "Synthetic review fixture for Phase 1.3 UI demonstration.",
        createdAt: "2026-10-11T09:00:00.000Z",
      },
    ],
  },
  {
    username: "mock_player_two",
    displayName: "Mock Player Two",
    avatarUrl: null,
    preferredSports: ["football", "badminton"],
    skillLevel: "advanced",
    playingPosition: "Defender",
    experience: "5 years club & turf matches",
    preferredArea: "Mirpur",
    preferredDistrict: "Dhaka",
    matchesPlayed: 22,
    ratings: {
      teamwork: 4.8,
      punctuality: 4.7,
      sportsmanship: 4.9,
      communication: 4.8,
      reliability: 4.9,
      overall: 4.8,
      reviewCount: 12,
    },
    recentMatchHistory: [],
    reviews: [],
  },
];

export const MOCK_PLAYERS: PlayerSummary[] = MOCK_PLAYER_PROFILES.map((p) => ({
  username: p.username,
  displayName: p.displayName,
  avatarUrl: p.avatarUrl,
  preferredSports: p.preferredSports,
  skillLevel: p.skillLevel,
  playingPosition: p.playingPosition,
  preferredArea: p.preferredArea,
  preferredDistrict: p.preferredDistrict,
  ratingAvg: p.ratings.overall,
  reviewCount: p.ratings.reviewCount,
}));
