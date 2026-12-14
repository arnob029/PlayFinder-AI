"use server";

import { revalidatePath } from "next/cache";
import { readAccountSession } from "@/lib/auth/account-session";
import { applyAdminOperation } from "@/lib/auth/admin-operations";
import { isValidLocale, type AppLocale } from "@/lib/i18n/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type ManagementStatus = "idle" | "saved" | "invalid" | "denied" | "unavailable";
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const localTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

function field(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function manageCommunityEvent(
  locale: AppLocale, _previous: ManagementStatus, form: FormData,
): Promise<ManagementStatus> {
  const operation = field(form, "operation");
  const id = field(form, "id");
  if (!isValidLocale(locale) || !uuid.test(id) || !["submit", "capacity", "review"].includes(operation)) return "invalid";
  if (operation === "review") {
    const state = field(form, "state");
    if (state !== "Active" && state !== "Removed") return "invalid";
    if (!await applyAdminOperation({ operation: "promotion_status", state, targetId: id })) return "denied";
  } else {
    const capacity = Number(field(form, "capacity"));
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 2147483647) return "invalid";
    const client = await createSupabaseServerClient();
    if (!client) return "unavailable";
    const session = await readAccountSession(client);
    if (session.failure === "unavailable") return "unavailable";
    if (!session.isAuthenticated || session.role !== "owner" || session.isMockSession) return "denied";
    if (operation === "submit") {
      const title = field(form, "title"), description = field(form, "description");
      const starts = field(form, "starts"), ends = field(form, "ends");
      if (!title || title.length > 120 || description.length > 3000 || !localTime.test(starts) ||
          !localTime.test(ends) || starts >= ends) return "invalid";
      const result = await client.rpc("submit_community_event", {
        p_facility_id: id, p_title: title, p_description: description, p_starts: starts, p_ends: ends, p_capacity: capacity,
      });
      if (result.error) return result.error.code === "42501" ? "denied" : result.error.code === "22023" ? "invalid" : "unavailable";
      if (typeof result.data !== "string" || !uuid.test(result.data)) return "unavailable";
    } else {
      const { error } = await client.rpc("configure_community_event_capacity", { p_event_id: id, p_capacity: capacity });
      if (error) return error.code === "42501" ? "denied" : error.code === "22023" ? "invalid" : "unavailable";
    }
  }
  for (const path of ["/events", "/owner/dashboard", "/admin/dashboard"]) revalidatePath(`/${locale}${path}`);
  return "saved";
}
