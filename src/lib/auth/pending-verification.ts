/** Remembers, for this browser tab only, which address a verification email was sent to. */
const KEY = "playfinder-pending-verification";

export type PendingVerification = { email: string; role: "player" | "owner" };

export function rememberPendingVerification(value: PendingVerification) {
  try { window.sessionStorage.setItem(KEY, JSON.stringify(value)); } catch { /* storage unavailable: the page falls back to the sign-up form */ }
}

export function readPendingVerification(): PendingVerification | null {
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(KEY) ?? "null");
    return parsed && typeof parsed.email === "string" && (parsed.role === "player" || parsed.role === "owner") ? parsed : null;
  } catch { return null; }
}

export function pendingVerificationSnapshot() {
  try { return window.sessionStorage.getItem(KEY); } catch { return null; }
}
