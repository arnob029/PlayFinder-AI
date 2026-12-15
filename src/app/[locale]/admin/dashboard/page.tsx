import { AdminWorkspace } from '@/components/dashboards/AdminWorkspace';
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { DEFAULT_LOCALE, type AppLocale } from "@/lib/i18n/config";
import { routing } from "@/lib/i18n/routing";
import { NOINDEX_ROBOTS } from "@/lib/seo/metadata";
import { AdminDashboardContent } from "@/components/dashboards/AdminDashboardContent";
import { isFixtureMode } from "@/lib/supabase/config";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: AppLocale = hasLocale(routing.locales, rawLocale)
    ? rawLocale
    : DEFAULT_LOCALE;
  const tSeo = await getTranslations({ locale, namespace: "seo" });

  return {
    title: tSeo("admin_dashboard_title"),
    robots: NOINDEX_ROBOTS,
  };
}

export default async function AdminDashboardPage({ params }: { params: Promise<{ locale: string }> }) {
 const {locale}=await params;
 if(!hasLocale(routing.locales,locale))notFound();
 setRequestLocale(locale);
 if(isFixtureMode())return <AdminDashboardContent/>;
 return <AdminWorkspace locale={locale}/>;
}
