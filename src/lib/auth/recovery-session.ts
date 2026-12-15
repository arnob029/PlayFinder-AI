import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

export const RECOVERY_PROOF_COOKIE = "pf-recovery-proof";
export const recoveryDigest = (token: string) => createHash("sha256").update(token).digest("hex");

/** Separate cookies keep a recovery grant out of normal application authentication. */
export async function createRecoveryServerClient() {
  const config = getSupabasePublicConfig();
  if (!config) return null;
  const store = await cookies();
  return createServerClient(config.url, config.publicKey, {
    cookieOptions: { name: "pf-recovery", path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https:") ?? false },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (values) => {
        try { for (const { name, value, options } of values) store.set(name, value, options); }
        catch { /* Reads in Server Components cannot write. Callbacks/actions persist changes. */ }
      },
    },
  });
}

export async function getVerifiedRecoveryClient() {
  const proof = (await cookies()).get(RECOVERY_PROOF_COOKIE)?.value;
  if (!proof || !/^[0-9a-f]{64}$/.test(proof)) return null;
  const client = await createRecoveryServerClient();
  if (!client) return null;
  const { data: user, error } = await client.auth.getUser();
  if (error || !user.user) return null;
  const { data } = await client.auth.getSession();
  return data.session && recoveryDigest(data.session.access_token) === proof ? client : null;
}
