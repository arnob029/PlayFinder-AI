import Link from "next/link";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { routing } from "@/lib/i18n/routing";
import { getAccountSession } from "@/lib/auth/account-session";
import { getMyOwnerApplication } from "@/lib/auth/owner-applications";
import { SportsHero } from "@/components/ui/SportsHero";
import { NOINDEX_ROBOTS } from "@/lib/seo/metadata";

export const metadata = { robots: NOINDEX_ROBOTS };
export default async function OwnerOnboardingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const session = await getAccountSession();
  if (!session.isAuthenticated) redirect(`/${locale}/login?next=/owner/onboarding`);
  if (session.role === "owner") redirect(`/${locale}/owner/dashboard`);
  const [result, t] = await Promise.all([getMyOwnerApplication(), getTranslations("auth.onboarding")]);
  return <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
    <SportsHero eyebrow="PlayFinder AI" title={t("heading")} description={t("description")} />
    <section className="space-y-4 rounded-2xl border border-border-subtle bg-bg-surface p-6">
      {result.application ? <><h2 className="text-h2">{result.application.business_name}</h2><p role="status">{t(result.application.status)}</p>{result.application.decision_reason && <p className="text-sm text-text-secondary">{result.application.decision_reason}</p>}</> : <p role="status">{t("unavailable")}</p>}
      <Link href={`/${locale}/dashboard`} className="inline-flex min-h-11 items-center font-semibold text-brand-primary hover:underline">{t("account")}</Link>
    </section>
  </main>;
}
