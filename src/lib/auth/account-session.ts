import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isUserRole } from "@/lib/data/contracts/enums";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isFixtureMode } from "@/lib/supabase/config";
import type { AuthSession } from "./mock-session";

type AccountSession = AuthSession & { failure?: "denied" | "unavailable" };

const signedOutSession: AccountSession = {
  isAuthenticated: false,
  role: "guest",
  userId: null,
  username: null,
  displayName: null,
  isMockSession: false,
};

export async function readAccountSession(client: SupabaseClient): Promise<AccountSession> {
  const { data, error } = await client.auth.getUser();
  if (error) {
    if (error.name === "AuthSessionMissingError" || error.status === 401 || error.status === 403) {
      return signedOutSession;
    }
    return { ...signedOutSession, failure: "unavailable" };
  }
  if (!data.user) return signedOutSession;

  const { data: profile, error: profileError } = await client
    .from("profiles")
    .select("role_key, account_status, username, display_name")
    .eq("id", data.user.id)
    .maybeSingle();
  if (profileError) {
    return { ...signedOutSession, failure: profileError.code === "42501" ? "denied" : "unavailable" };
  }
  if (profile?.account_status !== "active" || !isUserRole(profile.role_key)) {
    return { ...signedOutSession, failure: "denied" };
  }

  return {
    isAuthenticated: true,
    role: profile.role_key,
    userId: data.user.id,
    username: profile.username,
    displayName: profile.display_name,
    isMockSession: false,
  };
}

export const getAccountSession = cache(async () => {
  const client = await createSupabaseServerClient();
  if (client) return readAccountSession(client);
  return isFixtureMode() ? signedOutSession : { ...signedOutSession, failure: "unavailable" as const };
});
