import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { listPlayerDashboardMatches } from "@/lib/data/services/connected-matches";
import { formatDateTime } from "@/lib/i18n/formatters";
import type { AppLocale } from "@/lib/i18n/config";

export async function PlayerMatchCards({ locale }: { locale: AppLocale }) {
  const [matches, t, common] = await Promise.all([
    listPlayerDashboardMatches(), getTranslations("dashboard"), getTranslations("common"),
  ]);
  return <section className="space-y-4 rounded-2xl border border-border-subtle bg-bg-surface p-5">
    <h2 className="text-h2">{t("sidebar.matches")}</h2>
    {matches === null ? <p role="alert">{t("design.matches_unavailable")}</p>
      : matches.length === 0 ? <p className="text-text-secondary">{t("design.matches_empty")}</p>
      : <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{matches.map((match) => <li key={match.matchId} className="min-w-0 space-y-2 break-words rounded-xl border border-border-subtle p-4">
        <Link href={`/${locale}/matches/${match.matchId}`} className="font-semibold text-brand-primary hover:underline">{match.sport && common.has(`sport.${match.sport.slug}`) ? common(`sport.${match.sport.slug}`) : t("design.browse_matches")}</Link>
        <p className="text-sm text-text-secondary">{match.generalLocation}</p>
        <time className="block text-sm" dateTime={match.startsAt}>{formatDateTime(match.startsAt, locale)}</time>
        <p className="text-sm">{common(`status.match_${match.status.toLowerCase()}`)}</p>
      </li>)}</ul>}
    <Link href={`/${locale}/matches`} className="inline-flex min-h-11 items-center font-semibold text-brand-primary hover:underline">{t("design.browse_matches")}</Link>
  </section>;
}
