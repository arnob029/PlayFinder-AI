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

export async function registerAccount(input: {
  role: unknown;
  email: string;
  password: string;
  displayName: string;
  accountName: string;
  locale?: string;
  next?: string | null;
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
    email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !displayName || displayName.length > 100 || !accountName ||
    accountName.length > 100 || input.password.length < 8 || input.password.length > 1024 ||
    (input.role === "player" && !/^[a-z0-9_]{3,32}$/i.test(accountName))
  ) return { status: "invalid" } as const;

  const client = await createSupabaseServerClient();
  if (!client) return { status: "unavailable" } as const;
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
