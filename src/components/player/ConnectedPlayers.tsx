import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { EmptyState, ErrorBanner } from "@/components/ui/FeedbackStates";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { getConnectedPlayer, listConnectedPlayers, PLAYER_SKILLS, type ConnectedPlayer } from "@/lib/data/services/connected-players";
import { BANGLADESH_DIVISIONS, findDistrictBySlugOrName, SPORT_POSITIONS_BY_SPORT } from "@/lib/data/bangladesh-locations";
import type { AppLocale } from "@/lib/i18n/config";
import { CompatibilityEstimator } from "./CompatibilityEstimator";
import { CompatibilityProvider } from "./CompatibilityProvider";
import { getPlayerBrief } from "@/lib/ai/compatibility";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SITE_IMAGES } from "@/lib/assets/site-images";
import { SportsHero, PlayerInitials } from "@/components/ui/SportsHero";
import { getAccountSession } from "@/lib/auth/account-session";
import { getAvatarUrls } from "@/lib/auth/avatars";
import {PlayerRecommendations} from "./PlayerRecommendations";
import { ManualPlayerSearch } from "./ManualPlayerSearch";
import { PlayerActivityHistory, PlayerActivityStats } from "./PlayerActivity";
import { getPlayerActivity, getPlayerRatingSummaries } from "@/lib/data/services/player-activity";
import { formatRatingBadge } from "@/lib/data/services/player-activity-format";
import { getBookingInvitationContext, listPlayerComments, listSupportedSports } from "@/lib/data/services/player-interactions";
import { isUuid } from "@/lib/data/services/player-interactions-parse";
import { PlayerComments } from "./PlayerComments";
import { SendInvitation } from "./SendInvitation";
import { getCommunityPlayerContact } from "@/lib/data/services/player-contact";
import { PlayerContact } from "./PlayerContact";

const districts = BANGLADESH_DIVISIONS.flatMap((entry) => entry.districts);
const sportKeys = ["football", "cricket", "badminton", "basketball", "tennis"];
const sportPositions = new Map(Object.entries(SPORT_POSITIONS_BY_SPORT));

function PlayerSports({ player, locale, t, common }: {
  player: ConnectedPlayer;
  locale: AppLocale;
  t: Awaited<ReturnType<typeof getTranslations<"players">>>;
  common: Awaited<ReturnType<typeof getTranslations<"common">>>;
}) {
  return (
    <dl className="space-y-1 text-sm">
      <dt className="font-medium">{t("discovery.preferred_sports")}</dt>
      <dd>
        {player.preferredSports.length ? (
          <ul>
            {player.preferredSports.map((sport) => {
              const positions = (player.sportPositions?.[sport] ?? []).map((key) =>
                sportPositions.get(sport)?.find((position) => position.key === key)?.[locale],
              ).filter(Boolean);
              return (
                <li key={sport}>
                  {common.has(`sport.${sport}`) ? common(`sport.${sport}`) : sport}
                  {positions.length > 0 && ` · ${positions.join(", ")}`}
                </li>
              );
            })}
          </ul>
        ) : t("connected.not_specified")}
      </dd>
      <dt className="font-medium">{t("connected.preferred_district")}</dt>
      <dd>{findDistrictBySlugOrName(player.preferredDistrict ?? undefined)?.[locale] ?? t("connected.not_specified")}</dd>
    </dl>
  );
}

