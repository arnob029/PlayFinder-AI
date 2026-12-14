import type {
  PlayerSummary,
  PlayerSynergyFeatureVector,
  PlayingStyle,
  SkillLevel,
} from "@/lib/data/contracts";

const SKILL_RANK: Record<Exclude<SkillLevel, "any">, number> = {
  beginner: 1,
  intermediate: 2,
  advanced: 3,
  professional: 4,
};

const VALID_STYLES: PlayingStyle[] = [
  "attacking",
  "balanced",
  "defensive",
  "strategic",
  "supportive",
];

const MODEL_POSITIONS: Record<PlayerSynergyFeatureVector["sport"], readonly string[]> = {
  football: ["goalkeeper", "defender", "midfielder", "forward"],
  cricket: ["batter", "bowler", "all_rounder", "wicket_keeper"],
  badminton: ["singles", "doubles"],
};

export function hasValidSynergyCategories(
  sport: PlayerSynergyFeatureVector["sport"],
  positionPair: unknown,
  stylePair: unknown,
): boolean {
  function isPair(value: unknown, values: readonly string[]) {
    if (typeof value !== "string") return false;
    const parts = value.split("__");
    return parts.length === 2 && parts.every((part) => values.includes(part)) &&
      value === canonicalPair(parts[0], parts[1]);
  }
  return isPair(positionPair, MODEL_POSITIONS[sport]) && isPair(stylePair, VALID_STYLES);
}

const featureKeys = new Set([
  "sport", "position_pair", "skill_gap", "experience_gap_years", "availability_overlap_ratio", "distance_km",
  "previous_shared_matches", "prior_teamwork_rating", "average_reliability_score", "playing_style_pair",
]);

export function isValidSynergyFeatures(value: unknown): value is PlayerSynergyFeatureVector {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const fields = Object.keys(value);
  if (fields.length !== featureKeys.size || fields.some((field) => !featureKeys.has(field))) return false;
  const v = value as Record<string, unknown>;
  function inRange(field: unknown, min: number, max: number): field is number {
    return typeof field === "number" && Number.isFinite(field) && field >= min && field <= max;
  }

  return (v.sport === "football" || v.sport === "cricket" || v.sport === "badminton") &&
    hasValidSynergyCategories(v.sport, v.position_pair, v.playing_style_pair) &&
    inRange(v.skill_gap, 0, 4) && Number.isInteger(v.skill_gap) &&
    inRange(v.experience_gap_years, 0, 50) && inRange(v.availability_overlap_ratio, 0, 1) &&
    inRange(v.distance_km, 0, 500) && inRange(v.previous_shared_matches, 0, 1000) && Number.isInteger(v.previous_shared_matches) &&
    (v.prior_teamwork_rating === null || inRange(v.prior_teamwork_rating, 1, 5)) && inRange(v.average_reliability_score, 0, 1);
}

function canonicalPair(a: string, b: string): string {
  return [a, b].sort((x, y) => x.localeCompare(y)).join("__");
}

