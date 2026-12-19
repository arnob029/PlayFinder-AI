import { NextResponse, type NextRequest } from "next/server";
import { hasLocale } from "next-intl";
import { routing } from "@/lib/i18n/routing";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeReturnPath } from "@/lib/auth/return-path";
import { authRedirectUrl } from "@/lib/auth/callback-url";

type Outcome = "success" | "expired" | "invalid" | "other_browser";

// The provider reports a link that is expired or already used with these codes.
const EXPIRED_CODES = new Set(["otp_expired", "flow_state_expired", "flow_state_not_found"]);

export async function GET(request: NextRequest, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return new NextResponse(null, { status: 404 });

  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const code = request.nextUrl.searchParams.get("code");
  const confirmationType = request.nextUrl.searchParams.get("type") === "email_change" ? "email_change" : "email";
  const destination = authRedirectUrl(request, `/${locale}/email-verified`);
  const next = safeReturnPath(request.nextUrl.searchParams.get("next"));
  if (next) destination.searchParams.set("next", next);
  // A malformed link carries no credentials at all; a provider error redirect names its reason.
  let outcome: Outcome = EXPIRED_CODES.has(request.nextUrl.searchParams.get("error_code") ?? "") ? "expired" : "invalid";
  try {
    const client = await createSupabaseServerClient();
    if (client && (tokenHash || code)) {
      const { error } = tokenHash
        ? await client.auth.verifyOtp({ type: confirmationType, token_hash: tokenHash })
        : await client.auth.exchangeCodeForSession(code!);
      if (error) {
        // Supabase verifies the address before it issues a PKCE code. Without this browser's
        // verifier cookie no session can be created, but the link itself was not bad.
        outcome = !tokenHash && error.name === "AuthPKCECodeVerifierMissingError" ? "other_browser"
          : EXPIRED_CODES.has(error.code ?? "") ? "expired" : "invalid";
      } else {
        const { data, error: userError } = await client.auth.getUser();
        const signedOut = await client.auth.signOut({ scope: "local" });
        if (!userError && data.user?.email_confirmed_at && !signedOut.error) outcome = "success";
      }
    }
  } catch {
    // Provider/network failures use the same safe response; never log confirmation credentials.
  }
  destination.searchParams.set("status", outcome);
  const response = NextResponse.redirect(destination);
  if (outcome === "success") {
    response.cookies.set("playfinder-email-verified", "yes", { httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", maxAge: 600, path: `/${locale}/email-verified` });
  } else {
    response.cookies.delete({ name: "playfinder-email-verified", path: `/${locale}/email-verified` });
  }
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
