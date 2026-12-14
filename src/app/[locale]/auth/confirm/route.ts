import { NextResponse, type NextRequest } from "next/server";
import { hasLocale } from "next-intl";
import { routing } from "@/lib/i18n/routing";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { readAccountSession } from "@/lib/auth/account-session";

export async function GET(request: NextRequest, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return new NextResponse(null, { status: 404 });

  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const code = request.nextUrl.searchParams.get("code");
  const confirmationType = request.nextUrl.searchParams.get("type") === "email_change" ? "email_change" : "email";
  const client = await createSupabaseServerClient();
  if (client && (tokenHash || code)) {
    const { error } = tokenHash
      ? await client.auth.verifyOtp({ type: confirmationType, token_hash: tokenHash })
      : await client.auth.exchangeCodeForSession(code!);
    if (!error) {
      const session = await readAccountSession(client);
      const path = session.role === "owner" ? "/owner/dashboard"
        : session.role === "super_admin" ? "/admin/dashboard"
        : session.role === "player" ? "/dashboard" : "/login";
      return NextResponse.redirect(new URL(`/${locale}${path}`, request.url));
    }
  }
  const destination = new URL(`/${locale}/login`, request.url);
  destination.searchParams.set("confirmation", "invalid");
  return NextResponse.redirect(destination);
}
