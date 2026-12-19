"use server";

import { isPublicRegistrationRole } from "@/lib/data/contracts/enums";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { readAccountSession } from "./account-session";
import { safeReturnPath } from "./return-path";
import { authCallbackUrl } from "./callback-url";
import { getMyOwnerApplication } from "./owner-applications";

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
  if (session.role === "player") {
    const { application, unavailable } = await getMyOwnerApplication(client);
    if (unavailable) { await client.auth.signOut({ scope: "local" }); return { status: "unavailable" } as const; }
    if (application && application.status !== "approved") return { status: "pendingApproval" } as const;
  }
  return { status: "signedIn", role: session.role } as const;
}

const PLAYER_USERNAME = /^[A-Za-z0-9_]{3,32}$/;
export type RegistrationUsernameCheck = "available" | "taken" | "invalid" | "unknown";

/**
 * Asks the database whether a Player username is free. "unknown" means the check could not be made
 * (for example the database function is not installed yet); callers must not treat it as a verdict.
 */
export async function checkRegistrationUsername(username: unknown): Promise<RegistrationUsernameCheck> {
  if (typeof username !== "string" || !PLAYER_USERNAME.test(username.trim())) return "invalid";
  const client = await createSupabaseServerClient();
  if (!client) return "unknown";
  const { data, error } = await client.rpc("check_username_availability", { p_username: username });
  return !error && (data === "available" || data === "taken" || data === "invalid") ? data : "unknown";
}

export async function registerAccount(input: {
  role: unknown;
  email: string;
  password: string;
  confirmPassword?: string;
  displayName: string;
  accountName: string;
  locale?: string;
  next?: string | null;
}) {
  if (
    !input || !isPublicRegistrationRole(input.role) ||
    typeof input.email !== "string" || typeof input.password !== "string" ||
    typeof input.displayName !== "string" || typeof input.accountName !== "string" ||
    typeof input.confirmPassword !== "string"
  ) return { status: "invalid" } as const;
  if (input.password !== input.confirmPassword) return { status: "passwordMismatch" } as const;

  const email = input.email.trim().toLowerCase();
  const displayName = input.displayName.trim();
  const accountName = input.accountName.trim();
  if (
    email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !displayName || displayName.length > 100 || !accountName ||
    accountName.length > 100 || input.password.length < 8 || input.password.length > 1024 ||
    (input.role === "player" && !PLAYER_USERNAME.test(accountName))
  ) return { status: "invalid" } as const;

  const client = await createSupabaseServerClient();
  if (!client) return { status: "unavailable" } as const;
  // Checked again at submit time; the unique constraint still decides if two people race.
  if (input.role === "player" && await checkRegistrationUsername(accountName) === "taken") return { status: "usernameUnavailable" } as const;
  const callback = await authCallbackUrl(input.locale ?? "en", "confirm");
  if (!callback) return { status: "configuration" } as const;
  if (input.role === "owner") {
    const policy = await client.rpc("owner_registration_policy");
    if (policy.error || policy.data !== "self_service_owner_v1") return { status: "ownerSetupRequired" } as const;
  }
  const next = safeReturnPath(input.next ?? null);
  if (callback && next) callback.searchParams.set("next", next);
  const { data, error } = await client.auth.signUp({
    email,
    password: input.password,
    options: {
      ...(callback ? { emailRedirectTo: callback.toString() } : {}),
      data: {
        registration_role: input.role,
        display_name: displayName,
        account_name: accountName,
      },
    },
  });
  if (error) {
    // A username claimed after the check above surfaces as a generic database error. Ask again:
    // only a username that is still free means something else went wrong.
    const mayBeDuplicate = input.role === "player" &&
      (error.code === "23505" || /profiles_username_key|Database error saving new user/.test(error.message ?? ""));
    if (mayBeDuplicate) {
      return { status: await checkRegistrationUsername(accountName) === "available" ? "provisioningFailed" : "usernameUnavailable" } as const;
    }
    const status = error.status === 429 || ["over_email_send_rate_limit", "over_request_rate_limit"].includes(error.code ?? "") ? "rateLimited"
      : error.code === "signup_disabled" ? "signupDisabled"
      : ["weak_password", "same_password"].includes(error.code ?? "") ? "passwordRejected"
      : error.code === "unexpected_failure" ? "provisioningFailed"
      : error.code === "email_address_invalid" ? "invalid"
      : error.code === "email_address_not_authorized" ? "emailDelivery"
      : authFailure(error);
    return { status } as const;
  }
  if (!data.user) return { status: "provisioningFailed" } as const;
  if (!data.session) return { status: input.role === "owner" ? "checkEmailOwner" : "checkEmail" } as const;

  const session = await readAccountSession(client);
  if (!session.isAuthenticated || session.role === "guest") {
    await client.auth.signOut();
    return { status: session.failure ?? "denied" } as const;
  }
  if (input.role === "owner") {
    const { application } = await getMyOwnerApplication(client);
    if (!application || application.status !== "self_registered" || session.role !== "owner") {
      await client.auth.signOut({ scope: "local" });
      return { status: "provisioningFailed" } as const;
    }
    return { status: "signedIn", role: "owner" } as const;
  }
  return { status: "signedIn", role: session.role } as const;
}

export async function signOut() {
  const client = await createSupabaseServerClient();
  if (!client) return false;
  const { error } = await client.auth.signOut({ scope: "local" });
  return !error;
}

export type ResendVerificationResult = "sent" | "rateLimited" | "invalid" | "unavailable" | "configuration";

/** Sends the verification email again. Same callback and allowlisted redirect as sign-up. */
export async function resendVerificationEmail(input: { email: unknown; locale?: string; next?: string | null }): Promise<ResendVerificationResult> {
  const email = typeof input?.email === "string" ? input.email.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "invalid";
  const client = await createSupabaseServerClient();
  if (!client) return "unavailable";
  const callback = await authCallbackUrl(input.locale ?? "en", "confirm");
  if (!callback) return "configuration";
  const next = safeReturnPath(input.next ?? null);
  if (next) callback.searchParams.set("next", next);
  const { error } = await client.auth.resend({ type: "signup", email, options: { emailRedirectTo: callback.toString() } });
  if (!error) return "sent";
  return error.status === 429 || ["over_email_send_rate_limit", "over_request_rate_limit"].includes(error.code ?? "") ? "rateLimited"
    : error.code === "email_address_invalid" ? "invalid" : "unavailable";
}
