import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorBanner } from "@/components/ui/FeedbackStates";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { getAccountSession } from "@/lib/auth/account-session";
import { getConnectedMatch, listConnectedMatches, listCommunityMatchSports } from "@/lib/data/services/connected-matches";
import { PLAYER_SKILLS } from "@/lib/data/services/connected-players";
import { formatDateTime, formatNumber } from "@/lib/i18n/formatters";
import type { AppLocale } from "@/lib/i18n/config";
import { ConnectedMatchForm, EditCommunityMatchForm, ParticipationForm, SendInvitationForm } from "./ConnectedMatchWrites";
import { listMyCommunityInvitations } from "@/lib/data/services/community-invitations";

function sportLabel(slug: string, common: Awaited<ReturnType<typeof getTranslations>>) {
  const key = `sport.${slug}`;
  return common.has(key) ? common(key) : slug;
}

export async function ConnectedMatchDirectory({ locale, searchParams }: {
  locale: AppLocale;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, t, common] = await Promise.all([searchParams, getTranslations("matches"), getTranslations("common")]);
  const sport = typeof query.sport === "string" ? query.sport.slice(0, 80) : "";
  const skillLevel = PLAYER_SKILLS.find((value) => value === query.skillLevel);
  const area = typeof query.area === "string" ? query.area.trim().slice(0, 80) : "";
  const requestedPage = typeof query.page === "string" ? Number(query.page) : 1;
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, 1000) : 1;
  const results = await listConnectedMatches({ sport, skillLevel, area }, page).catch(() => null);
  if (!results) return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <h1 className="text-h1">{t("discovery.page_title")}</h1>
      <ErrorBanner message={t("connected.unavailable")} />
    </main>
  );
  const { matches, sports, hasMore } = results;
  const listUrl = `/${locale}/matches`;
  function pageUrl(target: number) {
    const params = new URLSearchParams({ page: String(target) });
    if (sport) params.set("sport", sport);
    if (skillLevel) params.set("skillLevel", skillLevel);
    if (area) params.set("area", area);
    return `${listUrl}?${params}`;
  }
  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-h1">{t("discovery.page_title")}</h1>
        <Link href={`${listUrl}/create`} className="font-semibold text-brand-primary hover:underline">{t("create.page_title")}</Link>
      </header>
      <form method="get" action={listUrl} className="grid items-end gap-4 rounded-md border border-border-subtle bg-bg-surface p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]">
        <Select label={t("create.sport_label")} name="sport" defaultValue={sport} options={[
          { value: "", label: t("discovery.all_sports") },
          ...sports.map(({ slug }) => ({ value: slug, label: sportLabel(slug, common) })),
        ]} />
        <Select label={t("create.skill_label")} name="skillLevel" defaultValue={skillLevel ?? ""} options={[
          { value: "", label: common("skill_level.any") },
          ...PLAYER_SKILLS.map((value) => ({ value, label: common(`skill_level.${value}`) })),
        ]} />
        <Input name="area" type="search" maxLength={80} label={t("create.area_label")} defaultValue={area} />
        <Button type="submit">{common("button.submit")}</Button>
      </form>
      {matches.length === 0 ? <EmptyState title={t("discovery.empty")} /> : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {matches.map((match) => (
            <li key={match.matchId} className="min-w-0 break-words rounded-md border border-border-subtle bg-bg-surface p-4">
              <h2 className="font-semibold">
                <Link href={`${listUrl}/${match.matchId}`} className="text-brand-primary hover:underline">
                  {match.sport ? sportLabel(match.sport.slug, common) : t("discovery.view_match")}
                </Link>
              </h2>
              <time dateTime={match.startsAt} className="text-sm">{formatDateTime(match.startsAt, locale)}</time>
              <p className="text-sm text-text-secondary">{match.generalLocation}</p>
              <p className="mt-2 text-sm">{common(`status.match_${match.status.toLowerCase()}`)} · {common(`skill_level.${match.skillLevel}`)}</p>
            </li>
          ))}
        </ul>
      )}
      <div className="flex justify-between gap-4">
        {page > 1 && <Link href={pageUrl(page - 1)} className="font-semibold text-brand-primary hover:underline">{t("connected.previous_page")}</Link>}
        {hasMore && page < 1000 && <Link href={pageUrl(page + 1)} className="ml-auto font-semibold text-brand-primary hover:underline">{t("connected.next_page")}</Link>}
      </div>
    </main>
  );
}

