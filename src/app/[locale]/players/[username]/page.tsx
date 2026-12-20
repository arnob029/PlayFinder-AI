import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { isFixtureMode } from "@/lib/supabase/config";
import { notFound } from "next/navigation";

import { DEFAULT_LOCALE, type AppLocale } from "@/lib/i18n/config";
import { routing } from "@/lib/i18n/routing";
import { formatDate } from "@/lib/i18n/formatters";
import { buildLocaleAlternates } from "@/lib/seo/metadata";
import { mockPlayerService } from "@/lib/data/services";
import { Breadcrumbs } from "@/components/navigation/Breadcrumbs";
import { PlayerProfileActions } from "@/components/player/PlayerProfileActions";
import { ConnectedPlayerProfile } from "@/components/player/ConnectedPlayers";
import { CommunityPagePending } from "@/components/ui/CommunityPagePending";
import { RatingRadar } from "@/components/player/RatingRadar";

interface PlayerProfilePageProps {
  params: Promise<{
    locale: string;
    username: string;
  }>;
  searchParams: Promise<{
    returnTo?: string;
  }>;
}

export async function generateMetadata({
  params,
}: PlayerProfilePageProps): Promise<Metadata> {
  const { locale: rawLocale, username } = await params;
  const locale: AppLocale = hasLocale(routing.locales, rawLocale)
    ? rawLocale
    : DEFAULT_LOCALE;
  const tSeo = await getTranslations({ locale, namespace: "seo" });

  if (!isFixtureMode()) return { robots: { index: false, follow: false } };
  const player = await mockPlayerService.getPlayerProfile(
    username,
  );

  if (!player) {
    return { title: "Player Not Found — PlayFinder" };
  }

  return {
    title: tSeo("player_profile_title", {
      displayName: player.displayName,
      username: player.username,
    }),
    description: tSeo("player_profile_description", {
      displayName: player.displayName,
    }),
    alternates: buildLocaleAlternates(
      `/players/${encodeURIComponent(player.username)}`,
      locale,
    ),
  };
}

function PlayerAvatar({
  avatarUrl,
  displayName,
}: {
  avatarUrl: string | null;
  displayName: string;
}) {
  const initials = displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();

  return (
    <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-primary-subtle text-2xl font-bold text-brand-primary">
      {avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={avatarUrl}
          alt={displayName}
          className="h-full w-full object-cover"
        />
      ) : (
        initials || "P"
      )}
    </div>
  );
}

