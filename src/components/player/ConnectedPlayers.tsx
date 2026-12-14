import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorBanner } from "@/components/ui/FeedbackStates";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { getConnectedPlayer, listConnectedPlayers, PLAYER_SKILLS, type ConnectedPlayer } from "@/lib/data/services/connected-players";
import { BANGLADESH_DIVISIONS, findDistrictBySlugOrName, SPORT_POSITIONS_BY_SPORT } from "@/lib/data/bangladesh-locations";
import type { AppLocale } from "@/lib/i18n/config";
import { CompatibilityEstimator } from "./CompatibilityEstimator";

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
  const result = await listConnectedPlayers({ after, search, skill, sport, position: position?.key, district }).catch(() => null);
  if (!result) return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <h1 className="text-h1">{t("discovery.page_title")}</h1>
      <ErrorBanner message={t("discovery.error")} />
    </main>
  );
  const { players, nextCursor } = result;
  const pageUrl = (cursor?: string) => {
    const params = new URLSearchParams(Object.entries({ search, skillLevel: skill, sport, district, position: position?.value ?? "" })
      .filter(([, value]) => value));
    if (cursor) params.set("after", cursor);
    return `/${locale}/players${params.size ? `?${params}` : ""}`;
  };
  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <h1 className="text-h1">{t("discovery.page_title")}</h1>
      <form method="get" action={`/${locale}/players`} className="grid items-end gap-4 rounded-md border border-border-subtle bg-bg-surface p-4 sm:grid-cols-2 lg:grid-cols-3">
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
        <Button type="submit">{common("button.submit")}</Button>
      </form>
      {players.length === 0 ? (
        <EmptyState title={t("discovery.empty")} action={(search || skill || sport || district || after) && (
          <Link href={`/${locale}/players`} className="font-semibold text-brand-primary hover:underline">{t("discovery.clear_filters")}</Link>
        )} />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {players.map((player) => (
            <li key={player.username} className="min-w-0 break-words rounded-md border border-border-subtle bg-bg-surface p-4">
              <h2 className="font-semibold">
                <Link href={`/${locale}/players/${encodeURIComponent(player.username)}`} className="text-brand-primary hover:underline">{player.displayName}</Link>
              </h2>
              <p className="text-sm text-text-secondary">@{player.username}</p>
              <p className="mt-2 text-sm">{common(`skill_level.${player.skillLevel}`)}</p>
              <PlayerSports player={player} locale={locale} t={t} common={common} />
            </li>
          ))}
        </ul>
      )}
      <nav className="flex flex-wrap gap-4" aria-label={t("connected.pagination")}>
        {after && <Link href={pageUrl()} className="font-semibold text-brand-primary hover:underline">{t("connected.first_page")}</Link>}
        {nextCursor && <Link href={pageUrl(nextCursor)} className="font-semibold text-brand-primary hover:underline">{t("connected.next_page")}</Link>}
      </nav>
      <CompatibilityEstimator locale={locale} />
    </main>
  );
}

export async function ConnectedPlayerProfile({ locale, username }: { locale: AppLocale; username: string }) {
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
  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <Link href={`/${locale}/players`} className="text-sm font-semibold text-brand-primary hover:underline">
        {t("profile.back_to_players")}
      </Link>
        <section className="space-y-3 break-words rounded-md border border-border-subtle bg-bg-surface p-5">
          <h1 className="text-h1">{player.displayName}</h1>
          <p className="text-sm text-text-secondary">@{player.username}</p>
          <dl>
            <dt className="text-sm text-text-secondary">{t("profile.skill_level")}</dt>
            <dd>{common(`skill_level.${player.skillLevel}`)}</dd>
          </dl>
          <PlayerSports player={player} locale={locale} t={t} common={common} />
        </section>
    </main>
  );
}
