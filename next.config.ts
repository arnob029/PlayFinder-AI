import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from "next/constants";
import createNextIntlPlugin from "next-intl/plugin";
import { getSupabasePublicConfig } from "./src/lib/supabase/config";
import { isHttpsOrigin } from "./src/lib/supabase/deployment-target";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default function configureNext(phase: string): NextConfig {
  const target = process.env.NEXT_PUBLIC_PLAYFINDER_TARGET?.trim();
  if (phase === PHASE_DEVELOPMENT_SERVER || phase === PHASE_PRODUCTION_BUILD) {
    const hosted = process.env.VERCEL === "1" || Boolean(process.env.VERCEL_ENV);
    if (target === "production" && (phase !== PHASE_PRODUCTION_BUILD || !hosted || process.env.VERCEL_ENV !== "production")) {
      throw new Error("Production Supabase requires an explicitly configured Vercel Production build.");
    }
    if (target || hosted) {
      if ((target !== "staging" && target !== "production") || !getSupabasePublicConfig()) {
        throw new Error("The website deployment target and Supabase public configuration must match.");
      }
    } else if (/^https?:\/\/rylgyfhwhqkzfijqhpgj\.supabase\.co(?:[:/]|$)/i.test(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "")) {
      throw new Error("Local builds cannot use the production Supabase project.");
    }
    if (hosted && (!isHttpsOrigin(process.env.NEXT_PUBLIC_SITE_URL) || !isHttpsOrigin(process.env.PLAYER_SYNERGY_API_URL)
      || !process.env.PLAYER_SYNERGY_API_KEY?.trim())) {
      throw new Error("A hosted website needs its HTTPS site and model origins and a server-only model key.");
    }
  }
  return withNextIntl({
    experimental: { serverActions: { bodySizeLimit: "3mb" } },
    async headers() {
      return target === "staging" || target === "production" ? [{
        source: "/:path*", headers: [{ key: "X-PlayFinder-Target", value: target }],
      }] : [];
    },
  });
}
