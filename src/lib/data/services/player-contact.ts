"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { normalizePhone } from "./player-contact-format";

export interface CommunityPlayerContact { shared: boolean; phone: string | null; whatsapp: string | null }
export interface MyPlayerContact { phone: string; share: boolean; whatsappConsent: boolean; whatsappVerified: boolean }
const e164 = /^\+[1-9][0-9]{7,14}$/;

/** Contact of another Player as the database allows this viewer to see it; null when unavailable or not permitted. */
export async function getCommunityPlayerContact(username: string): Promise<CommunityPlayerContact | null> {
  const client = await createSupabaseServerClient();
  if (!client) return null;
  const { data, error } = await client.rpc("get_community_player_contact", { p_username: username });
  const v = data as Record<string, unknown> | null;
  if (error || !v || typeof v.shared !== "boolean") return null;
  const phone = v.phone === null ? null : typeof v.phone === "string" && e164.test(v.phone) ? v.phone : undefined;
  const whatsapp = v.whatsapp === null ? null : typeof v.whatsapp === "string" && e164.test(v.whatsapp) && v.whatsapp === phone ? v.whatsapp : undefined;
  if (phone === undefined || whatsapp === undefined || (v.shared === false && (phone || whatsapp))) return null;
  return { shared: v.shared, phone, whatsapp };
}

export async function getMyPlayerContact(): Promise<MyPlayerContact | null> {
  const client = await createSupabaseServerClient();
  if (!client) return null;
  const { data, error } = await client.rpc("get_my_player_contact");
  const v = data as Record<string, unknown> | null;
  if (error || !v || typeof v.phone !== "string" || !e164.test(v.phone) || typeof v.share !== "boolean" ||
    typeof v.whatsapp_consent !== "boolean" || typeof v.whatsapp_verified !== "boolean") return null;
  return { phone: v.phone, share: v.share, whatsappConsent: v.whatsapp_consent, whatsappVerified: v.whatsapp_verified };
}

export async function saveMyPlayerContact(input: { phone: string; share: boolean; whatsappConsent: boolean }): Promise<"saved" | "duplicate" | "invalid" | "error"> {
  if (typeof input?.phone !== "string" || typeof input.share !== "boolean" || typeof input.whatsappConsent !== "boolean") return "invalid";
  if (input.phone.trim() && !normalizePhone(input.phone)) return "invalid";
  const client = await createSupabaseServerClient();
  if (!client) return "error";
  const { data, error } = await client.rpc("save_my_player_contact", {
    p_phone: input.phone.trim() || null, p_share: input.share, p_whatsapp_consent: input.whatsappConsent,
  });
  if (error) return error.code === "22023" ? "invalid" : "error";
  if (data === "duplicate") return "duplicate";
  if (data !== "saved") return "error";
  revalidatePath("/[locale]/players/[username]", "page");
  revalidatePath("/[locale]/dashboard/[section]", "page");
  return "saved";
}
