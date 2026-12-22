import type { PlayerSynergyFeatureVector } from "@/lib/data/contracts";

/**
 * Client-safe, pure explanation layer for the Estimate Player Compatibility feature.
 *
 * The compatibility SCORE always comes from the existing Random Forest model
 * (player-synergy-rf-prototype-1.0.0) using exactly its ten aggregate features. This module only
 * describes those same real features in words. It never changes the score, never adds weights and
 * never invents data: a factor the profile cannot support is reported as "unavailable".
 */
export type CompatSport = PlayerSynergyFeatureVector["sport"];
export type FactorKey = "skill" | "position" | "style" | "experience" | "availability" | "distance" | "history";
export type FactorStatus = "positive" | "neutral" | "challenge" | "unavailable";
export interface CompatibilityFactor {
  key: FactorKey;
  status: FactorStatus;
  /** Raw, translatable values only (numbers or small enum strings). */
  values: Record<string, number | string | boolean | null>;
}

export const COMPAT_PURPOSES: Record<CompatSport, readonly string[]> = {
  football: ["team_combination", "regular_teammate", "practice_partner"],
  cricket: ["batting_partnership", "bowling_combination", "overall_team"],
  badminton: ["doubles_partnership", "practice_partner", "practice_opponent"],
};

export function isCompatSport(value: unknown): value is CompatSport {
  return value === "football" || value === "cricket" || value === "badminton";
}

export function isCompatPurpose(sport: CompatSport, purpose: unknown): purpose is string {
  return typeof purpose === "string" && COMPAT_PURPOSES[sport].includes(purpose);
}

/** Which of the real model features each purpose highlights, in display order. */
const FOCUS: Record<string, readonly FactorKey[]> = {
  team_combination: ["position", "style", "skill", "experience", "history"],
  regular_teammate: ["availability", "distance", "history", "skill", "style"],
  practice_partner: ["skill", "experience", "availability", "distance"],
  batting_partnership: ["skill", "experience", "history", "availability"],
  bowling_combination: ["position", "skill", "experience", "availability"],
  overall_team: ["position", "skill", "experience", "history", "availability"],
  doubles_partnership: ["position", "style", "skill", "experience", "history"],
  practice_opponent: ["skill", "experience", "availability"],
};

/** Sport-specific information the purpose would need but the current profile and model do not carry. */
const LIMITATION: Record<string, string> = {
  batting_partnership: "batting_style",
  bowling_combination: "bowling_style",
  doubles_partnership: "court_role",
};

export function buildFactors(features: PlayerSynergyFeatureVector): CompatibilityFactor[] {
  const [roleA, roleB] = features.position_pair.split("__");
  const [styleA, styleB] = features.playing_style_pair.split("__");
  const gap = features.skill_gap;
  const exp = features.experience_gap_years;
  const overlap = Math.round(features.availability_overlap_ratio * 100);
  const sameDistrict = features.distance_km <= 6.5;
  return [
    { key: "skill", status: gap <= 1 ? "positive" : gap === 2 ? "neutral" : "challenge", values: { gap } },
    { key: "position", status: roleA === roleB ? "neutral" : "positive", values: { same: roleA === roleB, pair: features.position_pair } },
    { key: "style", status: styleA === styleB ? "neutral" : "positive", values: { same: styleA === styleB, pair: features.playing_style_pair } },
    { key: "experience", status: exp <= 2 ? "positive" : exp >= 6 ? "challenge" : "neutral", values: { years: Math.round(exp * 10) / 10 } },
    { key: "availability", status: overlap >= 50 ? "positive" : overlap < 25 ? "challenge" : "neutral", values: { percent: overlap } },
    { key: "distance", status: sameDistrict ? "positive" : "neutral", values: { sameDistrict } },
    features.previous_shared_matches > 0
      ? { key: "history", status: "positive", values: { matches: features.previous_shared_matches, teamwork: features.prior_teamwork_rating } }
      : { key: "history", status: "unavailable", values: { matches: 0, teamwork: null } },
  ];
}

export interface PurposeView {
  factors: CompatibilityFactor[];
  strengths: CompatibilityFactor[];
  challenges: CompatibilityFactor[];
  unavailable: CompatibilityFactor[];
  /** A sport-specific input this purpose would need that is not stored or modelled; null when none. */
  limitation: string | null;
}

export function purposeView(features: PlayerSynergyFeatureVector, purpose: string): PurposeView {
  const focus = FOCUS[purpose] ?? FOCUS.team_combination;
  const all = buildFactors(features);
  let factors = focus.map((key) => all.find((factor) => factor.key === key)!);
  if (features.sport === "badminton" && purpose === "doubles_partnership") {
    // For badminton the model's "position" is the playing format (singles or doubles).
    factors = factors.map((factor) => factor.key === "position"
      ? { ...factor, status: factor.values.pair === "doubles__doubles" ? "positive" : "neutral" } : factor);
  }
  return {
    factors,
    strengths: factors.filter((factor) => factor.status === "positive"),
    challenges: factors.filter((factor) => factor.status === "challenge"),
    unavailable: factors.filter((factor) => factor.status === "unavailable"),
    limitation: LIMITATION[purpose] ?? null,
  };
}
