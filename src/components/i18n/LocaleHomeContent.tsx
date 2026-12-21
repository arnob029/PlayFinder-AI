"use client";

import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { FacilitySummary } from "@/lib/data/contracts";
import type { AppLocale } from "@/lib/i18n/config";
import { formatBdtFromPaisa } from "@/lib/i18n/formatters";
import { submitContactRequest } from "@/app/[locale]/contact-actions";
import { addMockContactInquiry } from "@/lib/data/services/mock-contact-inquiries";
import { SiteImage, IllustrativeBadge } from "@/components/ui/SiteImage";
import { SITE_IMAGES, GENERIC_TURF_IMAGES, pickGeneric } from "@/lib/assets/site-images";

interface LocaleHomeContentProps {
  featuredFacilities: FacilitySummary[];
  mockContact?: boolean;
}

const SPORTS_CATEGORIES = [
  { key: "football", descKey: "home.sport_football_desc", code: "FB" },
  { key: "cricket", descKey: "home.sport_cricket_desc", code: "CR" },
  { key: "basketball", descKey: "home.sport_basketball_desc", code: "BB" },
  { key: "badminton", descKey: "home.sport_badminton_desc", code: "BD" },
] as const;

export function LocaleHomeContent({
  featuredFacilities = [],
  mockContact: fixtureMode = true,
}: LocaleHomeContentProps) {
  const t = useTranslations("common");
  const locale = useLocale() as AppLocale;

  const [contactSubmitted, setContactSubmitted] = React.useState(false);
  const [contactPending, setContactPending] = React.useState(false);
  const [contactFailed, setContactFailed] = React.useState(false);
  const [contactName, setContactName] = React.useState("");
  const [contactEmail, setContactEmail] = React.useState("");
  const [contactRole, setContactRole] = React.useState("guest");
  const [contactMessage, setContactMessage] = React.useState("");

  const sportLabels: Record<string, string> = {
    football: t("sport.football"),
    cricket: t("sport.cricket"),
    badminton: t("sport.badminton"),
    basketball: t("sport.basketball"),
    tennis: t("sport.tennis"),
  };

  const activeFacilities = featuredFacilities.filter(
    (facility) => facility.verificationStatus === "active",
  );

  async function handleContactSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!contactName.trim() || !contactEmail.trim() || !contactMessage.trim()) {
      return;
    }
    setContactPending(true);
    setContactSubmitted(false);
    setContactFailed(false);
    const form = new FormData();
    form.set("name", contactName);
    form.set("email", contactEmail);
    form.set("type", contactRole);
    form.set("message", contactMessage);
    const controls = new FormData(event.currentTarget);
    for (const field of ["subject","phone","website"]) form.set(field,String(controls.get(field) ?? ""));
    try {
      const submitted = fixtureMode ? addMockContactInquiry(form) : await submitContactRequest(form);
      if (!submitted) {
        setContactFailed(true);
        return;
      }
      setContactSubmitted(true);
      setContactName("");
      setContactEmail("");
      setContactMessage("");
    } catch {
      setContactFailed(true);
    } finally {
      setContactPending(false);
    }
  }

  return (
    <div className="overflow-x-hidden">
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden bg-[#15201C] bg-[radial-gradient(ellipse_at_85%_90%,#2f6a4f_0,transparent_60%),repeating-linear-gradient(90deg,#174c3c_0_64px,#15473a_64px_128px)] px-4 py-14 text-white sm:px-6 sm:py-20 lg:px-8">
        <SiteImage src={SITE_IMAGES.homeHero} priority sizes="100vw" className="opacity-40" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-[#0f1d18] via-[#0f1d18]/80 to-[#174C3C]/40" />
        <div className="relative mx-auto max-w-7xl">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center rounded-full border border-[#B7D86A]/40 bg-[#174C3C] px-4 py-1.5 text-xs font-semibold tracking-wide text-[#B7D86A]">
                {t("home.badge")}
              </span>

              <h1 className="text-display mt-5 max-w-2xl text-white" style={{ color: "#FFFFFF" }}>
                {t("home.hero_title")}
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#D2DCD6] sm:text-lg">
                {t("home.hero_description")}
              </p>

              {/* Hero search: submits to the existing Discover search parameter. */}
              <form
                method="get"
                action={`/${locale}/discover`}
                role="search"
                className="mt-7 flex max-w-xl items-center gap-2 rounded-full bg-white p-1.5 shadow-md"
              >
                <label htmlFor="home-hero-search" className="sr-only">
                  {t("home.search_label")}
                </label>
                <input
                  id="home-hero-search"
                  name="search"
                  type="search"
                  placeholder={t("home.search_placeholder")}
                  className="min-h-[44px] min-w-0 flex-1 rounded-full bg-transparent px-4 text-sm text-text-primary outline-none placeholder:text-text-muted"
                />
                <button
                  type="submit"
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full bg-[#B7D86A] px-6 text-sm font-bold text-[#174C3C] transition-colors hover:bg-[#cbe685]"
                >
                  {t("home.search_button")}
                </button>
              </form>

              {/* Primary Hero CTAs */}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Link
                  href={`/${locale}/discover`}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-md bg-[#B7D86A] px-6 py-3 text-sm font-bold text-[#174C3C] no-underline transition-colors hover:bg-[#cbe685]"
                >
                  {t("home.find_turf_cta")}
                </Link>
                <Link
                  href={`/${locale}/players`}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-md border border-white/25 bg-[#202C27] px-6 py-3 text-sm font-semibold text-white no-underline transition-colors hover:border-[#B7D86A] hover:text-[#B7D86A]"
                >
                  {t("home.find_player_cta")}
                </Link>
              </div>

            </div>

            {/* Hero Architectural Pitch Visual */}
            <div className="lg:col-span-5">
              <div className="relative overflow-hidden rounded-lg border border-white/15 bg-[#174C3C] p-6 sm:p-8">
                <svg
                  viewBox="0 0 360 220"
                  aria-hidden="true"
                  className="h-48 w-full rounded-md border border-[#B7D86A]/35 bg-[#123D30] sm:h-56"
                >
                  <rect
                    x="12"
                    y="12"
                    width="336"
                    height="196"
                    fill="none"
                    stroke="#B7D86A"
                    strokeOpacity="0.45"
                    strokeWidth="2"
                  />
                  <line
                    x1="180"
                    y1="12"
                    x2="180"
                    y2="208"
                    stroke="#B7D86A"
                    strokeOpacity="0.45"
                    strokeWidth="2"
                  />
                  <circle
                    cx="180"
                    cy="110"
                    r="34"
                    fill="none"
                    stroke="#B7D86A"
                    strokeOpacity="0.55"
                    strokeWidth="2"
                  />
                  <rect
                    x="12"
                    y="62"
                    width="42"
                    height="96"
                    fill="none"
                    stroke="#B7D86A"
                    strokeOpacity="0.45"
                    strokeWidth="2"
                  />
                  <rect
                    x="306"
                    y="62"
                    width="42"
                    height="96"
                    fill="none"
                    stroke="#B7D86A"
                    strokeOpacity="0.45"
                    strokeWidth="2"
                  />
                  <circle cx="180" cy="110" r="4" fill="#B7D86A" />
                </svg>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xl font-bold text-white">
                      {t("home.hero_card_title")}
                    </p>
                    <p className="mt-1 text-xs font-medium tracking-wide text-[#B7D86A]">
                      {t("home.hero_card_subtitle")}
                    </p>
                  </div>
                  <span className="rounded-sm bg-[#15201C] px-3 py-1.5 text-xs font-semibold text-[#D2DCD6]">
                    {t("home.hero_panel_badge")}
                  </span>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-[#D2DCD6]">
                  {t("home.hero_panel_note")}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Sports Categories */}
      <section className="bg-bg-surface px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <h2 className="text-h1 text-text-primary">
              {t("home.popular_sports")}
            </h2>
            <p className="mt-2 text-sm text-text-secondary sm:text-base">
              {t("home.popular_sports_subtitle")}
            </p>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {SPORTS_CATEGORIES.map((sport) => (
              <Link
                key={sport.key}
                href={`/${locale}/discover?sport=${sport.key}`}
                className="group flex flex-col justify-between rounded-md border border-border-subtle bg-bg-canvas p-6 no-underline transition-colors hover:border-brand-primary hover:bg-brand-primary-subtle"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-sm bg-brand-primary text-xs font-bold tracking-wider text-white">
                    {sport.code}
                  </span>
                  <span className="text-sm font-semibold text-brand-primary group-hover:underline">
                    {t("home.view_all")} →
                  </span>
                </div>

                <div className="mt-5">
                  <h3 className="text-h3 text-text-primary">
                    {sportLabels[sport.key]}
                  </h3>
                  <p className="mt-2 text-sm text-text-secondary">
                    {t(sport.descKey)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Recommended Facilities */}
      <section className="bg-bg-canvas px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-h1 text-text-primary">
                {t("home.featured_title")}
              </h2>
              <p className="mt-2 text-sm text-text-secondary sm:text-base">
                {t(fixtureMode ? "home.featured_description" : "home.featured_connected_description")}
              </p>
            </div>

            <Link
              href={`/${locale}/discover`}
              className="inline-flex min-h-[44px] items-center text-sm font-semibold text-brand-primary hover:underline"
            >
              {t("home.view_all")} →
            </Link>
          </div>

          {activeFacilities.length === 0 ? (
            <div className="mt-8 rounded-md border border-border-subtle bg-bg-surface p-8 text-center">
              <p className="text-sm text-text-secondary">
                {t("home.no_featured_facilities")}
              </p>
              <Link
                href={`/${locale}/discover`}
                className="mt-4 inline-flex min-h-[44px] items-center rounded-sm bg-brand-primary px-5 text-sm font-semibold text-white no-underline hover:bg-brand-primary-hover"
              >
                {t("home.find_turf_cta")}
              </Link>
            </div>
          ) : (
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {activeFacilities.map((facility) => (
                <article
                  key={facility.facilityId}
                  className="flex flex-col overflow-hidden rounded-md border border-border-subtle bg-bg-surface shadow-xs transition-shadow hover:shadow-sm"
                >
                  <div className="relative flex h-44 items-center justify-between overflow-hidden bg-[#1D2D27] p-5 text-white">
                    <SiteImage src={pickGeneric(GENERIC_TURF_IMAGES, facility.slug)} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" />
                    <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
                    <IllustrativeBadge label={t("illustrative_image")} />
                    <div className="relative z-10 mt-auto">
                      {fixtureMode && (
                        <span className="inline-flex rounded-xs bg-[#B7D86A] px-2.5 py-1 text-xs font-bold text-[#174C3C]">
                          {t("home.demo_label")}
                        </span>
                      )}
                      <p className="mt-3 text-sm font-medium text-[#D2DCD6]">
                        {facility.area}, {facility.district}
                      </p>
                    </div>

                    {facility.ratingAvg !== null && (
                      <span className="rounded-sm bg-white/10 px-2.5 py-1 text-sm font-semibold text-white tabular-nums">
                        ★ {facility.ratingAvg.toFixed(1)}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <h3 className="text-h3 text-text-primary">
                        {facility.name}
                      </h3>

                      <div className="mt-3 flex flex-wrap gap-2">
                        {facility.sports.map((sport) => (
                          <span
                            key={sport}
                            className="rounded-xs bg-bg-surface-muted px-2.5 py-1 text-xs font-medium text-text-secondary"
                          >
                            {sportLabels[sport] ?? sport}
                          </span>
                        ))}
                        {facility.groundType && (
                          <span className="rounded-xs bg-brand-primary-subtle px-2.5 py-1 text-xs font-medium text-brand-primary">
                            {t(`ground_type.${facility.groundType}`)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-5 border-t border-border-subtle pt-4">
                      {facility.priceFrom !== null && (
                        <p className="mb-3 text-sm font-bold text-brand-primary tabular-nums">
                          {formatBdtFromPaisa(facility.priceFrom, locale)}
                          <span className="ml-1 font-normal text-text-secondary">
                            {t("home.per_60_min")}
                          </span>
                        </p>
                      )}

                      <Link
                        href={`/${locale}/facilities/${encodeURIComponent(facility.slug)}`}
                        className="inline-flex min-h-[44px] w-full items-center justify-center rounded-sm border border-brand-primary px-4 text-sm font-semibold text-brand-primary no-underline transition-colors hover:bg-brand-primary hover:text-white"
                      >
                        {t("button.view_details")}
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. Feature Highlights */}
      <section className="bg-bg-surface px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <h2 className="text-h1 text-text-primary">
              {t("home.features_title")}
            </h2>
            <p className="mt-2 text-sm text-text-secondary sm:text-base">
              {t("home.features_subtitle")}
            </p>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((index) => (
              <div
                key={index}
                className="rounded-md border border-brand-primary/40 bg-bg-canvas p-6 shadow-sm shadow-brand-primary/10"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-sm bg-brand-accent text-xs font-bold text-[#174C3C] tabular-nums">
                  0{index}
                </span>
                <h3 className="mt-4 text-h3 text-text-primary">
                  {t(`home.feature_${index}_title`)}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                  {t(`home.feature_${index}_desc`)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. How PlayFinder Works */}
      <section className="bg-[#1A2420] px-4 py-14 text-white sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <h2 className="text-h1" style={{ color: "var(--color-bg-surface)" }}>{t("home.how_title")}</h2>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {[1, 2, 3].map((stepNum) => (
              <div
                key={stepNum}
                className="rounded-md border border-white/15 bg-[#22302B] p-6"
              >
                <span className="text-2xl font-bold text-[#B7D86A] tabular-nums">
                  0{stepNum}
                </span>
                <h3 className="mt-4 text-lg font-bold" style={{ color: "var(--color-bg-surface)" }}>
                  {t(`home.step_${stepNum}_title`)}
                </h3>
                <p className="mt-2 rounded-sm bg-[#E5EFCF] px-3 py-2 text-sm font-semibold leading-relaxed text-black">
                  {t(`home.step_${stepNum}_description`)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Why Choose PlayFinder */}
      <section className="bg-bg-surface px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <h2 className="text-h1 text-text-primary">{t("home.why_title")}</h2>
            <p className="mt-2 text-sm text-text-secondary sm:text-base">
              {t("home.why_subtitle")}
            </p>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2">
            {[1, 2, 3, 4].map((index) => (
              <div
                key={index}
                className="rounded-md border border-brand-primary/40 bg-bg-surface p-6 shadow-sm shadow-brand-primary/10"
              >
                <h3 className="text-h3 text-brand-primary">
                  {t(`home.why_${index}_title`)}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                  {t(`home.why_${index}_desc`)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Community Section */}
      <section className="bg-bg-canvas px-4 py-14 sm:px-6 lg:px-8">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-lg bg-brand-primary px-6 py-12 text-white sm:px-10">
          <SiteImage src={SITE_IMAGES.homeCommunity} sizes="(min-width: 1280px) 1280px, 100vw" className="opacity-35" />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-brand-primary via-brand-primary/85 to-transparent" />
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <h2 className="text-h1 text-white">
                {t("home.community_title")}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#E3ECE7] sm:text-base">
                {t("home.community_description")}
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href={`/${locale}/players`}
                className="inline-flex min-h-[44px] items-center justify-center rounded-sm bg-[#B7D86A] px-5 py-2.5 text-sm font-bold text-[#174C3C] no-underline hover:bg-white"
              >
                {t("home.explore_players")}
              </Link>
              <Link
                href={`/${locale}/matches`}
                className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-white/30 px-5 py-2.5 text-sm font-semibold text-white no-underline hover:border-[#B7D86A] hover:text-[#B7D86A]"
              >
                {t("home.explore_matches")}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Gallery Preview */}
      <section className="bg-bg-surface px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <h2 className="text-h1 text-text-primary">
              {t("home.gallery_title")}
            </h2>
            <p className="mt-2 text-sm text-text-secondary">
              {t("home.gallery_subtitle")}
            </p>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="overflow-hidden rounded-md border border-border-subtle bg-bg-canvas"
              >
                <div className="flex h-40 items-end bg-gradient-to-br from-[#174C3C] to-[#15201C] p-5">
                  <span className="rounded-xs bg-[#B7D86A] px-2.5 py-1 text-xs font-bold text-[#174C3C]">
                    {t(`home.gallery_${item}_tag`)}
                  </span>
                </div>
                <div className="p-4">
                  <h3 className="text-base font-semibold text-text-primary">
                    {t(`home.gallery_${item}_title`)}
                  </h3>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 9. About Section */}
      <section className="bg-bg-canvas px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl rounded-md border border-border-subtle bg-bg-surface p-6 sm:p-10">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <span className="text-xs font-bold uppercase tracking-wider text-brand-primary">
                {t("home.about_section_badge")}
              </span>
              <h2 className="mt-2 text-h1 text-text-primary">
                {t("home.about_section_title")}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-text-secondary sm:text-base">
                {t("home.about_section_desc")}
              </p>
            </div>
            <Link
              href={`/${locale}/about`}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-sm bg-brand-primary px-6 py-2.5 text-sm font-semibold text-white no-underline hover:bg-brand-primary-hover"
            >
              {t("home.about_section_cta")}
            </Link>
          </div>
        </div>
      </section>

      {/* 10. Contact Section */}
      <section className="bg-bg-surface px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl">
          <div className="text-center">
            <h2 className="text-h1 text-text-primary">
              {t("home.contact_title")}
            </h2>
            <p className="mt-2 text-sm text-text-secondary">
              {t("home.contact_subtitle")}
            </p>
          </div>

          <form
            onSubmit={handleContactSubmit}
            className="mt-8 space-y-4 rounded-md border border-brand-primary/40 bg-bg-canvas p-4 shadow-sm shadow-brand-primary/10 sm:p-6"
          >
            {fixtureMode && <p className="text-sm text-text-secondary">{t("home.contact_mock_notice")}</p>}
            <label className="hidden" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-2 text-sm font-medium">{t("home.contact_subject")}<input name="subject" required maxLength={160} className="min-h-11 w-full rounded-sm border border-border-strong bg-bg-surface px-3" /></label>
              <label className="block space-y-2 text-sm font-medium">{t("home.contact_phone")}<input name="phone" type="tel" maxLength={24} className="min-h-11 w-full rounded-sm border border-border-strong bg-bg-surface px-3" /></label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="contact-name"
                  className="mb-1.5 block text-sm font-medium text-text-primary"
                >
                  {t("home.contact_name")}
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="min-h-[44px] w-full rounded-sm border border-border-strong bg-bg-surface px-3 text-sm text-text-primary outline-none focus:border-brand-primary"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-email"
                  className="mb-1.5 block text-sm font-medium text-text-primary"
                >
                  {t("home.contact_email")}
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="min-h-[44px] w-full rounded-sm border border-border-strong bg-bg-surface px-3 text-sm text-text-primary outline-none focus:border-brand-primary"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="contact-role"
                className="mb-1.5 block text-sm font-medium text-text-primary"
              >
                {t("home.contact_role")}
              </label>
              <select
                id="contact-role"
                value={contactRole}
                onChange={(e) => setContactRole(e.target.value)}
                className="min-h-[44px] w-full rounded-sm border border-border-strong bg-bg-surface px-3 text-sm text-text-primary outline-none focus:border-brand-primary"
              >
                <option value="player">{t("roles.player")}</option>
                <option value="owner">{t("roles.owner")}</option>
                <option value="guest">{t("roles.guest")}</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="contact-message"
                className="mb-1.5 block text-sm font-medium text-text-primary"
              >
                {t("home.contact_message")}
              </label>
              <textarea
                id="contact-message"
                rows={4}
                maxLength={2700}
                required
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                className="w-full rounded-sm border border-border-strong bg-bg-surface p-3 text-sm text-text-primary outline-none focus:border-brand-primary"
              />
            </div>

            {contactFailed && <p role="alert">{t("home.contact_error")}</p>}
            {contactSubmitted && (
              <div
                role="status"
                className="rounded-sm border border-status-info-border bg-status-info-bg px-4 py-3 text-sm text-status-info-text"
              >
                {t(fixtureMode ? "home.contact_mock_success" : "home.contact_success")}
              </div>
            )}

            <button
              type="submit"
              disabled={contactPending}
              className="inline-flex min-h-[44px] items-center justify-center rounded-sm bg-brand-primary px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-primary-hover"
            >
              {t(contactPending ? "home.contact_sending" : "home.contact_submit")}
            </button>
          </form>
        </div>
      </section>

      {/* 11. Final CTA */}
      <section className="bg-[#15201C] px-4 py-14 text-center text-white sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-h1" style={{ color: "var(--color-brand-accent)" }}>{t("home.final_cta_title")}</h2>
          <p className="mt-3 text-sm text-[#D2DCD6] sm:text-base">
            {t("home.final_cta_desc")}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href={`/${locale}/discover`}
              className="inline-flex min-h-[44px] items-center justify-center rounded-sm bg-[#B7D86A] px-6 text-sm font-bold text-[#174C3C] no-underline hover:bg-white"
            >
              {t("home.find_turf_cta")}
            </Link>
            <Link
              href={`/${locale}/players`}
              className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-white/25 px-6 text-sm font-semibold text-white no-underline hover:border-[#B7D86A] hover:text-[#B7D86A]"
            >
              {t("home.find_player_cta")}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
