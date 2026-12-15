"use server";

import { revalidatePath } from "next/cache";
import { parsePlayerAvailability } from "@/lib/data/player-availability";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { readAccountSession } from "./account-session";

type AvailabilityStatus = "idle" | "saved" | "invalid" | "denied" | "unavailable";

export async function savePlayerAvailability(_status: AvailabilityStatus, form: FormData): Promise<AvailabilityStatus> {
  const input = parsePlayerAvailability(form.get("district"), form.get("style"), form.getAll("window"));
  if (!input) return "invalid";
  const client = await createSupabaseServerClient();
  if (!client) return "unavailable";
  const session = await readAccountSession(client);
  if (session.failure === "unavailable") return "unavailable";
  if (!session.isAuthenticated || session.role !== "player" || session.isMockSession) return "denied";
  const { error } = await client.rpc("save_my_player_availability", {
    p_district: input.district,
    p_style: input.style,
    p_windows: input.windows,
  });
  if (error) return error.code === "42501" ? "denied" : error.code === "22023" ? "invalid" : "unavailable";
  revalidatePath("/[locale]", "layout");
  return "saved";
}
