"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { AppLocale } from "@/lib/i18n/config";

export function Footer() {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("common");

  function localePath(href: string): string {
    return `/${locale}${href}`;
  }

  return (
    <footer
      role="contentinfo"
      className="border-t border-border-subtle bg-bg-surface text-text-primary"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 lg:flex-row lg:items-start lg:justify-between lg:px-6">
        <div className="max-w-sm">
          <Link
            href={localePath("/")}
            className="text-h3 font-bold text-brand-primary no-underline"
          >
            {t("brand_name")}
          </Link>
          <p className="mt-2 text-sm text-text-secondary">
            {t("footer.tagline")}
          </p>
          <p className="mt-2 text-xs text-text-secondary">
            {t("footer.demo_notice")}
          </p>
        </div>

        <nav aria-label={t("aria.footer_navigation")}>
          <h2 className="text-sm font-semibold text-text-primary">
            {t("footer.navigation_heading")}
          </h2>
          <ul className="mt-2 flex flex-wrap gap-4 lg:flex-col lg:gap-1.5">
            <li>
              <Link
                href={localePath("/discover")}
                className="inline-flex min-h-[36px] items-center text-sm text-text-secondary no-underline transition-colors hover:text-brand-primary"
              >
                {t("nav.discover")}
              </Link>
            </li>
            <li>
              <Link
                href={localePath("/players")}
                className="inline-flex min-h-[36px] items-center text-sm text-text-secondary no-underline transition-colors hover:text-brand-primary"
              >
                {t("nav.players")}
              </Link>
            </li>
            <li>
              <Link
                href={localePath("/matches")}
                className="inline-flex min-h-[36px] items-center text-sm text-text-secondary no-underline transition-colors hover:text-brand-primary"
              >
                {t("nav.matches")}
              </Link>
            </li>
            <li>
              <Link
                href={localePath("/about")}
                className="inline-flex min-h-[36px] items-center text-sm text-text-secondary no-underline transition-colors hover:text-brand-primary"
              >
                {t("nav.about")}
              </Link>
            </li>
          </ul>
        </nav>

        <div className="flex flex-col items-start gap-2">
          <p className="text-xs text-text-secondary">
            {t("footer.copyright")}
          </p>
        </div>
      </div>
    </footer>
  );
}