export default async function PlayerProfilePage({
  params,
  searchParams,
}: PlayerProfilePageProps) {
  const { locale: rawLocale, username } = await params;
  if (!hasLocale(routing.locales, rawLocale)) {
    notFound();
  }
  const locale: AppLocale = rawLocale;
  setRequestLocale(locale);
  if (!isFixtureMode()) {
    return (
      <Suspense fallback={<CommunityPagePending />}>
        <ConnectedPlayerProfile locale={locale} username={username} context={await searchParams} />
      </Suspense>
    );
  }

  const query = await searchParams;
  const t = await getTranslations({ locale, namespace: "players" });
  const tCommon = await getTranslations({ locale, namespace: "common" });

  const player = await mockPlayerService.getPlayerProfile(
    username,
  );

  if (!player) {
    notFound();
  }

  const requestedReturnUrl = query.returnTo;
  const defaultReturnUrl = `/${locale}/players`;

  const backUrl =
    requestedReturnUrl?.startsWith(`/${locale}/players`) &&
    !requestedReturnUrl.startsWith("//") &&
    !requestedReturnUrl.includes("\\")
      ? requestedReturnUrl
      : defaultReturnUrl;

  const ratingItems = [
    { key: "teamwork" as const, label: t("profile.dim_teamwork"), value: player.ratings.teamwork },
    { key: "punctuality" as const, label: t("profile.dim_punctuality"), value: player.ratings.punctuality },
    { key: "sportsmanship" as const, label: t("profile.dim_sportsmanship"), value: player.ratings.sportsmanship },
    { key: "communication" as const, label: t("profile.dim_communication"), value: player.ratings.communication },
    { key: "reliability" as const, label: t("profile.dim_reliability"), value: player.ratings.reliability },
  ];

  const sportPositions = player.sportPositions ?? {};
  const xpPoints = player.xpPoints ?? player.matchesPlayed * 25;
  const xpPercent = Math.min(100, Math.round((xpPoints % 500) / 5));

  return (
    <main className="min-h-screen bg-bg-canvas text-text-primary">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={backUrl}
            className="inline-flex min-h-[40px] items-center gap-2 text-sm font-semibold text-brand-primary hover:underline"
          >
            <span aria-hidden="true">←</span>
            {t("profile.back_to_players")}
          </Link>

          <PlayerProfileActions
            username={player.username}
            displayName={player.displayName}
          />
        </div>

        <div className="mt-4">
          <Breadcrumbs
            items={[
              { label: tCommon("nav.players"), href: "/players" },
              { label: player.displayName },
            ]}
          />
        </div>

        <div className="mt-4 rounded-sm border border-border-subtle bg-bg-surface px-4 py-2.5 text-xs text-text-secondary">
          {t("privacy_notice")}
        </div>

        {/* Profile Header */}
        <section className="sports-hero player-profile-banner mt-6 p-5 sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <PlayerAvatar
              avatarUrl={player.avatarUrl}
              displayName={player.displayName}
            />

            <div className="min-w-0 flex-1">
              <h1 className="text-h1 break-words text-text-primary">
                {player.displayName}
              </h1>
              <p className="mt-1 text-sm text-text-secondary">
                @{player.username}
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                {player.preferredSports.map((sport) => (
                  <span
                    key={sport}
                    className="rounded-sm bg-brand-primary-subtle px-3 py-1 text-xs font-semibold text-brand-primary"
                  >
                    {tCommon(`sport.${sport}`)}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-md border border-brand-accent bg-brand-accent-subtle p-4 sm:min-w-36 sm:text-center">
              <p className="text-2xl font-bold text-brand-primary tabular-nums">
                {player.ratings.overall !== null
                  ? player.ratings.overall.toFixed(1)
                  : "—"}
              </p>
              <p className="mt-1 text-xs text-text-secondary">
                ★ {t("profile.overall_rating")}
              </p>
              <p className="mt-1 text-xs text-text-secondary">
                {t("discovery.reviews_count", {
                  count: player.ratings.reviewCount,
                })}
              </p>
            </div>
          </div>

          <div className="mt-8 grid gap-5 border-t border-border-subtle pt-6 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs text-text-secondary">
                {t("profile.skill_level")}
              </p>
              <p className="mt-1 font-semibold">
                {tCommon(`skill_level.${player.skillLevel}`)}
              </p>
            </div>
            <div>
              <p className="text-xs text-text-secondary">
                {t("profile.playing_style")}
              </p>
              <p className="mt-1 font-semibold">
                {player.playingStyle
                  ? t(`styles.${player.playingStyle}`)
                  : "—"}
              </p>
            </div>
            <div>
              <p className="text-xs text-text-secondary">
                {t("profile.experience")}
              </p>
              <p className="mt-1 font-semibold">{player.experience || "—"}</p>
            </div>
            <div>
              <p className="text-xs text-text-secondary">
                {t("profile.preferred_location")}
              </p>
              <p className="mt-1 font-semibold">
                {[player.preferredArea, player.preferredDistrict]
                  .filter(Boolean)
                  .join(", ") || "—"}
              </p>
            </div>
          </div>
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          {/* Left Column */}
          <div className="space-y-6">
            <section className="rounded-md border border-border-subtle bg-bg-surface p-5">
              <h2 className="text-h3 text-text-primary">
                {t("profile.playing_positions")}
              </h2>

              <div className="mt-4 space-y-4">
                {player.preferredSports.map((sport) => {
                  const positions = sportPositions[sport] ?? [];
                  return (
                    <div key={sport}>
                      <h3 className="text-sm font-semibold text-brand-primary">
                        {tCommon(`sport.${sport}`)}
                      </h3>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {positions.length > 0 ? (
                          positions.map((pos) => (
                            <span
                              key={`${sport}-${pos}`}
                              className="rounded-sm bg-brand-accent-subtle px-3 py-1 text-xs font-medium text-brand-primary"
                            >
                              {pos}
                            </span>
                          ))
                        ) : (
                          <span className="text-sm text-text-secondary">
                            {t("profile.position_unspecified")}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-md border border-border-subtle bg-bg-surface p-5">
              <h2 className="text-h3 text-text-primary">
                {t("profile.player_stats")}
              </h2>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-sm bg-bg-canvas p-4">
                  <p className="text-2xl font-bold text-brand-primary tabular-nums">
                    {player.matchesPlayed}
                  </p>
                  <p className="mt-1 text-xs text-text-secondary">
                    {t("profile.matches_played")}
                  </p>
                </div>
                <div className="rounded-sm bg-bg-canvas p-4">
                  <p className="text-2xl font-bold text-brand-primary tabular-nums">
                    {xpPoints} XP
                  </p>
                  <p className="mt-1 text-xs text-text-secondary">
                    {player.xpTier ?? t("profile.xp_progress")}
                  </p>
                </div>
              </div>

              <div className="mt-4">
                <div className="flex justify-between text-xs text-text-secondary">
                  <span>{t("profile.xp_progress")}</span>
                  <span className="tabular-nums">{xpPercent}%</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-brand-primary-subtle">
                  <div
                    className="h-full rounded-full bg-brand-primary"
                    style={{ width: `${xpPercent}%` }}
                  />
                </div>
              </div>
            </section>

            <section className="rounded-md border border-border-subtle bg-bg-surface p-5">
              <h2 className="text-h3 text-text-primary">
                {t("profile.rating_breakdown")}
              </h2>
              <RatingRadar items={ratingItems} label={t("profile.rating_breakdown")} />
              <div className="mt-4 space-y-3">
                {ratingItems.map((item) => (
                  <div key={item.key}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-text-secondary">{item.label}</span>
                      <span className="font-semibold tabular-nums">
                        {item.value !== null ? item.value.toFixed(1) : "—"}
                      </span>
                    </div>
                    {item.value !== null && (
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-brand-primary-subtle">
                        <div
                          className="h-full rounded-full bg-brand-primary"
                          style={{
                            width: `${Math.min(100, Math.max(0, (item.value / 5) * 100))}%`,
                          }}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right Column */}
          <div className="space-y-6 lg:col-span-2">
            <section className="rounded-md border border-border-subtle bg-bg-surface p-5 sm:p-6">
              <h2 className="text-h3 text-text-primary">
                {t("profile.match_history")}
              </h2>
              {player.recentMatchHistory.length === 0 ? (
                <p className="mt-4 text-sm text-text-secondary">
                  {t("profile.no_match_history")}
                </p>
              ) : (
                <div className="mt-4 divide-y divide-border-subtle">
                  {player.recentMatchHistory.map((match) => (
                    <article
                      key={match.matchId}
                      className="flex flex-col gap-1 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="font-semibold text-text-primary">
                          {tCommon(`sport.${match.sport}`)}
                        </p>
                        <p className="text-sm text-text-secondary">
                          {match.generalLocation}
                        </p>
                      </div>
                      <time
                        dateTime={match.date}
                        className="text-sm text-text-secondary"
                      >
                        {formatDate(match.date, locale)}
                      </time>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-md border border-border-subtle bg-bg-surface p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-h3 text-text-primary">
                  {t("profile.reviews")}
                </h2>
                <span className="text-xs text-text-secondary">
                  {t("discovery.reviews_count", {
                    count: player.reviews.length,
                  })}
                </span>
              </div>

              {player.reviews.length === 0 ? (
                <p className="mt-4 text-sm text-text-secondary">
                  {t("profile.no_reviews")}
                </p>
              ) : (
                <div className="mt-4 space-y-4">
                  {player.reviews.map((review) => (
                    <article
                      key={review.reviewId}
                      className="rounded-sm border border-border-subtle bg-bg-canvas p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-text-primary">
                            {review.reviewerDisplayName}
                          </p>
                          <p className="text-xs text-text-secondary">
                            @{review.reviewerUsername}
                          </p>
                        </div>
                        <time
                          dateTime={review.createdAt}
                          className="text-xs text-text-secondary"
                        >
                          {formatDate(review.createdAt, locale)}
                        </time>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {ratingItems.map((item) => (
                          <div key={item.key}>
                            <p className="text-xs text-text-secondary">
                              {item.label}
                            </p>
                            <p className="text-sm font-semibold tabular-nums">
                              {review.ratings[item.key].toFixed(1)} / 5
                            </p>
                          </div>
                        ))}
                      </div>

                      {review.comment && (
                        <p className="mt-3 border-t border-border-subtle pt-3 text-sm text-text-secondary">
                          {review.comment}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
