"use client";

import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import type { AppLocale } from "@/lib/i18n/config";
import {
  buildLocaleSwitchHref,
  persistLocaleCookie,
} from "@/lib/i18n/switch-href";

export function LanguageSwitcher() {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("common");
  const pathname = usePathname();
  const router = useRouter();

  function handleSwitch(targetLocale: AppLocale) {
    if (targetLocale === locale) return;
    persistLocaleCookie(targetLocale);

    const search =
      typeof window !== "undefined" ? window.location.search : "";
    const target = buildLocaleSwitchHref({
      pathname,
      search,
      targetLocale,
    });

    const queryStr = target.query
      ? `?${new URLSearchParams(target.query).toString()}`
      : "";
    router.replace(`${target.pathname}${queryStr}`);
  }

  return (
    <div
      role="group"
      aria-label={t("aria.language_switcher")}
      className="inline-flex items-center gap-1 rounded-sm border border-border-subtle bg-bg-surface p-1"
    >
      <button
        type="button"
        onClick={() => handleSwitch("en")}
        aria-pressed={locale === "en"}
        aria-label={t("language.switch_to_en")}
        className={`min-h-[36px] rounded-xs px-2.5 text-sm font-medium transition-colors ${
          locale === "en"
            ? "bg-brand-primary text-text-inverse"
            : "text-text-primary hover:bg-bg-surface-muted"
        }`}
      >
        {t("language.en")}
      </button>
      <button
        type="button"
        onClick={() => handleSwitch("bn")}
        aria-pressed={locale === "bn"}
        aria-label={t("language.switch_to_bn")}
        className={`min-h-[36px] rounded-xs px-2.5 text-sm font-medium transition-colors ${
          locale === "bn"
            ? "bg-brand-primary text-text-inverse"
            : "text-text-primary hover:bg-bg-surface-muted"
        }`}
      >
        {t("language.bn")}
      </button>
    </div>
  );
}
