import type { Metadata } from "next";
import type { AppLocale } from "@/lib/i18n/config";

/**
 * Provisional example domain until production domain configuration in Phase 8
 * (per SYSTEM_ARCHITECTURE.md §10 and SITEMAP_AND_NAVIGATION.md §5.1).
 */
export const PROVISIONAL_SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://playfinder.app";

export const NOINDEX_ROBOTS: NonNullable<Metadata["robots"]> = {
  index: false,
  follow: false,
};

/**
 * Builds canonical and hreflang alternate URLs for explicit `/bn/...` and `/en/...` routes.
 */
export function buildLocaleAlternates(
  logicalPath: string,
  locale: AppLocale,
): NonNullable<Metadata["alternates"]> {
  const normalized =
    logicalPath === "/"
      ? ""
      : logicalPath.startsWith("/")
        ? logicalPath
        : `/${logicalPath}`;

  const bnUrl = `${PROVISIONAL_SITE_URL}/bn${normalized}`;
  const enUrl = `${PROVISIONAL_SITE_URL}/en${normalized}`;

  return {
    canonical: locale === "bn" ? bnUrl : enUrl,
    languages: {
      bn: bnUrl,
      en: enUrl,
      "x-default": bnUrl,
    },
  };
}
