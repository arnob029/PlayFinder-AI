"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { AppLocale } from "@/lib/i18n/config";
import { Breadcrumbs } from "@/components/navigation/Breadcrumbs";
import { SiteImage } from "@/components/ui/SiteImage";
import { SITE_IMAGES } from "@/lib/assets/site-images";

export function AboutPageContent() {
  const t = useTranslations("common");
  const locale = useLocale() as AppLocale;

  return (
    <main className="min-h-screen bg-bg-canvas text-text-primary">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <Breadcrumbs items={[{ label: t("breadcrumb.about") }]} />

        {/* Hero / Story */}
        <section className="relative mt-6 overflow-hidden rounded-lg bg-[#15201C] p-6 text-white sm:p-10">
          <SiteImage src={SITE_IMAGES.aboutHero} priority sizes="(min-width: 1152px) 1152px, 100vw" className="opacity-45" />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-[#0f1d18] via-[#0f1d18]/75 to-transparent" />
          <span className="relative inline-flex rounded-full bg-[#B7D86A]/20 px-3 py-1 text-xs font-semibold text-[#B7D86A]">
            {t("about.badge")}
          </span>
          <h1 className="text-display relative mt-4 max-w-3xl text-white" style={{ color: "#FFFFFF" }}>
            {t("about.title")}
          </h1>
          <p className="relative mt-4 max-w-2xl text-base leading-relaxed text-[#D2DCD6]">
            {t("about.subtitle")}
          </p>
        </section>

        {/* Brand Story */}
        <section className="mt-8 grid overflow-hidden rounded-md border border-border-subtle bg-bg-surface md:grid-cols-2">
          <div className="p-6 sm:p-8">
            <h2 className="text-h2 text-text-primary">{t("about.story_title")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-text-secondary sm:text-base">
              {t("about.story_p1")}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-text-secondary sm:text-base">
              {t("about.story_p2")}
            </p>
          </div>
          <div className="relative min-h-56 md:min-h-full">
            <SiteImage src={SITE_IMAGES.aboutStory} sizes="(min-width: 768px) 50vw, 100vw" />
          </div>
        </section>

        {/* Mission & Vision */}
        <section className="mt-8 grid gap-6 md:grid-cols-2">
          <div className="rounded-md border border-border-subtle bg-bg-surface p-6">
            <h2 className="text-h2 text-brand-primary">
              {t("about.mission_title")}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-text-secondary sm:text-base">
              {t("about.mission_desc")}
            </p>
          </div>
          <div className="rounded-md border border-border-subtle bg-bg-surface p-6">
            <h2 className="text-h2 text-brand-primary">
              {t("about.vision_title")}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-text-secondary sm:text-base">
              {t("about.vision_desc")}
            </p>
          </div>
        </section>

        <div className="relative mt-8 h-40 overflow-hidden rounded-md sm:h-56">
          <SiteImage src={SITE_IMAGES.aboutMission} sizes="(min-width: 1152px) 1152px, 100vw" />
        </div>

        {/* Timeline */}
        <section className="mt-8 rounded-md border border-border-subtle bg-bg-surface p-6 sm:p-8">
          <h2 className="text-h2 text-text-primary">
            {t("about.timeline_title")}
          </h2>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {[1, 2, 3].map((step) => (
              <div
                key={step}
                className="rounded-md border border-border-subtle bg-bg-canvas p-5"
              >
                <span className="text-xs font-bold uppercase tracking-wider text-brand-primary">
                  {t(`about.timeline_${step}_phase`)}
                </span>
                <h3 className="mt-2 text-h3 text-text-primary">
                  {t(`about.timeline_${step}_title`)}
                </h3>
                <p className="mt-2 text-sm text-text-secondary">
                  {t(`about.timeline_${step}_desc`)}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Community & Why Choose PlayFinder */}
        <section className="mt-8 grid gap-6 lg:grid-cols-2">
          <div className="overflow-hidden rounded-md border border-border-subtle bg-bg-surface">
            <div className="relative h-44"><SiteImage src={SITE_IMAGES.aboutCommunity} sizes="(min-width: 1024px) 50vw, 100vw" /></div>
            <div className="p-6">
            <h2 className="text-h2 text-text-primary">
              {t("about.community_title")}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-text-secondary sm:text-base">
              {t("about.community_desc")}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href={`/${locale}/discover`}
                className="inline-flex min-h-[44px] items-center rounded-sm bg-brand-primary px-5 text-sm font-semibold text-white no-underline hover:bg-brand-primary-hover"
              >
                {t("about.cta_discover")}
              </Link>
              <Link
                href={`/${locale}/players`}
                className="inline-flex min-h-[44px] items-center rounded-sm border border-brand-primary px-5 text-sm font-semibold text-brand-primary no-underline hover:bg-brand-primary-subtle"
              >
                {t("about.cta_players")}
              </Link>
            </div>
            </div>
          </div>

          <div className="rounded-md border border-border-subtle bg-bg-surface p-6">
            <h2 className="text-h2 text-text-primary">
              {t("about.why_title")}
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-text-secondary">
              {[1, 2, 3].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="mt-1 inline-block h-2 w-2 shrink-0 rounded-full bg-brand-primary"
                  />
                  <span>{t(`about.why_${item}`)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Verified Testimonials (Honest empty state — zero fabricated testimonials) */}
        <section className="mt-8 rounded-md border border-border-subtle bg-bg-surface p-6 sm:p-8">
          <h2 className="text-h2 text-text-primary">
            {t("about.testimonials_title")}
          </h2>
          <p className="mt-3 rounded-sm border border-border-subtle bg-bg-canvas p-4 text-sm text-text-secondary">
            {t("about.testimonials_empty")}
          </p>
        </section>
      </div>
    </main>
  );
}
