import { isValidLocale, LOCALE_COOKIE_NAME, type AppLocale } from "./config";

/**
 * Strips any leading `/bn` or `/en` prefix from a pathname so a clean
 * locale-relative path is preserved when switching languages.
 */
export function stripLocalePrefix(pathname: string): string {
  const normalized = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const match = normalized.match(/^\/(bn|en)(?:\/(.*))?$/);
  if (!match) return normalized;
  return match[2] ? `/${match[2]}` : "/";
}

/**
 * Builds a locale-switched href preserving route path, dynamic params, and query parameters.
 * Invalid target locales safely fall back to `bn`.
 */
export function buildLocaleSwitchHref(options: {
  pathname: string;
  search?: string | URLSearchParams | null;
  targetLocale: string;
}): { pathname: string; query?: Record<string, string> } {
  const safeLocale: AppLocale = isValidLocale(options.targetLocale)
    ? options.targetLocale
    : "bn";
  const relativePath = stripLocalePrefix(options.pathname);
  const queryString =
    typeof options.search === "string"
      ? options.search.replace(/^\?/, "")
      : options.search instanceof URLSearchParams
        ? options.search.toString()
        : "";

  const basePath =
    relativePath === "/" ? `/${safeLocale}` : `/${safeLocale}${relativePath}`;

  if (!queryString) {
    return { pathname: basePath };
  }

  const params = new URLSearchParams(queryString);
  const query: Record<string, string> = {};
  params.forEach((value, key) => {
    query[key] = value;
  });

  return { pathname: basePath, query };
}

/**
 * Persists the user's explicit locale choice in the primary server-readable cookie.
 */
export function persistLocaleCookie(locale: AppLocale): void {
  if (typeof document === "undefined") return;
  document.cookie = `${LOCALE_COOKIE_NAME}=${locale}; Path=/; Max-Age=${60 * 60 * 24 * 365}; SameSite=Lax`;
}
