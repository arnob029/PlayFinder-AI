/** Rating shown on listing and recommendation cards. Derived from the profile page's own activity summary. */
export interface PlayerRatingSummary { average: number | null; count: number }

/** Card text such as "\u2605 4.8 (12)", or null when the Player has no valid ratings (the caller shows "Rating unavailable"). */
export function formatRatingBadge(summary: PlayerRatingSummary | null | undefined): string | null {
  return summary && summary.average !== null && summary.count > 0 ? `\u2605 ${summary.average.toFixed(1)} (${summary.count})` : null;
}
