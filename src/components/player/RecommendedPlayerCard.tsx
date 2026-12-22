"use client";
import Link from "next/link";
import type { RecommendedPlayer } from "@/lib/ai/recommendations";
import { PlayerInitials } from "@/components/ui/SportsHero";
import { formatRatingBadge } from "@/lib/data/services/player-activity-format";

export interface RecommendedCardLabels { best: string; profile: string; compare: string; compared: string; explanation: string; ratingUnavailable: string }

/** One AI-recommended player. Used by the AI Recommendation list and by the compatibility section so both show identical data. */
export function RecommendedPlayerCard({ player: p, rank, skill, labels, profileHref, onCompare, selected }: {
  player: RecommendedPlayer; rank: number; skill: string; labels: RecommendedCardLabels; profileHref: string;
  onCompare?: () => void; selected?: boolean;
}) {
  const rating = formatRatingBadge(p.ratingAverage != null && p.ratingCount != null ? { average: p.ratingAverage, count: p.ratingCount } : null);
  return (
    <li className={`athlete-card min-w-0 space-y-3 break-words border p-5 ${selected ? "border-brand-primary ring-2 ring-brand-accent" : "border-border-subtle"}`} aria-current={selected ? "true" : undefined}>
      <p className="font-semibold text-brand-primary">#{rank} {rank === 1 ? labels.best : ""}</p>
      <PlayerInitials name={p.displayName} avatarUrl={p.avatarUrl} />
      <h3 className="text-h3">{p.displayName}</h3>
      <p>@{p.username} · {skill}{p.preferredDistrict ? ` · ${p.preferredDistrict}` : ""}</p>
      <p className="text-h2 text-brand-primary">{p.score}/100</p>
      <p className="text-sm font-medium text-text-secondary tabular-nums" data-testid="recommendation-rating">{rating ?? labels.ratingUnavailable}</p>
      <p className="text-sm">{labels.explanation}: {p.skillGap} / {Math.round(p.availabilityOverlap * 100)}%</p>
      <div className="flex flex-wrap items-center gap-3">
        <Link className="inline-flex min-h-11 items-center font-semibold text-brand-primary hover:underline" href={profileHref}>{labels.profile}</Link>
        {onCompare && (
          <button type="button" onClick={onCompare} aria-pressed={selected} className="inline-flex min-h-11 items-center rounded-full bg-brand-accent px-4 text-sm font-bold text-brand-primary hover:brightness-95">
            {selected ? labels.compared : labels.compare}
          </button>
        )}
      </div>
    </li>
  );
}
