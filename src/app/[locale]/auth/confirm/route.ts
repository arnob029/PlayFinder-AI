import { NextResponse, type NextRequest } from "next/server";
import { hasLocale } from "next-intl";
import { routing } from "@/lib/i18n/routing";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeReturnPath } from "@/lib/auth/return-path";
import { authRedirectUrl } from "@/lib/auth/callback-url";

export async function GET(request: NextRequest, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return new NextResponse(null, { status: 404 });

  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const code = request.nextUrl.searchParams.get("code");
  const confirmationType = request.nextUrl.searchParams.get("type") === "email_change" ? "email_change" : "email";
  const destination = authRedirectUrl(request, `/${locale}/login`);
  const next = safeReturnPath(request.nextUrl.searchParams.get("next"));
  if (next) destination.searchParams.set("next", next);
  let outcome: "invalid" | "other_browser" = "invalid";
  try {
    const client = await createSupabaseServerClient();
    if (client && (tokenHash || code)) {
      const { error } = tokenHash
        ? await client.auth.verifyOtp({ type: confirmationType, token_hash: tokenHash })
        : await client.auth.exchangeCodeForSession(code!);
      // Supabase verifies the address before it issues a PKCE code. Without this browser's
      // verifier cookie no session can be created, but the link itself was not bad.
      if (error && !tokenHash && error.name === "AuthPKCECodeVerifierMissingError") outcome = "other_browser";
      if (!error) {
        const { data, error: userError } = await client.auth.getUser();
        const signedOut = await client.auth.signOut({ scope: "local" });
        if (!userError && data.user?.email_confirmed_at && !signedOut.error) {
          const response = NextResponse.redirect(destination);
          response.cookies.set("playfinder-email-verified", "yes", { httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", maxAge: 60, path: `/${locale}/login` });
          response.headers.set("Cache-Control", "no-store");
          response.headers.set("Referrer-Policy", "no-referrer");
          return response;
        }
      }
    }
  } catch {
    // Provider/network failures use the same safe response; never log confirmation credentials.
  }
  destination.searchParams.set("confirmation", outcome);
  const response = NextResponse.redirect(destination);
  response.cookies.delete({ name: "playfinder-email-verified", path: `/${locale}/login` });
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
