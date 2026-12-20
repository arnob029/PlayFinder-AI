"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  isUuid, parseBookingContext, parseComment, parseComments, parseInvitations, validateComment, validateInvitationInput,
  type BookingInvitationContext, type InvitationField, type InvitationInput, type PlayerComment, type PlayerInvitation,
} from "./player-interactions-parse";

export type InteractionError = "invalid" | "denied" | "rate" | "unavailable";
export interface SupportedSport { slug: string; nameEn: string; nameBn: string }
export interface FacilitySuggestion { id: string; slug: string; name: string; location: string }

function mapError(error: { code?: string; hint?: string | null } | null): InteractionError {
  if (!error) return "unavailable";
  if (error.code === "22023") return "invalid";
  if (error.code === "42501") return "denied";
  if (error.code === "53400") return "rate";
  return "unavailable";
}

/** Supported games come from the same `sports` catalog the rest of the application uses. */
export async function listSupportedSports(): Promise<SupportedSport[]> {
  const client = await createSupabaseServerClient();
  if (!client) return [];
  const { data, error } = await client.from("sports").select("slug,name_en,name_bn").order("slug")
    .overrideTypes<{ slug: string; name_en: string; name_bn: string }[], { merge: false }>();
  if (error || !Array.isArray(data)) return [];
  return data.filter((row) => typeof row.slug === "string").map((row) => ({ slug: row.slug, nameEn: row.name_en, nameBn: row.name_bn }));
}

export async function listPlayerComments(username: string): Promise<PlayerComment[] | null> {
  const client = await createSupabaseServerClient();
  if (!client) return null;
  const { data, error } = await client.rpc("list_player_profile_comments", { p_username: username });
  return error ? null : parseComments(data);
}

export async function addPlayerComment(username: string, body: string): Promise<{ ok: true; comment: PlayerComment } | { ok: false; error: InteractionError }> {
  if (typeof username !== "string" || typeof body !== "string" || validateComment(body)) return { ok: false, error: "invalid" };
  const client = await createSupabaseServerClient();
  if (!client) return { ok: false, error: "unavailable" };
  const { data, error } = await client.rpc("add_player_profile_comment", { p_username: username, p_body: body.trim() });
  const comment = error ? null : parseComment(data);
  if (!comment) return { ok: false, error: mapError(error) };
  revalidatePath("/[locale]/players/[username]", "page");
  return { ok: true, comment };
}

/**
 * Live turf search over the website's listed facilities (facility_catalog) only.
 * Names starting with the text come first, then other names containing it. Failures throw so
 * the form can show an error instead of an empty (or invented) list.
 */
export async function searchInvitationFacilities(query: string): Promise<FacilitySuggestion[]> {
  const text = typeof query === "string" ? query.trim().slice(0, 60).replace(/[%_,()\\]/g, " ").trim() : "";
  if (text.length < 1) return [];
  const client = await createSupabaseServerClient();
  if (!client) throw new Error("facility search unavailable");
  type Row = { id: string; slug: string; name: string; display_address: string };
  const find = async (pattern: string) => {
    const { data, error } = await client.from("facility_catalog").select("id,slug,name,display_address").ilike("name", pattern).order("name").limit(8)
      .overrideTypes<Row[], { merge: false }>();
    if (error || !Array.isArray(data)) throw new Error("facility search failed");
    return data;
  };
  const [prefix, contains] = await Promise.all([find(`${text}%`), find(`%${text}%`)]);
  const seen = new Set<string>();
  return [...prefix, ...contains]
    .filter((row) => isUuid(row.id) && !seen.has(row.id) && seen.add(row.id))
    .slice(0, 8)
    .map((row) => ({ id: row.id, slug: row.slug, name: row.name, location: row.display_address }));
}

/** The caller's own upcoming booking, resolved by the database; any other id yields null. */
export async function getBookingInvitationContext(bookingId: string): Promise<BookingInvitationContext | null> {
  if (!isUuid(bookingId)) return null;
  const client = await createSupabaseServerClient();
  if (!client) return null;
  const { data, error } = await client.rpc("get_my_booking_invitation_context", { p_booking_id: bookingId });
  return error ? null : parseBookingContext(data);
}

export async function sendPlayerInvitation(input: InvitationInput): Promise<{ ok: true; id: string } | { ok: false; error: InteractionError; field?: InvitationField }> {
  const sports = await listSupportedSports();
  const field = validateInvitationInput(input, sports.map((sport) => sport.slug));
  if (field) return { ok: false, error: "invalid", field };
  if ((input.facilityId && !isUuid(input.facilityId)) || (input.bookingId && !isUuid(input.bookingId))) return { ok: false, error: "invalid", field: "venue" };
  const client = await createSupabaseServerClient();
  if (!client) return { ok: false, error: "unavailable" };
  const { data, error } = await client.rpc("send_player_invitation", {
    p_username: input.username, p_sport: input.sport, p_date: input.date, p_time: input.time, p_location: input.location.trim(),
    p_facility_id: input.facilityId, p_manual_venue: input.manualVenue.trim() || null, p_message: input.message.trim() || null,
    p_booking_id: input.bookingId,
  });
  if (error || !isUuid(data)) return { ok: false, error: mapError(error) };
  revalidatePath("/[locale]/dashboard/[section]", "page");
  return { ok: true, id: data };
}

export async function listMyPlayerInvitations(): Promise<PlayerInvitation[] | null> {
  const client = await createSupabaseServerClient();
  if (!client) return null;
  const { data, error } = await client.rpc("list_my_player_invitations");
  return error ? null : parseInvitations(data);
}

export async function respondPlayerInvitation(id: string, response: "Accepted" | "Declined"): Promise<"saved" | "error"> {
  if (!isUuid(id) || !["Accepted", "Declined"].includes(response)) return "error";
  const client = await createSupabaseServerClient();
  if (!client) return "error";
  const { data, error } = await client.rpc("respond_player_invitation", { p_invitation_id: id, p_response: response });
  if (error || data !== response) return "error";
  revalidatePath("/[locale]/dashboard/[section]", "page");
  return "saved";
}
