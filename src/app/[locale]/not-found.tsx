import Link from "next/link";
import { getTranslations } from "next-intl/server";

export default async function LocaleNotFoundPage() {
  const t = await getTranslations("errors");

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center p-6 text-center">
      <h1 className="text-h1">{t("not_found_title")}</h1>
      <p className="mt-2 text-text-secondary">{t("not_found_message")}</p>
      <Link
        href="/"
        className="mt-6 rounded-sm bg-brand-primary px-4 py-2 text-sm font-medium text-text-inverse"
      >
        {t("not_found_cta")}
      </Link>
    </main>
  );
}