export async function ConnectedPlayerDirectory({ locale, searchParams }: {
  locale: AppLocale;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, t, common] = await Promise.all([searchParams, getTranslations("players"), getTranslations("common")]);
  const search = typeof query.search === "string" ? query.search.trim().slice(0, 100) : "";
  const skill = PLAYER_SKILLS.find((value) => value === query.skillLevel) ?? "";
  const selectedSport = sportKeys.find((value) => value === query.sport) ?? "";
  const positions = Object.entries(SPORT_POSITIONS_BY_SPORT).flatMap(([sport, entries]) =>
    entries.map((entry) => ({ sport, key: entry.key, value: `${sport}:${entry.key}`, label: `${common(`sport.${sport}`)} · ${entry[locale]}` })),
  );
  const position = positions.find((entry) => entry.value === query.position);
  const sport = position?.sport ?? selectedSport;
  const district = districts.find((entry) => entry.slug === query.district)?.slug ?? "";
  const after = typeof query.after === "string" ? query.after : "";
  const booking = typeof query.booking === "string" && isUuid(query.booking) ? query.booking : "";
  const [session, supabase] = await Promise.all([getAccountSession(), createSupabaseServerClient()]);
  const viewer = supabase && session.isAuthenticated && !session.isMockSession && session.role === "player" && session.username
    ? await getPlayerBrief(supabase, session.username).catch(() => null) : null;
  const profileHref = (username: string) => {
    const params = new URLSearchParams();
    if (sport) params.set("sport", sport);
    if (booking) params.set("booking", booking);
    return `/${locale}/players/${encodeURIComponent(username)}${params.size ? `?${params}` : ""}`;
  };
  const result = await listConnectedPlayers({ after, search, skill, sport, position: position?.key, district }).catch(() => null);
  if (!result) return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <SportsHero eyebrow="PlayFinder AI" title={t("discovery.page_title")} description={t("discovery.subtitle")} />
      <CompatibilityProvider>
        <PlayerRecommendations locale={locale} manual={<ErrorBanner message={t("discovery.error")} />} />
        <CompatibilityEstimator locale={locale} viewer={viewer} />
      </CompatibilityProvider>
    </main>
  );
  const { players, nextCursor } = result;
  const [avatars, ratings] = await Promise.all([
    getAvatarUrls(players.map((player) => player.username)),
    getPlayerRatingSummaries(players.map((player) => player.username)),
  ]);
  const pageUrl = (cursor?: string) => {
    const params = new URLSearchParams(Object.entries({ search, skillLevel: skill, sport, district, position: position?.value ?? "", booking })
      .filter(([, value]) => value));
    if (cursor) params.set("after", cursor);
    return `/${locale}/players${params.size ? `?${params}` : ""}`;
  };
  const searchKey = JSON.stringify([search, skill, sport, position?.value ?? "", district, booking]);
  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <SportsHero eyebrow="PlayFinder AI" title={t("discovery.page_title")} description={t("discovery.subtitle")} />
      <CompatibilityProvider>
      <PlayerRecommendations locale={locale} booking={booking} manual={<ManualPlayerSearch action={`/${locale}/players`} stateKey={searchKey} submitLabel={common("button.submit")} loadingLabel={t("discovery.searching")} fields={<>
        {booking && <input type="hidden" name="booking" value={booking} />}
        <Input name="search" type="search" maxLength={100} label={t("discovery.search_label")} defaultValue={search} />
        <Select name="skillLevel" label={t("discovery.skill_label")} defaultValue={skill} options={[
          { value: "", label: t("discovery.all_skills") },
          ...PLAYER_SKILLS.map((value) => ({ value, label: common(`skill_level.${value}`) })),
        ]} />
        <Select name="sport" label={t("discovery.sport_label")} defaultValue={sport} options={[
          { value: "", label: t("discovery.all_sports") },
          ...sportKeys.map((value) => ({ value, label: common(`sport.${value}`) })),
        ]} />
        <Select name="position" label={t("discovery.position_label")} defaultValue={position?.value ?? ""} options={[
          { value: "", label: t("discovery.all_positions") }, ...positions,
        ]} />
        <Select name="district" label={t("discovery.district_label")} defaultValue={district} options={[
          { value: "", label: t("discovery.all_districts") },
          ...districts.map((entry) => ({ value: entry.slug, label: entry[locale] })),
        ]} />
      </>}>
      {players.length === 0 ? (
        <EmptyState title={t(!search && !skill && !sport && !district && !position && !after ? "design.no_eligible" : "discovery.empty")} action={(search || skill || sport || district || after) && (
          <Link href={`/${locale}/players`} className="font-semibold text-brand-primary hover:underline">{t("discovery.clear_filters")}</Link>
        )} />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {players.map((player) => (
            <li key={player.username} className="athlete-card min-w-0 break-words border border-border-subtle bg-bg-surface p-5 transition-shadow hover:shadow-md">
              <div className="mb-5 flex items-center justify-between gap-3"><PlayerInitials name={player.displayName} avatarUrl={avatars.get(player.username)} /><span className="rounded-full bg-bg-surface-muted px-3 py-2 text-sm font-medium text-text-secondary">{formatRatingBadge(ratings.get(player.username)) ?? t("design.rating_unavailable")}</span></div>
              <h2 className="font-semibold">
                <Link href={profileHref(player.username)} className="text-brand-primary hover:underline">{player.displayName}</Link>
              </h2>
              <p className="text-sm text-text-secondary">@{player.username}</p>
              <p className="mt-2 text-sm">{common(`skill_level.${player.skillLevel}`)}</p>
              <PlayerSports player={player} locale={locale} t={t} common={common} />
              <Link href={profileHref(player.username)} className="mt-5 flex min-h-11 items-center justify-between rounded-lg bg-brand-primary-subtle px-4 text-sm font-semibold text-brand-primary transition-colors duration-200 hover:bg-brand-primary-subtle/60">{t("discovery.view_profile")} <span aria-hidden="true">↗︎</span></Link>
            </li>
          ))}
        </ul>
      )}
      <nav className="flex flex-wrap gap-3" aria-label={t("connected.pagination")}>
        {after && <Link href={pageUrl()} className="rounded-full bg-brand-primary-subtle px-5 py-2.5 text-sm font-semibold text-brand-primary hover:bg-brand-accent-subtle">{t("connected.first_page")}</Link>}
        {nextCursor && <Link href={pageUrl(nextCursor)} className="rounded-full bg-brand-accent px-5 py-2.5 text-sm font-semibold text-brand-primary hover:brightness-95">{t("connected.next_page")}</Link>}
      </nav>
      </ManualPlayerSearch>} />
      <CompatibilityEstimator locale={locale} viewer={viewer} />
      </CompatibilityProvider>
    </main>
  );
}

