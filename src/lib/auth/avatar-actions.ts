"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { readAccountSession } from "./account-session";
import { AVATAR_BUCKET, AVATAR_MAX_BYTES, avatarExtension, isOwnedAvatar } from "./avatar-validation";

export type AvatarStatus = "idle" | "saved" | "invalid" | "denied" | "configuration" | "conflict" | "error" | "cleanupPending";

export async function updateAvatar(_previous: AvatarStatus, form: FormData): Promise<AvatarStatus> {
  try { return await performAvatarUpdate(form); } catch { return "error"; }
}

async function performAvatarUpdate(form: FormData): Promise<AvatarStatus> {
  if (!(form instanceof FormData) || !["upload","delete"].includes(String(form.get("operation")))) return "invalid";
  const client = await createSupabaseServerClient();
  if (!client) return "configuration";
  const session = await readAccountSession(client);
  if (!session.isAuthenticated || !session.userId || session.isMockSession) return "denied";
  const current = await client.rpc("get_my_avatar");
  if (current.error) return ["PGRST202","42883"].includes(current.error.code) ? "configuration" : "error";
  if (current.data !== null && typeof current.data !== "string") return "error";
  let path: string | null = null;
  if (form.get("operation") === "upload") {
    const file = form.get("image");
    if (!(file instanceof File) || file.size > AVATAR_MAX_BYTES || !file.size) return "invalid";
    const bytes = new Uint8Array(await file.arrayBuffer());
    const extension = avatarExtension(file.type,bytes);
    if (!extension) return "invalid";
    path = `${session.userId}/${randomUUID()}.${extension}`;
    const uploaded = await client.storage.from(AVATAR_BUCKET).upload(path,bytes,{contentType:file.type,upsert:false});
    if (uploaded.error) return "error";
  }
  const result = await client.rpc("set_my_avatar",{p_path:path,p_expected:current.data});
  if (result.error || result.data !== true) {
    if (path) await client.storage.from(AVATAR_BUCKET).remove([path]);
    return !result.error && result.data === false ? "conflict" : "error";
  }
  let cleanupPending = false;
  if (isOwnedAvatar(current.data,session.userId) && current.data !== path) {
    const removed = await client.storage.from(AVATAR_BUCKET).remove([current.data]);
    cleanupPending = Boolean(removed.error);
  }
  revalidatePath("/[locale]","layout");
  return cleanupPending ? "cleanupPending" : "saved";
}
