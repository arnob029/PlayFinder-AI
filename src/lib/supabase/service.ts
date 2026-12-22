import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "./config";

/**
 * Server-only client for the payment gateway callback. It uses the service role key from a non-public
 * environment variable and is never imported by client components. It can call only the narrow
 * service-role payment functions granted in migration 030.
 */
export function createSupabaseServiceClient() {
  const config = getSupabasePublicConfig();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!config || !key) return null;
  return createClient(config.url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
