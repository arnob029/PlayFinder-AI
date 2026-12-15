import { NextResponse, type NextRequest } from "next/server";
import { hasLocale } from "next-intl";
import { routing } from "@/lib/i18n/routing";
import { createRecoveryServerClient, RECOVERY_PROOF_COOKIE, recoveryDigest } from "@/lib/auth/recovery-session";
import { authRedirectUrl } from "@/lib/auth/callback-url";

export async function GET(request: NextRequest, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return new NextResponse(null, { status: 404 });
  const destination = authRedirectUrl(request, `/${locale}/auth/reset-password`);
  const response = NextResponse.redirect(destination);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.cookies.delete(RECOVERY_PROOF_COOKIE);
  try {
    const code = request.nextUrl.searchParams.get("code");
    const hash = request.nextUrl.searchParams.get("token_hash");
    if ((code && !hash && /^[\w-]{10,512}$/.test(code)) || (hash && !code && /^[\w-]{20,512}$/.test(hash) && request.nextUrl.searchParams.get("type") === "recovery")) {
      const client = await createRecoveryServerClient();
      if (client) {
        const result = hash ? await client.auth.verifyOtp({ type: "recovery", token_hash: hash }) : await client.auth.exchangeCodeForSession(code!);
        // PKCE recovery verifiers carry the recovery redirect type. Signup/login grants are rejected.
        const recovery = hash || ("redirectType" in result.data && result.data.redirectType === "recovery");
        if (!result.error && recovery && result.data.session && result.data.user) {
          const verified = await client.auth.getUser();
          if (!verified.error && verified.data.user?.id === result.data.user.id) {
            response.cookies.set(RECOVERY_PROOF_COOKIE, recoveryDigest(result.data.session.access_token), { httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "lax", path: "/", maxAge: 600 });
            return response;
          }
        }
        await client.auth.signOut({ scope: "local" });
      }
    }
  } catch { /* Do not log token-bearing callback URLs or provider errors. */ }
  destination.searchParams.set("state", "expired");
  response.headers.set("Location", destination.toString());
  return response;
}
