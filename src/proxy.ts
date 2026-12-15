import createMiddleware from "next-intl/middleware";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isProtectedPath } from "@/lib/auth/protected-path";
import { safeReturnPath } from "@/lib/auth/return-path";
import { routing } from "@/lib/i18n/routing";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

const localize = createMiddleware(routing);

export default async function proxy(request: NextRequest) {
  const config = getSupabasePublicConfig();
  if (!config) return localize(request);

  let response = localize(request);
  const client = createServerClient(config.url, config.publicKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookies, headers) {
        for (const { name, value } of cookies) request.cookies.set(name, value);
        response = localize(request);
        for (const { name, value, options } of cookies) {
          response.cookies.set(name, value, options);
        }
        for (const [key, value] of Object.entries(headers ?? {})) {
          response.headers.set(key, value);
        }
      },
    },
  });
  const { data, error } = await client.auth.getClaims();
  if (isProtectedPath(request.nextUrl.pathname) && (error || !data?.claims?.sub)) {
    const locale = request.nextUrl.pathname.match(/^\/(en|bn)(\/|$)/)?.[1] ?? "bn";
    const login = new URL(`/${locale}/login`, request.url);
    login.searchParams.set("next", safeReturnPath(request.nextUrl.pathname + request.nextUrl.search) ?? "/dashboard");
    const redirect = NextResponse.redirect(login);
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }
  return response;
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
