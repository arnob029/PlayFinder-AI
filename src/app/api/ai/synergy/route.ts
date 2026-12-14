import { NextResponse } from "next/server";
import type {
  PlayerSynergyFeatureVector,
  PlayerSynergyScoreResponse,
} from "@/lib/data/contracts";
import { computeRuleBasedCompatibilityScore, isValidSynergyFeatures } from "@/lib/ai/features";
import { isFixtureMode } from "@/lib/supabase/config";

const RULE_VERSION = "player-synergy-rules-1.0.0";
export const maxDuration = 35;

function buildResult(
  features: PlayerSynergyFeatureVector,
  compatibilityScore: number,
  modelVersion: string,
  source: PlayerSynergyScoreResponse["source"],
): PlayerSynergyScoreResponse {
  return {
    compatibilityScore,
    modelVersion,
    source,
    disclaimer: source === "rule_fallback"
      ? "Rule-based compatibility estimate. Model inference was unavailable."
      : "Prototype model score based on synthetic labels. It is not a calibrated real-world probability.",
    breakdown: {
      sport: features.sport,
      positionPair: features.position_pair,
      playingStylePair: features.playing_style_pair,
      skillGap: features.skill_gap,
      availabilityOverlapRatio: features.availability_overlap_ratio,
    },
  };
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const features = body && typeof body === "object" && !Array.isArray(body) &&
    Object.keys(body).length === 1 && "features" in body ? body.features : undefined;
  if (!isValidSynergyFeatures(features)) {
    return NextResponse.json(
      {
        error:
          "Invalid or non-compliant feature vector. PII fields are prohibited.",
      },
      { status: 400 },
    );
  }

  const fastApiUrl = process.env.PLAYER_SYNERGY_API_URL;
  const fastApiKey = process.env.PLAYER_SYNERGY_API_KEY;

  if (fastApiUrl) {
    try {
      const base = new URL(fastApiUrl);
      const local = ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname);
      if ((local && base.protocol === "http:") || (base.protocol === "https:" && fastApiKey)) {
        if (base.username || base.password || base.search || base.hash) throw new Error("Invalid model URL");
        const response = await fetch(`${base.href.replace(/\/$/, "")}/predict`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(fastApiKey ? { "X-API-Key": fastApiKey } : {}),
          },
          body: JSON.stringify(features),
          redirect: "error",
          signal: AbortSignal.timeout(25000),
        });
        if (response.ok) {
          const data = (await response.json()) as { compatibility_score?: unknown; model_version?: unknown } | null;
          const score = data?.compatibility_score;
          const version = data?.model_version;
          if (typeof score === "number" && Number.isInteger(score) && score >= 0 && score <= 100 &&
              typeof version === "string" && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(version)) {
            return NextResponse.json(buildResult(features, score, version, "fastapi"));
          }
        }
      }
    } catch {
      // The connected application reports an unavailable inference service.
    }
  }

  if (!isFixtureMode()) return NextResponse.json({ error: "Model inference unavailable" }, { status: 503 });

  return NextResponse.json(
    buildResult(features, computeRuleBasedCompatibilityScore(features), RULE_VERSION, "rule_fallback"),
  );
}
