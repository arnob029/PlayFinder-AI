import type { PlayingStyle } from "./enums";

/**
 * Player Synergy AI v1 — Feature Contract
 * Model version: player-synergy-rf-prototype-1.0.0
 * IMPORTANT: Do NOT include PII (names, emails, phones, exact addresses).
 */
export interface PlayerSynergyFeatureVector {
  sport: "football" | "cricket" | "badminton";
  position_pair: string;
  skill_gap: number; // 0..4
  experience_gap_years: number;
  availability_overlap_ratio: number; // 0..1
  distance_km: number;
  previous_shared_matches: number;
  prior_teamwork_rating: number | null; // 1..5 or null
  average_reliability_score: number; // 0..1
  playing_style_pair: `${PlayingStyle}__${PlayingStyle}` | string;
}

export interface PlayerSynergyScoreResponse {
  /** Integer 0..100 displayed strictly as "Compatibility Score" (never calibrated probability) */
  compatibilityScore: number;
  modelVersion: string;
  source: "fastapi" | "local_python" | "rule_fallback";
  disclaimer: string;
  breakdown: {
    sport: string;
    positionPair: string;
    playingStylePair: string;
    skillGap: number;
    availabilityOverlapRatio: number;
  };
}
