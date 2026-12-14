"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { readAccountSession } from "@/lib/auth/account-session";
import { isValidLocale, type AppLocale } from "@/lib/i18n/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type ActionState = "idle" | "saved" | "invalid" | "denied" | "unavailable";
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const localDateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const revisionTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;

function field(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function failure(code?: string): ActionState {
  if (code === "42501") return "denied";
  return code === "22023" || code === "22007" || code === "22008" ? "invalid" : "unavailable";
}

async function activePlayerClient() {
  const client = await createSupabaseServerClient();
  if (!client) return { client: null, status: "unavailable" as const };
  const session = await readAccountSession(client);
  if (session.failure === "unavailable") return { client: null, status: "unavailable" as const };
  if (session.role !== "player" || !session.isAuthenticated || session.isMockSession) {
    return { client: null, status: "denied" as const };
  }
  return { client, status: null };
}

export async function createCommunityMatch(locale: AppLocale, _previous: ActionState, form: FormData): Promise<ActionState> {
  const p_sport = field(form, "sport"), p_district = field(form, "district");
  const p_starts_at = field(form, "startsAt"), p_ends_at = field(form, "endsAt");
  const p_required_players = Number(field(form, "requiredPlayers")), p_skill = field(form, "skill");
  const p_exact_venue = field(form, "venue"), p_instructions = field(form, "instructions");
  if (!isValidLocale(locale) || !p_sport || !p_district || !p_skill
    || !localDateTime.test(p_starts_at) || !localDateTime.test(p_ends_at)
    || !Number.isInteger(p_required_players) || p_required_players < 2 || p_required_players > 2147483647
    || p_exact_venue.length > 500 || p_instructions.length > 500) return "invalid";
  const session = await activePlayerClient();
  if (!session.client) return session.status;
  const { data, error } = await session.client.rpc("create_community_match", {
    p_sport, p_district, p_starts_at, p_ends_at, p_required_players, p_skill,
    p_exact_venue: p_exact_venue || null, p_instructions: p_instructions || null,
  });
  if (error || typeof data !== "string" || !uuid.test(data)) return failure(error?.code);
  revalidatePath(`/${locale}/matches`);
  redirect(`/${locale}/matches/${data}`);
}

export async function changeCommunityParticipation(
  locale: AppLocale, matchId: string, _previous: ActionState, form: FormData,
): Promise<ActionState> {
  const action = field(form, "action");
  const username = field(form, "username");
  if (!isValidLocale(locale) || !uuid.test(matchId) || !["request_join", "leave", "confirm"].includes(action)
    || (action === "confirm") !== Boolean(username) || username.length > 100) return "invalid";
  const session = await activePlayerClient();
  if (!session.client) return session.status;
  const { data, error } = await session.client.rpc("change_community_participation", {
    p_match_id: matchId, p_action: action, p_username: username || null,
  });
  if (error || !["Joined", "Left", "Confirmed"].includes(data)) return failure(error?.code);
  revalidatePath(`/${locale}/matches`);
  revalidatePath(`/${locale}/matches/${matchId}`);
  return "saved";
}

export async function editCommunityMatch(
  locale: AppLocale, matchId: string, revision: string, _previous: ActionState | "conflict" | "unchanged", form: FormData,
): Promise<ActionState | "conflict" | "unchanged"> {
  const p_starts_at = field(form, "startsAt"), p_ends_at = field(form, "endsAt");
  const p_required_players = Number(field(form, "requiredPlayers")), p_skill = field(form, "skill");
  const p_exact_venue = field(form, "venue"), p_instructions = field(form, "instructions");
  if (!isValidLocale(locale) || !uuid.test(matchId) || !revisionTime.test(revision)
    || !localDateTime.test(p_starts_at) || !localDateTime.test(p_ends_at) || p_ends_at <= p_starts_at
    || !Number.isInteger(p_required_players) || p_required_players < 2 || p_required_players > 2147483647
    || !["any", "beginner", "intermediate", "advanced", "professional"].includes(p_skill)
    || p_exact_venue.length > 500 || p_instructions.length > 500) return "invalid";
  const session = await activePlayerClient();
  if (!session.client) return session.status;
  const { data, error } = await session.client.rpc("edit_my_community_match", {
    p_match_id: matchId, p_revision: revision, p_starts_at, p_ends_at, p_required_players, p_skill,
    p_exact_venue: p_exact_venue || null, p_instructions: p_instructions || null,
  });
  if (error) return failure(error.code);
  if (data === "unchanged") return data;
  if (data !== "saved" && data !== "conflict") return "unavailable";
  revalidatePath(`/${locale}/matches/${matchId}`);
  if (data === "saved") revalidatePath(`/${locale}/matches`);
  return data;
}

export async function markCommunityNotificationRead(locale: AppLocale, id: string): Promise<ActionState> {
  if (!isValidLocale(locale) || !uuid.test(id)) return "invalid";
  const session = await activePlayerClient();
  if (!session.client) return session.status;
  const { data, error } = await session.client.rpc("mark_my_community_notification_read", { p_notification_id: id });
  if (error) return failure(error.code);
  if (data !== true) return data === false ? "denied" : "unavailable";
  revalidatePath(`/${locale}/dashboard`);
  return "saved";
}

export async function sendCommunityInvitation(
  locale: AppLocale, matchId: string, _previous: ActionState, form: FormData,
): Promise<ActionState> {
  const username = field(form, "username").toLowerCase();
  if (!isValidLocale(locale) || !uuid.test(matchId) || !/^[a-z0-9_]{3,32}$/.test(username)) return "invalid";
  const session = await activePlayerClient();
  if (!session.client) return session.status;
  const { data, error } = await session.client.rpc("invite_community_player", { p_match_id: matchId, p_username: username });
  if (error || typeof data !== "string" || !uuid.test(data)) return failure(error?.code);
  return "saved";
}

export async function respondToCommunityInvitation(
  locale: AppLocale, invitationId: string, matchId: string, _previous: ActionState, form: FormData,
): Promise<ActionState> {
  const response = field(form, "response");
  if (!isValidLocale(locale) || !uuid.test(invitationId) || !uuid.test(matchId)
    || (response !== "Accepted" && response !== "Declined")) return "invalid";
  const session = await activePlayerClient();
  if (!session.client) return session.status;
  const { data, error } = await session.client.rpc("respond_community_invitation", {
    p_invitation_id: invitationId, p_response: response,
  });
  if (error || data !== response) return failure(error?.code);
  revalidatePath(`/${locale}/dashboard`);
  revalidatePath(`/${locale}/matches/${matchId}`);
  return "saved";
}