export async function ConnectedMatchDetails({ locale, matchId }: { locale: AppLocale; matchId: string }) {
  const [result, t, common] = await Promise.all([
    getConnectedMatch(matchId).then((match) => ({ match })).catch(() => null),
    getTranslations("matches"), getTranslations("common"),
  ]);
  if (!result) return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <Link href={`/${locale}/matches`} className="font-semibold text-brand-primary hover:underline">{t("detail.back_to_matches")}</Link>
      <ErrorBanner message={t("connected.unavailable")} />
    </main>
  );
  const { match } = result;
  if (!match) notFound();
  const invitationsAvailable = match.accessTier === 3 && match.canConfirm && (await listMyCommunityInvitations()) !== null;
  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <Link href={`/${locale}/matches`} className="font-semibold text-brand-primary hover:underline">{t("detail.back_to_matches")}</Link>
      <section className="space-y-3 break-words rounded-md border border-border-subtle bg-bg-surface p-5">
        <h1 className="text-h1">{match.sport ? sportLabel(match.sport.slug, common) : t("discovery.view_match")}</h1>
        <p>{common(`status.match_${match.status.toLowerCase().replaceAll(" ", "_")}`)}</p>
        <p>{match.generalLocation}</p>
        <p>
          <time dateTime={match.startsAt}>{formatDateTime(match.startsAt, locale)}</time>
          {" – "}
          <time dateTime={match.endsAt}>{formatDateTime(match.endsAt, locale)}</time>
        </p>
        <dl className="grid grid-cols-2 gap-2">
          <dt>{t("create.skill_label")}</dt><dd>{common(`skill_level.${match.skillLevel}`)}</dd>
          <dt>{t("create.players_label")}</dt><dd>{formatNumber(match.requiredPlayers, locale)}</dd>
          {match.accessTier !== 1 && match.participantStatus && <>
            <dt>{t("connected.participation")}</dt>
            <dd>{t(`participant_status.${match.participantStatus.toLowerCase()}`)}</dd>
          </>}
        </dl>
      </section>
      {match.accessTier === 3 ? (
        <section className="space-y-3 break-words rounded-md border border-border-subtle bg-bg-surface p-5">
          <h2 className="text-h3">{t("connected.venue")}</h2>
          <p className="whitespace-pre-wrap">{match.exactVenueDetails ?? t("connected.venue_not_provided")}</p>
          {match.meetingInstructions && <p className="whitespace-pre-wrap">{match.meetingInstructions}</p>}
        </section>
      ) : (
        <p className="text-sm text-text-secondary">
          {t(match.accessTier === 2 && match.venueUnavailable ? "connected.venue_unavailable" : "connected.venue_restricted")}
        </p>
      )}
      {match.accessTier === 2 && match.canRequest && <ParticipationForm locale={locale} matchId={matchId} action="request_join" />}
      {match.accessTier !== 1 && match.canLeave && <ParticipationForm locale={locale} matchId={matchId} action="leave" />}
      {invitationsAvailable && <SendInvitationForm locale={locale} matchId={matchId} />}
      {match.accessTier === 3 && match.edit && <EditCommunityMatchForm locale={locale} matchId={matchId} edit={match.edit} />}
      {match.accessTier === 3 && match.editUnavailable && <ErrorBanner message={t("edit.unavailable")} />}
      {match.accessTier === 3 && match.requestListUnavailable && <ErrorBanner message={t("connected.requests_unavailable")} />}
      {match.accessTier === 3 && match.joinRequests && match.canConfirm && (
          <section className="space-y-3 rounded-md border border-border-subtle bg-bg-surface p-5">
            <h2 className="text-h3">{t("connected.join_requests")}</h2>
            {match.joinRequests.length ? (
              <ul className="space-y-3">
                {match.joinRequests.map(({ username, display_name }) => (
                  <li key={username} className="flex flex-wrap items-start justify-between gap-2">
                    <p>{display_name} · @{username}</p>
                    <ParticipationForm locale={locale} matchId={matchId} action="confirm" username={username} />
                  </li>
                ))}
              </ul>
            ) : <p>{t("connected.no_join_requests")}</p>}
          </section>
        )}
    </main>
  );
}

export async function ConnectedMatchCreation({ locale }: { locale: AppLocale }) {
  const [session, t, common] = await Promise.all([getAccountSession(), getTranslations("matches"), getTranslations("common")]);
  const signedInPlayer = session.isAuthenticated && session.role === "player" && !session.isMockSession;
  const sports = signedInPlayer ? await listCommunityMatchSports().catch(() => null) : null;
  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <Link href={`/${locale}/matches`} className="font-semibold text-brand-primary hover:underline">{t("detail.back_to_matches")}</Link>
      <h1 className="text-h1">{t("create.page_title")}</h1>
      {signedInPlayer ? (
        sports?.length ? (
          <ConnectedMatchForm locale={locale} sports={sports.map((sport) => ({
            value: sport.slug, label: sportLabel(sport.slug, common),
          }))} />
        ) : <ErrorBanner message={t("connected.creation_unavailable")} />
      ) : (
        <EmptyState title={t(session.failure === "unavailable" ? "connected.creation_unavailable" : "create.login_required")}
          action={!session.isAuthenticated && session.failure !== "unavailable" && (
            <Link href={`/${locale}/login?next=%2Fmatches%2Fcreate`} className="font-semibold text-brand-primary hover:underline">
              {common("nav.login")}
            </Link>
          )} />
      )}
    </main>
  );
}
