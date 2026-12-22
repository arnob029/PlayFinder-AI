import { NextResponse } from "next/server";
import { getAccountSession } from "@/lib/auth/account-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { RecommendationError } from "@/lib/ai/recommendations";
import { fetchPairFeatures, getPlayerBrief, scorePair } from "@/lib/ai/compatibility";
import { isCompatSport } from "@/lib/ai/compatibility-factors";

export const maxDuration = 60;
const USERNAME = /^[A-Za-z0-9_]{3,32}$/;

/**
 * Estimate Player Compatibility for ONE player the signed-in Player picked from the AI recommendations.
 * The browser sends only the selected username and sport. Every model input is read on the server from
 * the same secured database function the recommender uses, so nothing the browser sends can influence
 * the score, and a pair the recommender could not compare is never scored.
 */
export async function POST(request: Request) {
  const session = await getAccountSession();
  if (!session.isAuthenticated || session.isMockSession) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  if (session.role !== "player" || !session.username) return NextResponse.json({ error: "Player required" }, { status: 403 });
  let input: unknown;
  try { input = await request.json(); } catch { return NextResponse.json({ error: "invalid" }, { status: 400 }); }
  const body = input as { username?: unknown; sport?: unknown } | null;
  if (!body || typeof body !== "object" || Object.keys(body).sort().join(",") !== "sport,username" ||
      typeof body.username !== "string" || !USERNAME.test(body.username) || !isCompatSport(body.sport) || body.username === session.username) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  const client = await createSupabaseServerClient();
  if (!client) return NextResponse.json({ error: "database" }, { status: 503 });
  try {
    const features = await fetchPairFeatures(client, body.username, body.sport);
    if (!features) return NextResponse.json({ error: "not_eligible" }, { status: 404 });
    const [prediction, viewer, candidate] = await Promise.all([
      scorePair(features), getPlayerBrief(client, session.username, body.sport), getPlayerBrief(client, body.username, body.sport),
    ]);
    if (!viewer || !candidate) return NextResponse.json({ error: "database" }, { status: 503 });
    return NextResponse.json({ sport: body.sport, score: prediction.score, modelVersion: prediction.modelVersion, features, viewer, candidate });
  } catch (error) {
    const code = error instanceof RecommendationError ? error.code : "database";
    return NextResponse.json({ error: code }, { status: code === "profile_incomplete" || code === "invalid" ? 422 : code === "denied" ? 403 : 503 });
  }
}
