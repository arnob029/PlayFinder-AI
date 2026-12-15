import { findDistrictBySlugOrName } from "@/lib/data/bangladesh-locations";

/** Availability windows accepted by save_my_player_availability (migration 023). */
export const PLAYER_AVAILABILITY_WINDOWS = [
  "weekday_morning",
  "weekday_afternoon",
  "weekday_evening",
  "weekend_morning",
  "weekend_afternoon",
  "weekend_evening",
] as const;

export const PLAYER_PLAYING_STYLES = ["attacking", "balanced", "defensive", "strategic", "supportive"] as const;

export type PlayerAvailabilityWindow = (typeof PLAYER_AVAILABILITY_WINDOWS)[number];
export type PlayerPlayingStyle = (typeof PLAYER_PLAYING_STYLES)[number];

export function parsePlayerAvailability(district: unknown, style: unknown, windows: unknown) {
  if (typeof district !== "string" || typeof style !== "string" || !Array.isArray(windows)) return null;
  const canonical = findDistrictBySlugOrName(district)?.slug;
  if (!canonical || canonical !== district) return null;
  if (!PLAYER_PLAYING_STYLES.some((value) => value === style)) return null;
  if (windows.length > PLAYER_AVAILABILITY_WINDOWS.length) return null;
  if (!windows.every((value): value is PlayerAvailabilityWindow =>
    typeof value === "string" && PLAYER_AVAILABILITY_WINDOWS.some((window) => window === value))) return null;
  return {
    district: canonical,
    style: style as PlayerPlayingStyle,
    windows: PLAYER_AVAILABILITY_WINDOWS.filter((window) => windows.includes(window)),
  };
}
