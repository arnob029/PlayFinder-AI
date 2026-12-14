"use server";

import { revalidatePath } from "next/cache";
import { parsePlayerPreferences } from "@/lib/data/player-preferences";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { readAccountSession } from "./account-session";

type PreferenceStatus = "idle" | "saved" | "invalid" | "denied" | "unavailable";

export async function savePlayerPreferences(_status: PreferenceStatus, form: FormData): Promise<PreferenceStatus> {
  const input = parsePlayerPreferences(form.get("skill"), form.getAll("position"));
  if (!input) return "invalid";
  const client = await createSupabaseServerClient();
  if (!client) return "unavailable";
  const session = await readAccountSession(client);
  if (session.failure === "unavailable") return "unavailable";
  if (!session.isAuthenticated || session.role !== "player" || session.isMockSession) return "denied";
  const { error } = await client.rpc("save_my_player_preferences", { p_skill: input.skill, p_positions: input.positions });
  if (error) return error.code === "42501" ? "denied" : error.code === "22023" ? "invalid" : "unavailable";
  revalidatePath("/[locale]", "layout");
  return "saved";
}
