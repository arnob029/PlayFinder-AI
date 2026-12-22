"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { PlayerInitials } from "@/components/ui/SportsHero";
import { SPORT_POSITIONS_BY_SPORT } from "@/lib/data/bangladesh-locations";
import type { PlayerSynergyFeatureVector } from "@/lib/data/contracts";
import type { CompatibilityPlayerBrief } from "@/lib/ai/compatibility";
import { COMPAT_PURPOSES, purposeView, type CompatSport, type CompatibilityFactor } from "@/lib/ai/compatibility-factors";
import { formatNumber } from "@/lib/i18n/formatters";
import { formatRatingBadge } from "@/lib/data/services/player-activity-format";
import type { AppLocale } from "@/lib/i18n/config";
import { COMPATIBILITY_SECTION_ID, useCompatibility } from "./CompatibilityProvider";
import { RecommendedPlayerCard } from "./RecommendedPlayerCard";

interface PairResult { sport: CompatSport; score: number; modelVersion: string; features: PlayerSynergyFeatureVector; viewer: CompatibilityPlayerBrief; candidate: CompatibilityPlayerBrief }
type ErrorCode = "invalid" | "profile_incomplete" | "denied" | "database" | "setup_required" | "model" | "not_eligible" | "network";
const ERROR_CODES: readonly string[] = ["invalid", "profile_incomplete", "denied", "database", "setup_required", "model", "not_eligible"];

function asErrorCode(value: unknown, status: number): ErrorCode {
  if (typeof value === "string" && ERROR_CODES.includes(value)) return value as ErrorCode;
  return status === 401 || status === 403 ? "denied" : "database";
}

