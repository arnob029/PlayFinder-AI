"use client";

import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { stripLocalePrefix } from "@/lib/i18n/switch-href";

export function PageBackButton() {
  const router = useRouter();
  const pathname = stripLocalePrefix(usePathname());
  const locale = useLocale();
  const t = useTranslations("common");
  if (pathname === "/") return null;

  const fallback = pathname.startsWith("/facilities/") || pathname.startsWith("/discover/")
    ? "/discover"
    : pathname.startsWith("/players/")
      ? "/players"
      : pathname.startsWith("/matches/") ? "/matches" : "/";

  function goBack() {
    const navigation = (window as Window & { navigation?: { canGoBack: boolean } }).navigation;
    const sameSiteReferrer = document.referrer.startsWith(window.location.origin + "/");
    if (navigation?.canGoBack ?? (sameSiteReferrer && window.history.length > 1)) {
      router.back();
    } else {
      router.replace(`/${locale}${fallback}`);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pt-3 sm:px-6">
      <button type="button" onClick={goBack} className="inline-flex min-h-[44px] items-center gap-2 rounded-sm px-2 text-sm font-semibold text-brand-primary hover:bg-brand-primary-subtle">
        <span aria-hidden="true">←</span>
        {t("nav.back")}
      </button>
    </div>
  );
}
