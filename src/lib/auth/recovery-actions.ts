"use server";

import { cookies } from "next/headers";
import { authCallbackUrl } from "./callback-url";
import { createRecoveryServerClient, getVerifiedRecoveryClient, RECOVERY_PROOF_COOKIE } from "./recovery-session";

export type RecoveryRequestState = { status: "idle" | "sent" | "cooldown" | "invalid" | "unavailable" | "configuration"; retryAt: number };
export type RecoveryUpdateStatus = "idle" | "saved" | "invalid" | "expired" | "passwordRejected" | "unavailable";

export async function requestPasswordRecovery(_previous: RecoveryRequestState, form: FormData): Promise<RecoveryRequestState> {
  const raw = form.get("email");
  const email = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { status: "invalid", retryAt: 0 };
  const store = await cookies();
  const retryAt = Number(store.get("pf-reset-cooldown")?.value ?? 0);
  if (retryAt > Date.now() && retryAt <= Date.now() + 60000) return { status: "cooldown", retryAt };
  try {
    const callback = await authCallbackUrl(String(form.get("locale")), "recovery");
    if (!callback) return { status: "configuration", retryAt: 0 };
    const client = await createRecoveryServerClient();
    if (!client) return { status: "configuration", retryAt: 0 };
    const until = Date.now() + 60000;
    store.set("pf-reset-cooldown", String(until), { httpOnly: true, sameSite: "lax", secure: callback.protocol === "https:", path: "/", maxAge: 60 });
    const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: callback.toString() });
    if (!error || error.code === "user_not_found") return { status: "sent", retryAt: until };
    if (error.status === 429) return { status: "cooldown", retryAt: until };
    return { status: "unavailable", retryAt: until };
  } catch { return { status: "unavailable", retryAt: Date.now() + 60000 }; }
}

export async function finishPasswordRecovery(_previous: RecoveryUpdateStatus, form: FormData): Promise<RecoveryUpdateStatus> {
  const password = form.get("newPassword");
  if (typeof password !== "string" || password.length < 8 || password.length > 1024 || password !== form.get("confirmPassword")) return "invalid";
  try {
    const client = await getVerifiedRecoveryClient();
    if (!client) return "expired";
    const { error } = await client.auth.updateUser({ password });
    if (error) return error.status === 401 || error.status === 403 ? "expired" : error.status && error.status < 500 ? "passwordRejected" : "unavailable";
    (await cookies()).delete(RECOVERY_PROOF_COOKIE);
    await client.auth.signOut({ scope: "local" });
    return "saved";
  } catch { return "unavailable"; }
}
