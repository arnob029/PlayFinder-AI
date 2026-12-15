import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AVATAR_BUCKET } from "./avatar-validation";

export async function getAvatarUrls(usernames: string[], connection?: SupabaseClient | null) {
  const urls = new Map<string,string>();
  if (!usernames.length) return urls;
  try {
    const client = connection ?? await createSupabaseServerClient();
    if (!client) return urls;
    const {data,error} = await client.rpc("get_profile_avatar_paths",{p_usernames:[...new Set(usernames)].slice(0,26)});
    if (error || !Array.isArray(data)) return urls;
    await Promise.all(data.map(async (row) => {
      if (!row || !usernames.includes(row.username) || typeof row.path !== "string" || !/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(row.path)) return;
      const signed = await client.storage.from(AVATAR_BUCKET).createSignedUrl(row.path,300);
      if (!signed.error && typeof signed.data?.signedUrl === "string") urls.set(row.username,signed.data.signedUrl);
    }));
  } catch { /* Missing forward migration or unavailable Storage preserves the default avatar. */ }
  return urls;
}
