"use server";

import { revalidatePath } from "next/cache";
import { getAccountSession } from "./account-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function reviewOwnerApplication(_state: "idle" | "saved" | "error", form: FormData): Promise<"idle" | "saved" | "error"> {
  const session = await getAccountSession();
  const id = form.get("userId"), decision = form.get("decision"), reason = form.get("reason");
  if (!session.isAuthenticated || session.role !== "super_admin" || session.isMockSession || typeof id !== "string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id) || !["approved", "rejected"].includes(String(decision)) || typeof reason !== "string" || !reason.trim() || reason.length > 1000) return "error";
  try {
    const client = await createSupabaseServerClient();
    const result = await client?.rpc("review_owner_application", { p_user_id: id, p_decision: String(decision), p_reason: reason.trim() });
    if (!result || result.error) return "error";
    revalidatePath("/[locale]/admin/dashboard", "page");
    revalidatePath("/[locale]/owner/onboarding", "page");
    return "saved";
  } catch { return "error"; }
}
