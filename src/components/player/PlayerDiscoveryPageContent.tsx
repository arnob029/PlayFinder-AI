"use client";

import { FACILITY_DISCOVERY_SPORTS } from "@/lib/data/contracts/facility";
import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";

import type { AppLocale } from "@/lib/i18n/config";
import type {
  PlayerDiscoveryFilters,
  PlayerSummary,
} from "@/lib/data/contracts";
import { MOCK_PLAYERS } from "@/lib/data/mocks/players.mock";
import {
  ALL_BANGLADESH_DISTRICTS,
  SPORT_POSITIONS_BY_SPORT,
} from "@/lib/data/bangladesh-locations";
import { useOptionalPlatformStore } from "@/lib/data/PlatformStoreContext";
import {
  buildSynergyFeatureVector,
  computeRuleBasedCompatibilityScore,
} from "@/lib/ai/features";
import { Breadcrumbs } from "@/components/navigation/Breadcrumbs";
import { InvitePlayerModal } from "./InvitePlayerModal";

const SKILL_LEVELS = [
  "beginner",
  "intermediate",
  "advanced",
  "professional",
] as const;

function formatLabel(value: string) {
  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function PlayerAvatar({ player }: { player: PlayerSummary }) {
  const initials = player.displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();

  return (
    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-primary-subtle text-base font-bold text-brand-primary">
      {player.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={player.avatarUrl}
          alt={player.displayName}
          className="h-full w-full object-cover"
        />
      ) : (
        initials || "P"
      )}
    </div>
  );
}

