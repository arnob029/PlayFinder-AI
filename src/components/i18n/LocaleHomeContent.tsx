"use client";

import { useTranslations } from "next-intl";

export function LocaleHomeContent() {
  const t = useTranslations("common");

  return (
    <div>
      <h1 className="text-h1">{t("brand_name")}</h1>
      <p className="mt-1 text-sm text-text-secondary">
        {t("shell_placeholder_subtitle")}
      </p>
    </div>
  );
}