function normalizePositionForSport(
  sport: "football" | "cricket" | "badminton",
  rawPosition: string | undefined,
): string {
  const cleaned = (rawPosition ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

  if (MODEL_POSITIONS[sport].includes(cleaned)) return cleaned;
  return { football: "midfielder", cricket: "all_rounder", badminton: "doubles" }[sport];
}

function normalizeStyle(style: PlayingStyle | undefined): PlayingStyle {
  if (style && VALID_STYLES.includes(style)) return style;
  return "balanced";
}

/**
 * Derives the privacy-minimized 10-feature vector matching
 * player_synergy_ai_v1 (player-synergy-rf-prototype-1.0.0).
 * Never sends names, emails, phones, or exact addresses.
 */
export function buildSynergyFeatureVector(options: {
  viewer: {
    preferredSports: string[];
    sportPositions?: Record<string, string[]>;
    skillLevel: Exclude<SkillLevel, "any">;
    experienceYears?: number;
    availabilityWindows?: string[];
    preferredDistrict?: string | null;
    preferredArea?: string | null;
    reliabilityScore?: number;
    playingStyle?: PlayingStyle;
  };
  candidate: PlayerSummary;
  sport?: "football" | "cricket" | "badminton";
  previousSharedMatches?: number;
  priorTeamworkRating?: number | null;
}): PlayerSynergyFeatureVector {
  const { viewer, candidate } = options;

  const sharedSport = (
    options.sport ??
    viewer.preferredSports.find((s) =>
      candidate.preferredSports.includes(s),
    ) ??
    candidate.preferredSports[0] ??
    "football"
  ).toLowerCase() as "football" | "cricket" | "badminton";

  const resolvedSport: "football" | "cricket" | "badminton" =
    sharedSport === "cricket" || sharedSport === "badminton"
      ? sharedSport
      : "football";

  const viewerPos = normalizePositionForSport(
    resolvedSport,
    viewer.sportPositions?.[resolvedSport]?.[0],
  );
  const candidatePos = normalizePositionForSport(
    resolvedSport,
    candidate.sportPositions?.[resolvedSport]?.[0],
  );

  const skillGap = Math.abs(
    SKILL_RANK[viewer.skillLevel] - SKILL_RANK[candidate.skillLevel],
  );

  const experienceGapYears = Math.abs(
    (viewer.experienceYears ?? 2) - (candidate.experienceYears ?? 2),
  );

  const viewerWindows = new Set(
    viewer.availabilityWindows ?? ["weekend_evening"],
  );
  const candidateWindows = new Set(
    candidate.availabilityWindows ?? ["weekend_evening"],
  );
  const unionSize = new Set([...viewerWindows, ...candidateWindows]).size;
  const intersectionCount = [...viewerWindows].filter((w) =>
    candidateWindows.has(w),
  ).length;
  const availabilityOverlapRatio =
    unionSize > 0 ? Number((intersectionCount / unionSize).toFixed(4)) : 0.5;

  // Approximate area/district heuristic distance in km (never exact home address)
  const sameArea =
    Boolean(viewer.preferredArea && viewer.preferredDistrict) &&
    viewer.preferredDistrict?.toLowerCase() === candidate.preferredDistrict?.toLowerCase() &&
    viewer.preferredArea?.toLowerCase() ===
      candidate.preferredArea?.toLowerCase();
  const sameDistrict =
    Boolean(viewer.preferredDistrict) &&
    viewer.preferredDistrict?.toLowerCase() ===
      candidate.preferredDistrict?.toLowerCase();
  const distanceKm = sameArea ? 2.5 : sameDistrict ? 6.5 : 18.0;

  const avgReliability = Number(
    (
      ((viewer.reliabilityScore ?? 0.9) +
        (candidate.reliabilityScore ?? 0.9)) /
      2
    ).toFixed(4),
  );

  const styleA = normalizeStyle(viewer.playingStyle);
  const styleB = normalizeStyle(candidate.playingStyle);

  return {
    sport: resolvedSport,
    position_pair: canonicalPair(viewerPos, candidatePos),
    skill_gap: skillGap,
    experience_gap_years: experienceGapYears,
    availability_overlap_ratio: availabilityOverlapRatio,
    distance_km: distanceKm,
    previous_shared_matches: options.previousSharedMatches ?? 0,
    prior_teamwork_rating: options.priorTeamworkRating ?? null,
    average_reliability_score: avgReliability,
    playing_style_pair: canonicalPair(styleA, styleB),
  };
}

/**
 * Deterministic rule-based compatibility scorer used as a graceful fallback
 * when the Python FastAPI service is offline or unreachable.
 * Output is an integer 0..100 ("Compatibility Score"), NOT a calibrated probability.
 */
export function computeRuleBasedCompatibilityScore(
  f: PlayerSynergyFeatureVector,
): number {
  let score = 55;
  score += Math.max(0, 20 - f.skill_gap * 7);
  score += Math.round(f.availability_overlap_ratio * 15);
  score += f.distance_km <= 5 ? 8 : f.distance_km <= 10 ? 4 : -4;
  score += Math.round((f.average_reliability_score - 0.5) * 18);
  if (f.previous_shared_matches > 0 && f.prior_teamwork_rating !== null) {
    score += Math.round((f.prior_teamwork_rating - 3) * 4);
  }
  if (f.experience_gap_years > 6) {
    score -= 4;
  }
  return Math.max(15, Math.min(98, Math.round(score)));
}
