"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type UsernameActionResult =
  "idle" | "available" | "saved" | "unchanged" | "taken" | "invalid" | "error";

const outcomes = new Set(["available", "saved", "unchanged", "taken", "invalid"]);

// The database functions act on the signed-in Player only and are the authority on
// validity and uniqueness. No user id or current username is read from the form.
export async function updateUsername(
  _previous: UsernameActionResult, form: FormData,
): Promise<UsernameActionResult> {
  const username = form.get("username");
  if (typeof username !== "string" || !/^[A-Za-z0-9_]{3,32}$/.test(username.trim())) return "invalid";
  const client = await createSupabaseServerClient();
  if (!client) return "error";
  const save = form.get("intent") !== "check";
  const { data, error } = await client.rpc(
    save ? "change_my_username" : "check_my_username_availability", { p_username: username },
  );
  if (error || typeof data !== "string" || !outcomes.has(data)) return "error";
  if (data === "saved") revalidatePath("/[locale]", "layout");
  return data as UsernameActionResult;
}