export function CompatibilityEstimator({ locale, viewer }: { locale: AppLocale; viewer: CompatibilityPlayerBrief | null }) {
  const t = useTranslations("players.estimator");
  const common = useTranslations("common");
  const ctx = useCompatibility();
  const viewerSports = (["football", "cricket", "badminton"] as const).filter((value) => viewer?.sports.includes(value));
  const [sport, setSport] = useState<CompatSport | "">(ctx?.selection?.sport ?? ctx?.snapshot?.sport ?? viewerSports[0] ?? "");
  const [recsPending, setRecsPending] = useState(false);
  const [recsError, setRecsError] = useState<ErrorCode>();
  const [outcome, setOutcome] = useState<{ key: string; pair?: PairResult; error?: ErrorCode }>();
  const [purposeChoice, setPurposeChoice] = useState<{ key: string; value: string }>();
  const [attempt, setAttempt] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const selection = ctx?.selection ?? null;
  const setSnapshot = ctx?.setSnapshot;

  const positionLabel = (activeSport: string, key: string | null) =>
    key ? SPORT_POSITIONS_BY_SPORT[activeSport as CompatSport]?.find((entry) => entry.key === key)?.[locale] ?? key : null;

  const selectionKey = selection ? `${selection.username}:${selection.sport}` : "";
  const requestKey = `${selectionKey}:${attempt}`;
  const current = selection && outcome?.key === requestKey ? outcome : undefined;
  const pair = current?.pair;
  const error = current?.error ?? recsError;
  const pairPending = Boolean(selection) && !current;
  const purpose = selection ? (purposeChoice?.key === selectionKey ? purposeChoice.value : COMPAT_PURPOSES[selection.sport][0]) : "";

  // A recommended player was chosen (from either list): read the exact pair on the server, then show it.
  useEffect(() => {
    if (!selection) return;
    let live = true;
    const key = `${selection.username}:${selection.sport}:${attempt}`;
    const finish = (value: { pair?: PairResult; error?: ErrorCode }) => { if (live) setOutcome({ key, ...value }); };
    (async () => {
      try {
        const response = await fetch("/api/ai/compatibility", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: selection.username, sport: selection.sport }), signal: AbortSignal.timeout(60000),
        });
        const data = await response.json().catch(() => null);
        if (!response.ok) return finish({ error: asErrorCode(data?.error, response.status) });
        if (!Number.isInteger(data?.score) || data.score < 0 || data.score > 100 || typeof data.modelVersion !== "string" || !data.features || !data.viewer || !data.candidate) {
          return finish({ error: "model" });
        }
        finish({ pair: data as PairResult });
      } catch {
        finish({ error: "network" });
      }
    })();
    headingRef.current?.focus();
    return () => { live = false; };
  }, [selection, attempt]);

  async function loadRecommendations() {
    if (!sport || recsPending) return;
    setRecsPending(true); setRecsError(undefined);
    try {
      const response = await fetch("/api/ai/recommendations", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sport, position: "", skill: "", district: "", style: "" }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) { setRecsError(asErrorCode(data?.error, response.status)); return; }
      if (!Array.isArray(data?.players) || data.players.length > 10 || !Number.isInteger(data.candidateCount)) { setRecsError("model"); return; }
      setSnapshot?.({ players: data.players, candidateCount: data.candidateCount, sport });
    } catch {
      setRecsError("network");
    } finally {
      setRecsPending(false);
    }
  }

  const sportLabel = (value: string) => common(`sport.${value}`);
  const styleLabel = (value: string) => t(value as "attacking");
  const view = pair && purpose ? purposeView(pair.features, purpose) : null;

  function factorText(factor: CompatibilityFactor, activeSport: CompatSport): string {
    const v = factor.values;
    switch (factor.key) {
      case "skill": return t(`skill_${factor.status}` as "skill_positive", { gap: formatNumber(Number(v.gap), locale) });
      case "experience": return t(`experience_${factor.status}` as "experience_positive", { years: Number(v.years) });
      case "availability": return t(`availability_${factor.status}` as "availability_positive", { percent: formatNumber(Number(v.percent), locale) });
      case "distance": return t(v.sameDistrict ? "distance_positive" : "distance_neutral");
      case "style": {
        const [first, second] = String(v.pair).split("__");
        return v.same ? t("style_same", { style: styleLabel(first) }) : t("style_different", { first: styleLabel(first), second: styleLabel(second) });
      }
      case "position": {
        const [first, second] = String(v.pair).split("__").map((key) => positionLabel(activeSport, key) ?? key);
        if (activeSport === "badminton") return v.pair === "doubles__doubles" ? t("format_doubles") : t("format_other", { first, second });
        return v.same ? t("position_same", { role: first }) : t("position_different", { first, second });
      }
      case "history": {
        if (factor.status === "unavailable") return t("history_unavailable");
        const matches = t("history_positive", { matches: Number(v.matches) });
        return v.teamwork == null ? matches : `${matches} ${t("history_teamwork", { rating: formatNumber(Number(v.teamwork), locale, { maximumFractionDigits: 1 }) })}`;
      }
    }
  }

  const briefCard = (brief: CompatibilityPlayerBrief, role: "you" | "partner", activeSport: string) => {
    const rating = formatRatingBadge(brief.ratingAverage != null ? { average: brief.ratingAverage, count: brief.ratingCount } : null);
    const position = positionLabel(activeSport, brief.position ?? brief.positions?.[activeSport]?.[0] ?? null);
    return (
      <div className="flex min-w-0 items-center gap-4 rounded-2xl border border-border-subtle bg-bg-surface p-4" data-testid={`compat-${role}`}>
        <PlayerInitials name={brief.displayName} avatarUrl={brief.avatarUrl} />
        <div className="min-w-0 space-y-1 text-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">{t(role)}</p>
          <p className="break-words font-semibold text-brand-primary">{brief.displayName}</p>
          <p className="text-text-secondary">@{brief.username}</p>
          <p>{[sportLabel(activeSport), common(`skill_level.${brief.skillLevel}`), position].filter(Boolean).join(" · ")}</p>
          <p className="text-text-secondary">
            {[brief.level != null ? t("level", { level: formatNumber(brief.level, locale) }) : null,
              brief.xpPoints != null ? t("xp", { xp: formatNumber(brief.xpPoints, locale) }) : null,
              rating ?? t("rating_none"),
              brief.matchesCompleted ? t("matches_done", { count: formatNumber(brief.matchesCompleted, locale) }) : null].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>
    );
  };

  const labels = { best: "", profile: t("view_profile"), compare: t("compare"), compared: t("compared"), explanation: t("explanation"), ratingUnavailable: t("rating_none") };
  const snapshotPlayers = ctx?.snapshot && ctx.snapshot.sport === sport ? ctx.snapshot.players : null;
  const profileHref = (username: string, forSport: string) => `/${locale}/players/${encodeURIComponent(username)}?sport=${forSport}`;

  return (
    <section id={COMPATIBILITY_SECTION_ID} aria-labelledby="compat-heading" className="space-y-5 rounded-2xl border border-border-subtle bg-bg-surface p-5 shadow-sm sm:p-6">
      <div>
        <h2 id="compat-heading" ref={headingRef} tabIndex={-1} className="text-h2 outline-none">{t("heading")}</h2>
        <p className="mt-2 text-sm text-text-secondary">{t("scope")}</p>
      </div>

      {!viewer ? <p role="status">{t("viewer_missing")}</p> : viewerSports.length === 0 ? <p role="status">{t("profile_sport_missing")}</p> : (
        <>
          {/* Step 1: the signed-in Player, read from their own profile */}
          {!pair && briefCard(viewer, "you", selection?.sport ?? (sport || viewerSports[0]))}

          {/* Step 2: choose one of the AI-recommended players (same data as the AI Recommendation list) */}
          {!selection && (
            <div className="space-y-4">
              <p className="font-medium">{t("pick")}</p>
              <div className="flex flex-wrap items-end gap-3">
                <label className="text-sm font-medium">
                  <span className="block">{t("choose_sport")}</span>
                  <select value={sport} onChange={(event) => setSport(event.target.value as CompatSport)}
                    className="mt-2 min-h-11 rounded-lg border border-border-strong bg-bg-surface px-3">
                    {viewerSports.map((value) => <option key={value} value={value}>{sportLabel(value)}</option>)}
                  </select>
                </label>
                <Button type="button" onClick={loadRecommendations} isLoading={recsPending}>{recsPending ? t("loading_recs") : t("get_recommendations")}</Button>
              </div>
              {snapshotPlayers && (snapshotPlayers.length === 0 ? <p role="status">{t("no_recs")}</p> : (
                <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {snapshotPlayers.map((player, index) => (
                    <RecommendedPlayerCard key={player.username} player={player} rank={index + 1} skill={common(`skill_level.${player.skillLevel}`)}
                      labels={labels} profileHref={profileHref(player.username, sport as string)}
                      onCompare={() => ctx?.compare({ username: player.username, displayName: player.displayName, avatarUrl: player.avatarUrl, sport: sport as CompatSport })} />
                  ))}
                </ol>
              ))}
            </div>
          )}

          {/* Step 3 and 4: selected player, purpose, result */}
          {selection && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-medium">{t("partner")}: <span className="text-brand-primary">{selection.displayName}</span> <span className="text-text-secondary">@{selection.username}</span></p>
                <Button type="button" variant="secondary" onClick={() => ctx?.clear()}>{t("change")}</Button>
              </div>

              <fieldset className="space-y-3">
                <legend className="font-medium">{t("purpose")}</legend>
                <div className="grid gap-3 sm:grid-cols-3">
                  {COMPAT_PURPOSES[selection.sport].map((value) => (
                    <label key={value} className={`flex min-h-11 cursor-pointer flex-col gap-1 rounded-xl border p-4 text-sm ${purpose === value ? "border-brand-primary bg-brand-primary-subtle ring-2 ring-brand-accent" : "border-border-subtle bg-bg-canvas"}`}>
                      <span className="flex items-center gap-2 font-semibold text-brand-primary">
                        <input type="radio" name="compat-purpose" value={value} checked={purpose === value} onChange={() => setPurposeChoice({ key: selectionKey, value })} />
                        {t(`purpose_${value}` as "purpose_team_combination")}
                      </span>
                      <span className="text-text-secondary">{t(`purpose_${value}_hint` as "purpose_team_combination_hint")}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {pairPending && <p role="status" aria-live="polite">{t("calculating")}</p>}
              {error && (
                <div role="alert" className="space-y-3">
                  <p>{error === "not_eligible" ? t("sport_mismatch") : t(error)}</p>
                  {error !== "not_eligible" && <Button type="button" variant="secondary" onClick={() => setAttempt((value) => value + 1)}>{t("retry")}</Button>}
                </div>
              )}

              {pair && view && (
                <div className="space-y-5" data-testid="compat-result" aria-live="polite">
                  <div className="grid gap-4 md:grid-cols-2">{briefCard(pair.viewer, "you", pair.sport)}{briefCard(pair.candidate, "partner", pair.sport)}</div>
                  <p className="text-xs text-text-secondary">{t("profile_note")}</p>
                  <div className="rounded-2xl bg-brand-primary p-5 text-white">
                    <p className="text-sm font-semibold">{t("score_label")}</p>
                    <p className="text-sm text-[#D2DCD6]">{sportLabel(pair.sport)}</p>
                    <p className="text-display text-brand-accent" role="status" style={{ color: "#B7D86A" }} data-testid="compat-score">{t("score", { score: formatNumber(pair.score, locale) })}</p>
                    <p className="mt-2 text-sm text-[#D2DCD6]">{t("score_scope")}</p>
                  </div>
                  <p className="text-xs text-text-secondary">{t("model_note")}</p>
                  <h3 className="text-h3">{t("findings_for", { purpose: t(`purpose_${purpose}` as "purpose_team_combination") })}</h3>
                  {view.limitation && <p className="rounded-xl bg-bg-canvas p-4 text-sm" role="note">{t(`limit_${view.limitation}` as "limit_court_role")}</p>}

                  <div className="grid gap-4 md:grid-cols-2">
                    <section className="space-y-2 rounded-2xl border border-border-subtle p-4" aria-labelledby="compat-strengths">
                      <h3 id="compat-strengths" className="text-h3">{t("strengths")}</h3>
                      {view.strengths.length === 0 ? <p className="text-sm text-text-secondary">{t("none_strengths")}</p> : (
                        <ul className="list-disc space-y-2 pl-5 text-sm">{view.strengths.map((factor) => <li key={factor.key}>{factorText(factor, pair.sport)}</li>)}</ul>
                      )}
                    </section>
                    <section className="space-y-2 rounded-2xl border border-border-subtle p-4" aria-labelledby="compat-challenges">
                      <h3 id="compat-challenges" className="text-h3">{t("challenges")}</h3>
                      {view.challenges.length === 0 ? <p className="text-sm text-text-secondary">{t("none_challenges")}</p> : (
                        <ul className="list-disc space-y-2 pl-5 text-sm">{view.challenges.map((factor) => <li key={factor.key}>{factorText(factor, pair.sport)}</li>)}</ul>
                      )}
                    </section>
                  </div>

                  <section className="space-y-2" aria-labelledby="compat-factors">
                    <h3 id="compat-factors" className="text-h3">{t("factors")}</h3>
                    <ul className="space-y-2 text-sm">
                      {view.factors.map((factor) => (
                        <li key={factor.key} className="rounded-xl bg-bg-canvas p-3" data-status={factor.status}>{factorText(factor, pair.sport)}</li>
                      ))}
                    </ul>
                    {view.unavailable.length > 0 && <p className="text-sm text-text-secondary">{t("no_data")}</p>}
                    <p className="text-xs text-text-secondary">{t("reliability_note")}</p>
                  </section>

                  <div className="flex flex-wrap gap-3" aria-label={t("actions")} role="group">
                    <Link className="sports-action rounded-full" href={profileHref(selection.username, pair.sport)}>{t("view_profile")}</Link>
                    <Link className="inline-flex min-h-11 items-center rounded-full border border-brand-primary px-5 text-sm font-bold text-brand-primary hover:bg-brand-primary-subtle" href={profileHref(selection.username, pair.sport)}>{t("invite")}</Link>
                  </div>
                </div>
              )}
            </div>
          )}
          {!selection && recsError && <p role="alert">{t(recsError)}</p>}
        </>
      )}
    </section>
  );
}
