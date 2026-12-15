import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { PlayerWorkspace, playerSections, type PlayerSection } from "@/components/dashboards/PlayerWorkspace";
import { routing } from "@/lib/i18n/routing";
import { NOINDEX_ROBOTS } from "@/lib/seo/metadata";

export const metadata: Metadata = { robots: NOINDEX_ROBOTS };

export default async function DashboardSectionPage({ params }: { params: Promise<{ locale: string; section: string }> }) {
  const { locale, section } = await params;
  if (!hasLocale(routing.locales, locale) || !playerSections.includes(section as PlayerSection)) notFound();
  setRequestLocale(locale);
  return <PlayerWorkspace locale={locale} section={section as PlayerSection} />;
}
