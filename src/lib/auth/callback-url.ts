import { headers } from "next/headers";

/** A Vercel preview must call back to itself; every other environment uses the configured site. */
function configuredSiteUrl() {
  const preview = process.env.VERCEL_ENV === "preview"
    ? (process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL)?.trim() : undefined;
  return preview ? `https://${preview}` : process.env.NEXT_PUBLIC_SITE_URL?.trim();
}

/** Keep callback cookies and the clean destination on the same canonical host. */
export function authRedirectUrl(request: Request, pathname: string) {
  const incoming = new URL(request.url);
  const configured = configuredSiteUrl();
  if (configured) {
    const site = new URL(configured);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(site.hostname);
    if ((site.protocol === "https:" || (local && site.protocol === "http:")) && site.pathname === "/" && !site.username && !site.password && !site.search && !site.hash) return new URL(pathname, site);
  }
  const host = request.headers.get("host");
  if (host) {
    const local = new URL(`${incoming.protocol}//${host}`);
    if (["localhost", "127.0.0.1", "[::1]"].includes(local.hostname) && !local.username && !local.password) return new URL(pathname, local);
  }
  return new URL(pathname, incoming);
}

/** Deployment configuration wins. Only a same-host loopback origin is inferred locally. */
export async function authCallbackUrl(locale: string, path: "confirm" | "recovery") {
  let origin = configuredSiteUrl();
  if (!origin && !process.env.VERCEL) {
    const request = await headers();
    const candidate = request.get("origin");
    if (candidate) {
      const url = new URL(candidate);
      if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && url.host === request.get("host")) origin = url.origin;
    }
  }
  if (!origin) return null;
  try {
    const url = new URL(origin);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if ((url.protocol !== "https:" && !(local && url.protocol === "http:")) || url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    return new URL(`/${locale === "bn" ? "bn" : "en"}/auth/${path}`, url);
  } catch { return null; }
}
