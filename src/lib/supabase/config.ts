import { matchesSupabaseTarget } from "./deployment-target";

function publicEnvironment() {
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim(),
    publishable: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim(),
    legacy: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim(),
  };
}

export function isFixtureMode(): boolean {
  const { url, publishable, legacy } = publicEnvironment();
  return !process.env.NEXT_PUBLIC_PLAYFINDER_TARGET && !url && !publishable && !legacy;
}

function hasAnonClaim(key: string): boolean {
  const jwt = key.split(".");
  if (jwt.length !== 3 || jwt.some((part) => !/^[\w-]+$/.test(part))) return false;
  try {
    const claims = JSON.parse(atob(jwt[1].replace(/-/g, "+").replace(/_/g, "/")));
    return claims?.role === "anon";
  } catch {
    return false;
  }
}

export function getSupabasePublicConfig(): { url: string; publicKey: string } | null {
  const { url, publishable, legacy } = publicEnvironment();
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
    if (!(parsed.protocol === "https:" || (loopback && parsed.protocol === "http:")) ||
        parsed.username || parsed.password || parsed.pathname !== "/" || parsed.search || parsed.hash ||
        !matchesSupabaseTarget(parsed, process.env.NEXT_PUBLIC_PLAYFINDER_TARGET?.trim())) return null;
  } catch {
    return null;
  }
  if (publishable) return /^sb_publishable_[\w-]+$/.test(publishable) ? { url, publicKey: publishable } : null;
  return legacy && hasAnonClaim(legacy) ? { url, publicKey: legacy } : null;
}
