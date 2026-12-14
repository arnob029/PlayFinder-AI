import createMiddleware from "next-intl/middleware";
import { createServerClient } from "@supabase/ssr";
import type { NextRequest } from "next/server";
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
  await client.auth.getClaims();
  return response;
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
