"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { readAccountSession } from "./account-session";

type ProfileActionResult = "idle" | "saved" | "check_email" | "error";

export async function updatePersonalAccount(
  _previous: ProfileActionResult, form: FormData,
): Promise<ProfileActionResult> {
  const client = await createSupabaseServerClient();
  if (!client) return "error";
  const session = await readAccountSession(client);
  if (!session.isAuthenticated || !session.userId) return "error";
  const operation = form.get("operation");

  if (operation === "profile") {
    const name = String(form.get("name") ?? "").trim();
    const phone = String(form.get("phone") ?? "").trim();
    if (!name || name.length > 100 || (phone && !/^\+?[0-9 ()-]{7,24}$/.test(phone))) return "error";
    const { data, error } = await client.from("profiles")
      .update({ display_name: name, ...(phone ? { private_phone: phone } : {}) })
      .eq("id", session.userId).select("id").maybeSingle();
    if (error || !data) return "error";
    revalidatePath("/[locale]", "layout");
    return "saved";
  }

  if (operation === "email") {
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return "error";
    const { error } = await client.auth.updateUser({ email });
    return error ? "error" : "check_email";
  }

  if (operation === "password") {
    const currentPassword = form.get("currentPassword");
    const password = form.get("password");
    if (typeof currentPassword !== "string" || !currentPassword ||
        typeof password !== "string" || password.length < 8) return "error";
    const { data } = await client.auth.getUser();
    if (!data.user?.email || data.user.id !== session.userId) return "error";
    const reauth = await client.auth.signInWithPassword({ email: data.user.email, password: currentPassword });
    if (reauth.error || reauth.data.user?.id !== session.userId) return "error";
    const { error } = await client.auth.updateUser({ password, current_password: currentPassword });
    return error ? "error" : "saved";
  }

  return "error";
}
