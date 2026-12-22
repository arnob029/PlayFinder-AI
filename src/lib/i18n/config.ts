export const LOCALES = ["bn", "en"] as const;
export type AppLocale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: AppLocale = "bn";
export const LOCALE_COOKIE_NAME = "playfinder_locale";
export const DEFAULT_TIMEZONE = "Asia/Dhaka";

export const INTL_LOCALE_MAP: Record<AppLocale, string> = {
  bn: "bn-BD",
  en: "en-BD",
};

export const I18N_NAMESPACES = [
  "common",
  "auth",
  "discover",
  "facility",
  "players",
  "matches",
  "dashboard",
  "payments",
  "owner",
  "admin",
  "errors",
  "seo",
] as const;

export type I18nNamespace = (typeof I18N_NAMESPACES)[number];

export function isValidLocale(value: unknown): value is AppLocale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/**
 * Parses an HTTP Accept-Language header in descending q-weight order
 * and returns the first supported locale, or null if none matches.
 */
export function parseAcceptLanguage(header: string | null | undefined): AppLocale | null {
  if (!header) return null;

  const candidates = header
    .split(",")
    .map((part, index) => {
      const [rawTag, ...params] = part.trim().split(";");
      const qParam = params.find((p) => p.trim().startsWith("q="));
      const parsedQ = qParam ? Number(qParam.trim().slice(2)) : 1;
      const q = Number.isFinite(parsedQ) ? parsedQ : 0;
      return { tag: rawTag.toLowerCase(), q, index };
    })
    .filter((item) => item.tag.length > 0 && item.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);

  for (const { tag } of candidates) {
    if (tag === "bn" || tag.startsWith("bn-")) return "bn";
    if (tag === "en" || tag.startsWith("en-")) return "en";
  }

  return null;
}

/**
 * Approved locale resolution order (I18N_STRUCTURE.md §7.3):
 * 1. Persisted server-readable cookie (`playfinder_locale`)
 * 2. First-visit `Accept-Language` header
 * 3. Fallback to Bangla (`bn`)
 */
export function resolvePreferredLocale(options: {
  cookieLocale?: string | null;
  acceptLanguageHeader?: string | null;
}): AppLocale {
  if (isValidLocale(options.cookieLocale)) {
    return options.cookieLocale;
  }

  const headerLocale = parseAcceptLanguage(options.acceptLanguageHeader);
  if (headerLocale) {
    return headerLocale;
  }

  return DEFAULT_LOCALE;
}
