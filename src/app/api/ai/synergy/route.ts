import { NextResponse } from "next/server";
import { requireApiAccount } from "@/lib/auth/api-account";
import type {
  PlayerSynergyFeatureVector,
  PlayerSynergyScoreResponse,
} from "@/lib/data/contracts";
import {predictSynergy,InferenceError} from "@/lib/ai/inference";
import { isValidSynergyFeatures } from "@/lib/ai/features";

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
  const denied = await requireApiAccount();
  if (denied) return denied;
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

  try {
    const {score,modelVersion}=await predictSynergy(features);
    return NextResponse.json(buildResult(features,score,modelVersion,"fastapi"));
  } catch(error) {
    const code=error instanceof InferenceError?error.code:"model_unavailable";
    return NextResponse.json({error:"Model inference unavailable",code},{status:code==="invalid_response"?502:503});
  }
}
