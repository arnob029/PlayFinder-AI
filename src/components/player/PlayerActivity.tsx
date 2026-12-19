import type { getTranslations } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import type { PlayerActivity } from "@/lib/data/services/player-activity";

type T = Awaited<ReturnType<typeof getTranslations<"players">>>;
type Common = Awaited<ReturnType<typeof getTranslations<"common">>>;
const DIMENSIONS = ["teamwork", "punctuality", "sportsmanship", "communication", "reliability"] as const;
const formatDate = (value: string, locale: AppLocale) =>
  new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" }).format(new Date(value));
const sportLabel = (common: Common, sport: string) => (["football", "cricket", "badminton", "basketball"].includes(sport) ? common(`sport.${sport}`) : sport);

export function PlayerActivityStats({ activity, t }: { activity: PlayerActivity; t: T }) {
  const percent = Math.round((activity.xpIntoLevel / 500) * 100);
  return (
    <>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl bg-bg-canvas p-5"><p className="text-sm text-text-secondary">{t("profile.overall_rating")}</p>
          <p className="mt-3 text-xl font-bold text-brand-primary" data-testid="activity-rating">{activity.ratingAverage === null ? t("activity.no_rating") : `${activity.ratingAverage.toFixed(1)} / 5`}</p>
          <p className="mt-1 text-sm text-text-secondary">{t("activity.rating_count", { count: activity.ratingCount })}</p></div>
        <div className="rounded-xl bg-bg-canvas p-5"><p className="text-sm text-text-secondary">{t("activity.level_label")}</p>
          <p className="mt-3 text-xl font-bold text-brand-primary" data-testid="activity-level">{t("activity.level", { level: activity.level })}</p>
          <p className="mt-1 text-sm text-text-secondary">{activity.xpPoints} XP</p></div>
        <div className="rounded-xl bg-bg-canvas p-5"><p className="text-sm text-text-secondary">{t("profile.matches_played")}</p>
          <p className="mt-3 text-xl font-bold text-brand-primary" data-testid="activity-matches">{activity.matchesCompleted}</p></div>
        <div className="rounded-xl bg-bg-canvas p-5"><p className="text-sm text-text-secondary">{t("profile.xp_progress")}</p>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-border-subtle" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><div className="h-full bg-brand-primary" style={{ width: `${percent}%` }} /></div>
          <p className="mt-1 text-sm text-text-secondary">{percent}%</p></div>
      </div>
      {activity.ratingDimensions && (
        <div className="mt-6"><h3 className="font-semibold">{t("profile.rating_breakdown")}</h3>
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">{DIMENSIONS.map((key) => (
            <div key={key} className="flex justify-between rounded-lg bg-bg-canvas px-3 py-2"><dt>{t(`profile.dim_${key}`)}</dt><dd className="font-semibold tabular-nums">{activity.ratingDimensions![key].toFixed(1)}</dd></div>
          ))}</dl></div>
      )}
    </>
  );
}

export function PlayerActivityHistory({ activity, locale, t, common }: { activity: PlayerActivity; locale: AppLocale; t: T; common: Common }) {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <section className="rounded-2xl border border-border-subtle bg-bg-surface p-6 sm:p-8" aria-labelledby="activity-matches-title">
        <h2 id="activity-matches-title" className="text-h2">{t("activity.history_title")}</h2>
        {activity.recentMatches.length === 0 ? <p className="mt-4 text-text-secondary" role="status">{t("activity.no_matches")}</p> : (
          <ul className="mt-4 space-y-3">{activity.recentMatches.map((match, index) => (
            <li key={`${match.playedOn}-${index}`} className="rounded-xl bg-bg-canvas p-4">
              <p className="font-semibold">{match.title ?? sportLabel(common, match.sport)}</p>
              <p className="text-sm text-text-secondary">{sportLabel(common, match.sport)} · {match.district} · {formatDate(match.playedOn, locale)}</p>
            </li>))}</ul>)}
      </section>
      <section className="rounded-2xl border border-border-subtle bg-bg-surface p-6 sm:p-8" aria-labelledby="activity-reviews-title">
        <h2 id="activity-reviews-title" className="text-h2">{t("activity.reviews_title")}</h2>
        {activity.recentReviews.length === 0 ? <p className="mt-4 text-text-secondary" role="status">{t("activity.no_reviews")}</p> : (
          <ul className="mt-4 space-y-3">{activity.recentReviews.map((review, index) => (
            <li key={`${review.reviewedOn}-${index}`} className="rounded-xl bg-bg-canvas p-4">
              <p className="flex flex-wrap items-center justify-between gap-2"><span className="font-semibold">{review.reviewerName}</span><span className="tabular-nums text-brand-primary">{review.rating.toFixed(1)} / 5</span></p>
              {review.comment && <p className="mt-2 text-sm">{review.comment}</p>}
              <p className="mt-2 text-xs text-text-secondary">{sportLabel(common, review.sport)} · {formatDate(review.reviewedOn, locale)}</p>
            </li>))}</ul>)}
      </section>
    </div>
  );
}
