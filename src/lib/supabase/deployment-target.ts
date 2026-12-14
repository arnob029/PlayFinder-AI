const targets = {
  staging: "buoijjanorijrzdrpkcc.supabase.co",
  production: "rylgyfhwhqkzfijqhpgj.supabase.co",
} as const;

export function matchesSupabaseTarget(url: URL, target?: string): boolean {
  if (target === "staging" || target === "production") {
    return url.protocol === "https:" && url.host === targets[target] && !url.port;
  }
  return !target && url.hostname !== targets.production;
}

export function isHttpsOrigin(value?: string): boolean {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
      && url.pathname === "/" && !url.username && !url.password && !url.search && !url.hash;
  } catch {
    return false;
  }
}