export function PlayerDiscoveryPageContent() {
  const locale = useLocale() as AppLocale;
  const isBangla = locale === "bn";
  const t = useTranslations("players");
  const tCommon = useTranslations("common");
  const searchParams = useSearchParams();
  const store = useOptionalPlatformStore();

  const [filters, setFilters] = React.useState<PlayerDiscoveryFilters>(() => ({
    sport: searchParams.get("sport") || undefined,
    skillLevel:
      (searchParams.get("skillLevel") as PlayerDiscoveryFilters["skillLevel"]) ||
      undefined,
    position: searchParams.get("position") || undefined,
    area: searchParams.get("area") || undefined,
    district: searchParams.get("district") || undefined,
  }));
  const [search, setSearch] = React.useState(searchParams.get("search") ?? "");
  const [inviteTarget, setInviteTarget] = React.useState<PlayerSummary | null>(
    null,
  );
  const [aiScores, setAiScores] = React.useState<Record<string, {
    score: number;
    source: "fastapi" | "rule_fallback";
  }>>({});

  // Available sport-specific position options
  const positionOptions = React.useMemo(() => {
    const sportKey = filters.sport?.toLowerCase();
    if (
      sportKey === "football" ||
      sportKey === "cricket" ||
      sportKey === "badminton"
    ) {
      return SPORT_POSITIONS_BY_SPORT[sportKey];
    }
    return sportKey ? [] : Object.values(SPORT_POSITIONS_BY_SPORT).flat();
  }, [filters.sport]);

  const visiblePlayers = React.useMemo(() => {
    const query = search.trim().toLowerCase();

    return MOCK_PLAYERS.filter((player) => {
      if (
        filters.sport &&
        !player.preferredSports.some(
          (s) => s.toLowerCase() === filters.sport?.toLowerCase(),
        )
      ) {
        return false;
      }

      if (filters.skillLevel && player.skillLevel !== filters.skillLevel) {
        return false;
      }

      if (filters.position) {
        const normalizedPos = filters.position.toLowerCase().replaceAll("_", " ");
        const normalizedSport = filters.sport?.toLowerCase();
        const positions = normalizedSport
          ? player.sportPositions?.[normalizedSport] ?? []
          : Object.values(player.sportPositions ?? {}).flat();

        const hasMatch = positions.some(
          (pos) =>
            pos.toLowerCase() === normalizedPos ||
            pos.toLowerCase().replaceAll("-", " ") === normalizedPos,
        );
        if (!hasMatch) return false;
      }

      if (
        filters.area &&
        !player.preferredArea
          ?.toLowerCase()
          .includes(filters.area.toLowerCase())
      ) {
        return false;
      }

      if (
        filters.district &&
        player.preferredDistrict?.toLowerCase() !==
          filters.district.toLowerCase()
      ) {
        return false;
      }

      if (!query) return true;

      const positions = Object.values(player.sportPositions ?? {}).flat();
      return [
        player.displayName,
        player.username,
        player.preferredArea ?? "",
        player.preferredDistrict ?? "",
        ...positions,
        ...player.preferredSports,
      ].some((v) => v.toLowerCase().includes(query));
    });
  }, [filters, search]);

  // Fetch Player Synergy AI compatibility score via server API boundary (with rule fallback)
  React.useEffect(() => {
    const viewer = store?.playerProfile;
    if (!viewer) return;
    let cancelled = false;

    const fetchScores = async () => {
      const entries = await Promise.all(
        MOCK_PLAYERS.map(async (candidate) => {
          const sport = (["football", "cricket", "badminton"] as const).find((key) =>
            (!filters.sport || filters.sport === key) &&
            viewer.preferredSports.includes(key) &&
            candidate.preferredSports.includes(key)
          );
          if (!sport) return null;
          const features = buildSynergyFeatureVector({
            viewer,
            candidate,
            sport,
          });
          try {
            const res = await fetch("/api/ai/synergy", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ features }),
            });
            if (res.ok) {
              const data = (await res.json()) as {
                compatibilityScore?: number;
                source?: string;
              };
              if (typeof data.compatibilityScore === "number" &&
                  Number.isInteger(data.compatibilityScore) &&
                  data.compatibilityScore >= 0 && data.compatibilityScore <= 100 &&
                  (data.source === "fastapi" || data.source === "rule_fallback")) {
                return [candidate.username, { score: data.compatibilityScore, source: data.source }] as const;
              }
            }
          } catch {
            // Fall through to deterministic fallback
          }
          return [
            candidate.username,
            { score: computeRuleBasedCompatibilityScore(features), source: "rule_fallback" },
          ] as const;
        }),
      );
      if (!cancelled) {
        setAiScores(Object.fromEntries(entries.filter((entry) => entry !== null)));
      }
    };

    void fetchScores();
    return () => {
      cancelled = true;
    };
  }, [store?.playerProfile, filters.sport]);

  function updateFilter(
    key: keyof PlayerDiscoveryFilters,
    value: string,
  ) {
    setFilters((prev) => {
      const next = { ...prev };
      if (value) {
        Object.assign(next, { [key]: value });
      } else {
        delete next[key];
      }
      if (key === "sport") {
        delete next.position;
      }
      return next;
    });
  }

  function clearFilters() {
    setFilters({});
    setSearch("");
  }

  const hasActiveFilters =
    Boolean(search.trim()) || Object.keys(filters).length > 0;

  const returnUrl = React.useMemo(() => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    if (search.trim()) params.set("search", search.trim());
    const qs = params.toString();
    return `/${locale}/players${qs ? `?${qs}` : ""}`;
  }, [filters, locale, search]);

  return (
    <main className="min-h-screen bg-bg-canvas text-text-primary">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Breadcrumbs items={[{ label: t("discovery.page_title") }]} />

        <header className="mt-4">
          <h1 className="text-h1 text-text-primary">
            {t("discovery.page_title")}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-text-secondary">
            {t("discovery.subtitle")}
          </p>
        </header>

        <div className="mt-5 rounded-sm border border-brand-accent bg-brand-accent-subtle px-4 py-3 text-xs font-medium text-brand-primary sm:text-sm">
          {t("discovery.demo_banner")}
        </div>

        {/* Search */}
        <div className="mt-6">
          <label
            htmlFor="player-search"
            className="mb-2 block text-sm font-medium text-text-primary"
          >
            {t("discovery.search_label")}
          </label>
          <input
            id="player-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("discovery.search_placeholder")}
            className="min-h-[44px] w-full rounded-sm border border-border-strong bg-bg-surface px-4 text-sm outline-none focus:border-brand-primary"
          />
        </div>

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
          {/* Filters Sidebar */}
          <aside className="rounded-md border border-border-subtle bg-bg-surface p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-text-primary">
                {t("discovery.filters_title")}
              </h2>
              <button
                type="button"
                onClick={clearFilters}
                disabled={!hasActiveFilters}
                className="text-xs font-semibold text-brand-primary hover:underline disabled:cursor-not-allowed disabled:opacity-40"
              >
                {t("discovery.reset")}
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="player-sport"
                  className="mb-1.5 block text-sm font-medium"
                >
                  {t("discovery.sport_label")}
                </label>
                <select
                  id="player-sport"
                  value={filters.sport ?? ""}
                  onChange={(e) => updateFilter("sport", e.target.value)}
                  className="min-h-[44px] w-full rounded-sm border border-border-strong bg-bg-surface px-3 text-sm outline-none focus:border-brand-primary"
                >
                  <option value="">{t("discovery.all_sports")}</option>
                  {FACILITY_DISCOVERY_SPORTS.map((sport) => (
                    <option key={sport} value={sport}>{tCommon(`sport.${sport}`)}</option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="player-position"
                  className="mb-1.5 block text-sm font-medium"
                >
                  {t("discovery.position_label")}
                </label>
                <select
                  id="player-position"
                  value={filters.position ?? ""}
                  onChange={(e) => updateFilter("position", e.target.value)}
                  className="min-h-[44px] w-full rounded-sm border border-border-strong bg-bg-surface px-3 text-sm outline-none focus:border-brand-primary"
                >
                  <option value="">{t("discovery.all_positions")}</option>
                  {positionOptions.map((pos) => (
                    <option key={pos.key} value={pos.en}>
                      {isBangla ? pos.bn : pos.en}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="player-skill"
                  className="mb-1.5 block text-sm font-medium"
                >
                  {t("discovery.skill_label")}
                </label>
                <select
                  id="player-skill"
                  value={filters.skillLevel ?? ""}
                  onChange={(e) => updateFilter("skillLevel", e.target.value)}
                  className="min-h-[44px] w-full rounded-sm border border-border-strong bg-bg-surface px-3 text-sm outline-none focus:border-brand-primary"
                >
                  <option value="">{t("discovery.all_skills")}</option>
                  {SKILL_LEVELS.map((level) => (
                    <option key={level} value={level}>
                      {tCommon(`skill_level.${level}`)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="player-district"
                  className="mb-1.5 block text-sm font-medium"
                >
                  {t("discovery.district_label")}
                </label>
                <select
                  id="player-district"
                  value={filters.district ?? ""}
                  onChange={(e) => updateFilter("district", e.target.value)}
                  className="min-h-[44px] w-full rounded-sm border border-border-strong bg-bg-surface px-3 text-sm outline-none focus:border-brand-primary"
                >
                  <option value="">{t("discovery.all_districts")}</option>
                  {ALL_BANGLADESH_DISTRICTS.slice()
                    .sort((a, b) => a.en.localeCompare(b.en))
                    .map((d) => (
                      <option key={d.slug} value={d.en}>
                        {isBangla ? d.bn : d.en}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="player-area"
                  className="mb-1.5 block text-sm font-medium"
                >
                  {t("discovery.area_label")}
                </label>
                <input
                  id="player-area"
                  type="text"
                  value={filters.area ?? ""}
                  onChange={(e) => updateFilter("area", e.target.value)}
                  placeholder={t("discovery.area_placeholder")}
                  className="min-h-[44px] w-full rounded-sm border border-border-strong px-3 text-sm outline-none focus:border-brand-primary"
                />
              </div>
            </div>
          </aside>

          {/* Results */}
          <section aria-labelledby="player-results-heading">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2
                id="player-results-heading"
                className="text-base font-bold text-text-primary"
              >
                {t("discovery.results_heading")}
              </h2>

              <p className="text-sm text-text-secondary" role="status">
                {(search.trim() || Object.values(filters).some(Boolean)) &&
                  t("discovery.found_count", { count: visiblePlayers.length })}
              </p>
            </div>

            {visiblePlayers.length === 0 ? (
              <div className="rounded-md border border-border-subtle bg-bg-surface px-6 py-12 text-center">
                <p className="text-sm text-text-secondary">
                  {t("discovery.empty")}
                </p>
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-4 text-sm font-semibold text-brand-primary hover:underline"
                >
                  {t("discovery.clear_filters")}
                </button>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {visiblePlayers.map((player) => {
                  const score = aiScores[player.username];
                  const sportPositions = player.sportPositions ?? {};
                  return (
                    <article
                      key={player.username}
                      className="flex h-full flex-col justify-between rounded-md border border-border-subtle bg-bg-surface p-5 shadow-xs"
                    >
                      <div>
                        <div className="flex items-start gap-3">
                          <PlayerAvatar player={player} />
                          <div className="min-w-0 flex-1">
                            <h3 className="break-words text-base font-bold text-text-primary">
                              {player.displayName}
                            </h3>
                            <p className="truncate text-xs text-text-secondary">
                              @{player.username}
                            </p>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              <span className="rounded-xs bg-brand-primary-subtle px-2 py-0.5 text-xs font-semibold text-brand-primary">
                                {t("discovery.demo_badge")}
                              </span>
                              {score && (
                                <span
                                  title={t(score.source === "fastapi" ? "discovery.compatibility_note" : "discovery.rule_note")}
                                  className="rounded-xs bg-brand-accent-subtle px-2 py-0.5 text-xs font-semibold text-brand-primary tabular-nums"
                                >
                                  {t(score.source === "fastapi" ? "discovery.compatibility_score" : "discovery.rule_score")}: {score.score}
                                  /100
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="mt-4 space-y-3 text-sm">
                          <div>
                            <p className="text-xs font-medium text-text-secondary">
                              {t("discovery.playing_positions")}
                            </p>
                            <div className="mt-1.5 space-y-1.5">
                              {player.preferredSports.map((sp) => {
                                const positions = sportPositions[sp] ?? [];
                                return (
                                  <div
                                    key={sp}
                                    className="flex flex-wrap items-center gap-1.5"
                                  >
                                    <span className="text-xs font-semibold text-text-primary">
                                      {tCommon(`sport.${sp}`)}:
                                    </span>
                                    {positions.length > 0 ? (
                                      positions.map((pos) => (
                                        <span
                                          key={`${sp}-${pos}`}
                                          className="rounded-xs bg-bg-surface-muted px-2 py-0.5 text-xs text-brand-primary"
                                        >
                                          {pos}
                                        </span>
                                      ))
                                    ) : (
                                      <span className="text-xs text-text-secondary">
                                        —
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div>
                              <p className="text-text-secondary">
                                {t("discovery.skill_label")}
                              </p>
                              <p className="font-semibold text-text-primary">
                                {tCommon(`skill_level.${player.skillLevel}`)}
                              </p>
                            </div>
                            {player.playingStyle && (
                              <div>
                                <p className="text-text-secondary">
                                  {t("discovery.playing_style")}
                                </p>
                                <p className="font-semibold text-text-primary">
                                  {t(`styles.${player.playingStyle}`)}
                                </p>
                              </div>
                            )}
                          </div>

                          <div className="text-xs">
                            <p className="text-text-secondary">
                              {t("discovery.preferred_location")}
                            </p>
                            <p className="font-medium text-text-primary">
                              {[player.preferredArea, player.preferredDistrict]
                                .filter(Boolean)
                                .join(", ") || "—"}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 border-t border-border-subtle pt-4">
                        <div className="mb-3 flex items-center justify-between text-xs">
                          <span className="font-semibold text-text-primary tabular-nums">
                            {player.ratingAvg !== null
                              ? `★ ${player.ratingAvg.toFixed(1)}`
                              : t("discovery.no_rating")}
                          </span>
                          <span className="text-text-secondary">
                            {t("discovery.reviews_count", {
                              count: player.reviewCount,
                            })}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <Link
                            href={`/${locale}/players/${encodeURIComponent(player.username)}?returnTo=${encodeURIComponent(returnUrl)}`}
                            className="inline-flex min-h-[40px] items-center justify-center rounded-sm border border-brand-primary px-3 text-xs font-semibold text-brand-primary no-underline hover:bg-brand-primary-subtle"
                          >
                            {t("discovery.view_profile")}
                          </Link>
                          <button
                            type="button"
                            onClick={() => setInviteTarget(player)}
                            className="inline-flex min-h-[40px] items-center justify-center rounded-sm bg-brand-primary px-3 text-xs font-semibold text-white hover:bg-brand-primary-hover"
                          >
                            {t("discovery.invite_to_match")}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            <p className="mt-6 text-xs text-text-secondary">
              {t("discovery.compatibility_note")} {formatLabel("")}
            </p>
          </section>
        </div>
      </div>

      {inviteTarget && (
        <InvitePlayerModal
          open={Boolean(inviteTarget)}
          onClose={() => setInviteTarget(null)}
          playerUsername={inviteTarget.username}
          playerDisplayName={inviteTarget.displayName}
        />
      )}
    </main>
  );
}
