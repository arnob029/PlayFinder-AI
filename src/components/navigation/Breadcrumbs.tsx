"use client";

import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { AppLocale } from "@/lib/i18n/config";

export interface BreadcrumbItem {
  label: string;
  /** Locale-relative path (e.g. "/discover"). Omit on the current/last crumb. */
  href?: string;
}

export interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  includeHome?: boolean;
}

/**
 * Accessible Breadcrumbs navigation (SITEMAP_AND_NAVIGATION.md §2.6).
 * Not displayed on `/`, `/login`, `/register`, or dashboard routes.
 */
export function Breadcrumbs({ items, includeHome = true }: BreadcrumbsProps) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("common");

  const allItems: BreadcrumbItem[] = includeHome
    ? [{ label: t("breadcrumb.home"), href: "/" }, ...items]
    : items;

  if (allItems.length === 0) return null;

  return (
    <nav
      aria-label={t("aria.breadcrumb")}
      className="border-b border-border-subtle bg-bg-canvas px-4 py-2.5 lg:px-6"
    >
      <ol className="mx-auto flex max-w-6xl flex-wrap items-center gap-1.5 text-sm text-text-secondary">
        {allItems.map((item, index) => {
          const isLast = index === allItems.length - 1;
          const localizedHref = item.href
            ? item.href === "/"
              ? `/${locale}`
              : `/${locale}${item.href}`
            : undefined;

          return (
            <li key={`${item.label}-${index}`} className="flex items-center gap-1.5">
              {index > 0 && (
                <span aria-hidden="true" className="text-text-muted">
                  /
                </span>
              )}
              {!isLast && localizedHref ? (
                <Link
                  href={localizedHref}
                  className="rounded-xs py-1 text-text-secondary no-underline transition-colors hover:text-brand-primary"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={isLast ? "page" : undefined}
                  className="font-medium text-text-primary"
                >
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