export async function ConnectedPlayerProfile({ locale, username, context }: { locale: AppLocale; username: string; context?: Record<string, string | string[] | undefined> }) {
  const [player, t, common] = await Promise.all([
    getConnectedPlayer(username).catch(() => undefined), getTranslations("players"), getTranslations("common"),
  ]);
  if (player === undefined) return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <Link href={`/${locale}/players`} className="font-semibold text-brand-primary hover:underline">{t("profile.back_to_players")}</Link>
      <ErrorBanner message={t("connected.lookup_unavailable")} />
    </main>
  );
  if (!player) notFound();
  const bookingParam = typeof context?.booking === "string" ? context.booking : "";
  const [session, avatars, activity, comments, sports, bookingContext, contact] = await Promise.all([
    getAccountSession(), getAvatarUrls([player.username]), getPlayerActivity(player.username).catch(() => null),
    listPlayerComments(player.username).catch(() => null), listSupportedSports().catch(() => []),
    isUuid(bookingParam) ? getBookingInvitationContext(bookingParam).catch(() => null) : Promise.resolve(null),
    getCommunityPlayerContact(player.username).catch(() => null),
  ]);
  const isSelf = session.role === "player" && session.username === player.username;
  const viewer = !session.isAuthenticated || session.role !== "player" ? "guest" : isSelf ? "self" : "player";
  const sportParam = typeof context?.sport === "string" ? context.sport : undefined;
  const avatarUrl = avatars.get(player.username);
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <Link href={`/${locale}/players`} className="text-sm font-semibold text-brand-primary hover:underline">
        {t("profile.back_to_players")}
      </Link>
        <SportsHero image={SITE_IMAGES.profileCover} eyebrow={t("design.player_identity")} title={player.displayName} description={`@${player.username}`} media={<PlayerInitials name={player.displayName} avatarUrl={avatarUrl} large />}>
          {isSelf && <Link href={`/${locale}/dashboard/profile`} className="sports-action">{t("design.edit_profile")}</Link>}
          <SendInvitation username={player.username} displayName={player.displayName} locale={locale} viewer={viewer} sports={sports} defaultSport={sportParam} booking={bookingContext} />
        </SportsHero>
        <div className="grid items-start gap-6 lg:grid-cols-[1.2fr_1fr]">
        <section className="space-y-5 break-words rounded-2xl border border-border-subtle bg-bg-surface p-6 sm:p-8">
          <h2 className="text-h2">{t("profile.playing_positions")}</h2>
          <dl className="rounded-xl bg-brand-primary-subtle p-4">
            <dt className="text-sm text-text-secondary">{t("profile.skill_level")}</dt>
            <dd>{common(`skill_level.${player.skillLevel}`)}</dd>
          </dl>
          <PlayerSports player={player} locale={locale} t={t} common={common} />
        </section>
        <section className="rounded-2xl border border-border-subtle bg-bg-surface p-6 sm:p-8">
          <h2 className="text-h2">{t("profile.player_stats")}</h2>
          {activity ? <PlayerActivityStats activity={activity} t={t} /> : <>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl bg-bg-canvas p-5"><p className="text-sm text-text-secondary">{t("profile.overall_rating")}</p><p className="mt-3 text-xl font-bold text-brand-primary">{t("design.rating_unavailable")}</p></div>
            <div className="rounded-xl bg-bg-canvas p-5"><p className="text-sm text-text-secondary">{t("profile.xp_progress")}</p><p className="mt-3 text-xl font-bold text-brand-primary">{t("design.xp_unavailable")}</p></div>
          </div>
          <p className="mt-5 text-sm leading-relaxed text-text-secondary">{t("design.metrics_note")}</p></>}
        </section>
        </div>
        {activity && <PlayerActivityHistory activity={activity} locale={locale} t={t} common={common} />}
        <PlayerContact locale={locale} username={player.username} viewer={viewer} contact={viewer === "player" ? contact : null} t={t} />
        <PlayerComments username={player.username} locale={locale} viewer={viewer} initialComments={comments} />
        <p className="text-sm text-text-secondary">{t("privacy_notice")}</p>
    </main>
  );
}
