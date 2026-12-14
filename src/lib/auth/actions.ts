"use server";

import { createClient } from "@supabase/supabase-js";
import { isPublicRegistrationRole } from "@/lib/data/contracts/enums";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { readAccountSession } from "./account-session";

function authFailure(error: { status?: number; name: string }) {
  return error.name === "AuthRetryableFetchError" || !error.status ||
    error.status === 429 || error.status >= 500 ? "unavailable" as const : "invalid" as const;
}

export async function signIn(email: string, password: string) {
  if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
    return { status: "invalid" } as const;
  }
  const client = await createSupabaseServerClient();
  if (!client) return { status: "unavailable" } as const;
  const { error } = await client.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) return { status: authFailure(error) };

  const session = await readAccountSession(client);
  if (!session.isAuthenticated || session.role === "guest") {
    await client.auth.signOut();
    return { status: session.failure ?? "denied" } as const;
  }
  return { status: "signedIn", role: session.role } as const;
}

export async function registerAccount(input: {
  role: unknown;
  email: string;
  password: string;
  displayName: string;
  accountName: string;
}) {
  if (
    !input || !isPublicRegistrationRole(input.role) ||
    typeof input.email !== "string" || typeof input.password !== "string" ||
    typeof input.displayName !== "string" || typeof input.accountName !== "string"
  ) return { status: "invalid" } as const;

  const email = input.email.trim().toLowerCase();
  const displayName = input.displayName.trim();
  const accountName = input.accountName.trim();
  if (
    !email || !displayName || displayName.length > 100 || !accountName ||
    accountName.length > 100 || input.password.length < 8 ||
    (input.role === "player" && !/^[a-z0-9_]{3,32}$/i.test(accountName))
  ) return { status: "invalid" } as const;

  const client = await createSupabaseServerClient();
  if (!client) return { status: "unavailable" } as const;
  const { data, error } = await client.auth.signUp({
    email,
    password: input.password,
    options: {
      data: {
        registration_role: input.role,
        display_name: displayName,
        account_name: accountName,
      },
    },
  });
  if (error) return { status: error.code === "signup_disabled" ? "signupDisabled" : authFailure(error) } as const;
  if (!data.session) return { status: "checkEmail" } as const;

  const session = await readAccountSession(client);
  if (!session.isAuthenticated || session.role === "guest") {
    await client.auth.signOut();
    return { status: session.failure ?? "denied" } as const;
  }
  return { status: "signedIn", role: session.role } as const;
}

export async function signOut() {
  const client = await createSupabaseServerClient();
  if (!client) return false;
  const { error } = await client.auth.signOut({ scope: "local" });
  return !error;
}

export type RecoveryStatus = "idle" | "sent" | "saved" | "unavailable" | "invalid" | "invalidCode" | "passwordRejected";

function recoveryClient() {
  const config = getSupabasePublicConfig();
  return config && createClient(config.url, config.publicKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

function recoveryEmail(form: FormData) {
  const raw = form.get("email");
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

export async function requestPasswordRecovery(_previous: RecoveryStatus, form: FormData): Promise<RecoveryStatus> {
  const email = recoveryEmail(form);
  if (!email) return "invalid";
  const client = recoveryClient();
  if (!client) return "unavailable";
  const { error } = await client.auth.resetPasswordForEmail(email);
  if (!error || error.code === "user_not_found") return "sent";
  return "unavailable";
}

export async function finishPasswordRecovery(_previous: RecoveryStatus, form: FormData): Promise<RecoveryStatus> {
  const email = recoveryEmail(form);
  const token = form.get("code");
  const password = form.get("newPassword");
  if (!email || typeof token !== "string" || !/^\d{6}$/.test(token.trim()) ||
      typeof password !== "string" || password.length < 8 || password !== form.get("confirmPassword")) return "invalid";
  const client = recoveryClient();
  if (!client) return "unavailable";
  const { data, error } = await client.auth.verifyOtp({ email, token: token.trim(), type: "recovery" });
  if (error) return authFailure(error) === "unavailable" ? "unavailable" : "invalidCode";
  if (!data.session || !data.user) return "invalidCode";
  const changed = await client.auth.updateUser({ password });
  await client.auth.signOut({ scope: "local" });
  if (!changed.error) return "saved";
  return authFailure(changed.error) === "unavailable" ? "unavailable" : "passwordRejected";
}
