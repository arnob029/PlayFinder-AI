import type { PlayingStyle, SkillLevel } from "./enums";

/** Sport-specific positions: sport name -> one or more positions */
export type SportPositions = Record<string, string[]>;

/** Public-only player card DTO (zero private PII) */
export interface PlayerSummary {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  preferredSports: string[];
  skillLevel: Exclude<SkillLevel, "any">;

  /** @deprecated Temporary compatibility field during migration */
  playingPosition: string | null;

  /** Positions grouped by sport */
  sportPositions?: SportPositions;

  playingStyle?: PlayingStyle;
  experienceYears?: number;
  availabilityWindows?: string[];
  reliabilityScore?: number;

  preferredArea: string | null;
  preferredDistrict: string | null;
  ratingAvg: number | null;
  reviewCount: number;
}

export interface PlayerDiscoveryFilters {
  sport?: string;
  skillLevel?: Exclude<SkillLevel, "any">;
  position?: string;
  area?: string;
  district?: string;
}

export interface PlayerDiscoveryData {
  players: PlayerSummary[];
  totalCount: number;
}

export interface ReviewDimensions {
  teamwork: number;
  punctuality: number;
  sportsmanship: number;
  communication: number;
  reliability: number;
}

/** Public-only player profile DTO (zero email, phone, address, or misconduct reports) */
export interface PlayerProfileData {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  preferredSports: string[];
  skillLevel: Exclude<SkillLevel, "any">;

  /** @deprecated Temporary compatibility field during migration */
  playingPosition: string | null;

  /** Positions grouped by sport */
  sportPositions?: SportPositions;

  playingStyle?: PlayingStyle;
  experience: string | null;
  experienceYears?: number;
  availabilityWindows?: string[];
  reliabilityScore?: number;
  xpPoints?: number;
  xpTier?: string;

  preferredArea: string | null;
  preferredDistrict: string | null;
  matchesPlayed: number;
  ratings: {
    teamwork: number | null;
    punctuality: number | null;
    sportsmanship: number | null;
    communication: number | null;
    reliability: number | null;
    overall: number | null;
    reviewCount: number;
  };
  recentMatchHistory: {
    matchId: string;
    sport: string;
    date: string;
    /** Area/district only — never exact venue */
    generalLocation: string;
  }[];
  reviews: {
    reviewId: string;
    reviewerDisplayName: string;
    reviewerUsername: string;
    reviewerAvatarUrl: string | null;
    ratings: ReviewDimensions;
    comment: string | null;
    createdAt: string;
  }[];
}
