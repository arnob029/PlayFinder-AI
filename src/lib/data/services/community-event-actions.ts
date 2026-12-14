"use server";

import { revalidatePath } from "next/cache";
import { readAccountSession } from "@/lib/auth/account-session";
import { isValidLocale, type AppLocale } from "@/lib/i18n/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type EventStatus = "idle" | "saved" | "denied" | "full" | "unavailable";

export async function setEventEnrollment(
  locale: AppLocale, eventId: string, _status: EventStatus, form: FormData,
): Promise<EventStatus> {
  const action = form.get("enroll");
  if (!isValidLocale(locale) || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(eventId)
    || (action !== "true" && action !== "false")) return "denied";
  const enroll = action === "true";
  const client = await createSupabaseServerClient();
  if (!client) return "unavailable";
  const session = await readAccountSession(client);
  if (session.failure === "unavailable") return "unavailable";
  if (!session.isAuthenticated || session.isMockSession || session.role !== "player") return "denied";
  const { data, error } = await client.rpc("set_my_event_enrollment", { p_event_id: eventId, p_enroll: enroll });
  if (error) return error.code === "23514" ? "full" : error.code === "42501" ? "denied" : "unavailable";
  if (data !== enroll) return "unavailable";
  revalidatePath(`/${locale}/events`);
  return "saved";
}
