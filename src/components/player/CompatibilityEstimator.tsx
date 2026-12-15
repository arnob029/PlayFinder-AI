"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { SPORT_POSITIONS_BY_SPORT } from "@/lib/data/bangladesh-locations";
import type { PlayerSynergyFeatureVector } from "@/lib/data/contracts";
import { formatNumber } from "@/lib/i18n/formatters";
import { isValidSynergyFeatures } from "@/lib/ai/features";
import type { AppLocale } from "@/lib/i18n/config";

const sports = ["football", "cricket", "badminton"] as const;
const styles = ["attacking", "balanced", "defensive", "strategic", "supportive"] as const;
const numericFields = [
  ["skill_gap", 0, 4, 1],
  ["experience_gap_years", 0, 50, 0.1],
  ["availability_overlap_ratio", 0, 1, 0.01],
  ["distance_km", 0, 500, 0.1],
  ["previous_shared_matches", 0, 1000, 1],
  ["prior_teamwork_rating", 1, 5, 0.1],
  ["average_reliability_score", 0, 1, 0.01],
] as const;

export function CompatibilityEstimator({ locale }: { locale: AppLocale }) {
  const t = useTranslations("players.estimator");
  const common = useTranslations("common");
  const [sport, setSport] = useState<PlayerSynergyFeatureVector["sport"]>("football");
  const [score, setScore] = useState<number>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<"invalid" | "unavailable" | "network" | "configuration">();
  const positions = SPORT_POSITIONS_BY_SPORT[sport].map(({ key, ...labels }) => ({ value: key, label: labels[locale] }));
  const styleOptions = styles.map((value) => ({ value, label: t(value) }));

  async function estimate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const pair = (first: string, second: string) => [String(form.get(first)), String(form.get(second))].sort().join("__");
    const number = (key: string) => {
      const value = form.get(key);
      return typeof value === "string" && value.trim() ? Number(value) : Number.NaN;
    };
    const features: PlayerSynergyFeatureVector = {
      sport,
      position_pair: pair("positionA", "positionB"),
      playing_style_pair: pair("styleA", "styleB"),
      skill_gap: number("skill_gap"),
      experience_gap_years: number("experience_gap_years"),
      availability_overlap_ratio: number("availability_overlap_ratio"),
      distance_km: number("distance_km"),
      previous_shared_matches: number("previous_shared_matches"),
      prior_teamwork_rating: form.get("prior_teamwork_rating") === "" ? null : number("prior_teamwork_rating"),
      average_reliability_score: number("average_reliability_score"),
    };
    setError(undefined);
    setScore(undefined);
    if (!isValidSynergyFeatures(features)) {
      setError("invalid");
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/ai/synergy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ features }),
        signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) {
        const failure = await response.json().catch(() => null);
        setError(response.status === 400 ? "invalid" : failure?.code === "network" ? "network" : failure?.code === "configuration" ? "configuration" : "unavailable");
        return;
      }
      const result = await response.json();
      if (result?.source !== "fastapi" || typeof result.modelVersion !== "string" || !result.modelVersion || !Number.isInteger(result.compatibilityScore) ||
          result.compatibilityScore < 0 || result.compatibilityScore > 100) {
        setError("unavailable");
        return;
      }
      setScore(result.compatibilityScore);
    } catch {
      setError("network");
    } finally {
      setPending(false);
    }
  }

  return (
    <details className="rounded-md border border-border-subtle bg-bg-surface p-4">
      <summary className="cursor-pointer font-semibold">{t("heading")}</summary>
      <p className="my-3 text-sm text-text-secondary">{t("scope")}</p>
      <form onSubmit={estimate} className="space-y-3" onChange={() => { setScore(undefined); setError(undefined); }}>
        <fieldset disabled={pending} className="grid gap-3 sm:grid-cols-2">
          <Select label={t("sport")} options={sports.map((value) => ({ value, label: common(`sport.${value}`) }))}
            value={sport} onChange={(event) => setSport(event.target.value as PlayerSynergyFeatureVector["sport"])} />
          <Select key={`a-${sport}`} label={t("position_a")} name="positionA" options={positions} required />
          <Select key={`b-${sport}`} label={t("position_b")} name="positionB" options={positions} required />
          <Select label={t("style_a")} name="styleA" options={styleOptions} required />
          <Select label={t("style_b")} name="styleB" options={styleOptions} required />
          {numericFields.map(([key, min, max, step]) => <Input key={key} name={key}
            label={t(key)} type="number" min={min} max={max} step={step} required={key !== "prior_teamwork_rating"} />)}
        </fieldset>
        <Button type="submit" isLoading={pending}>{t("calculate")}</Button>
        {error && <p role="alert">{t(error)}</p>}
        {score !== undefined && <p role="status">{t("score", { score: formatNumber(score, locale) })}</p>}
      </form>
    </details>
  );
}
