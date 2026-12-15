import { NextResponse } from "next/server";
import { getAccountSession } from "./account-session";

/** APIs must authorize independently of client navigation and Proxy. */
export async function requireApiAccount() {
  try {
    const session = await getAccountSession();
    if (!session.isAuthenticated || !session.userId || session.isMockSession || session.role === "guest") {
      return NextResponse.json({ error: "Authentication required" }, { status: session.failure === "unavailable" ? 503 : 401 });
    }
    return null;
  } catch {
    return NextResponse.json({ error: "Account service unavailable" }, { status: 503 });
  }
}
