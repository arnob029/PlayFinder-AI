import Link from "next/link";
import { SiteImage } from "@/components/ui/SiteImage";
import { SITE_IMAGES } from "@/lib/assets/site-images";
import { getTranslations } from "next-intl/server";

export default async function LocaleNotFoundPage() {
  const t = await getTranslations("errors");

  return (
    <main className="auth-state-bg flex items-center justify-center px-4 py-16">
      <div className="mx-auto flex w-full max-w-lg flex-col items-center text-center">
        <div className="relative mb-6 aspect-[3/1] w-full overflow-hidden rounded-2xl shadow-sm">
          <SiteImage src={SITE_IMAGES.notFound} sizes="(min-width: 512px) 512px, 100vw" />
        </div>
        <p aria-hidden="true" className="font-heading text-[7rem] font-extrabold leading-none tracking-tight text-brand-primary sm:text-[9rem]">
          4<span className="relative inline-block text-brand-accent">0</span>4
        </p>
        <h1 className="text-h1 mt-2">{t("not_found_title")}</h1>
        <p className="mt-2 text-text-secondary">{t("not_found_message")}</p>
        <Link
          href="/"
          className="mt-8 inline-flex min-h-12 items-center rounded-full bg-brand-accent px-8 text-sm font-bold text-brand-primary no-underline transition hover:brightness-95"
        >
          {t("not_found_cta")}
        </Link>
      </div>
    </main>
  );
}
