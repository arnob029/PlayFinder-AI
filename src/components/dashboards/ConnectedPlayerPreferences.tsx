import { getTranslations } from "next-intl/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { BANGLADESH_DIVISIONS, SPORT_POSITIONS_BY_SPORT } from "@/lib/data/bangladesh-locations";
import { PLAYER_AVAILABILITY_WINDOWS, PLAYER_PLAYING_STYLES } from "@/lib/data/player-availability";
import { parsePlayerPreferences } from "@/lib/data/player-preferences";
import { PLAYER_SKILLS } from "@/lib/data/services/connected-players";
import type { AppLocale } from "@/lib/i18n/config";
import { PlayerPreferencesForm } from "./PlayerPreferencesForm";
import { PlayerAvailabilityForm } from "./PlayerAvailabilityForm";

export async function ConnectedPlayerPreferences({ locale }: { locale: AppLocale }) {
  const [client, t, common, styles] = await Promise.all([
    createSupabaseServerClient(), getTranslations("auth.preferences"), getTranslations("common"), getTranslations("players.estimator"),
  ]);
  const result = await client?.rpc("get_my_player_preferences");
  const preferences = parsePlayerPreferences(result?.data?.skill, result?.data?.positions);
  const offered = parsePlayerPreferences(result?.data?.skill, result?.data?.availablePositions);
  if (!preferences || !offered || result?.error) return <p className="mt-4 text-sm text-text-secondary">{t("unavailable")}</p>;

  // Present only once get_my_player_preferences exposes availability (migration 023).
  const hasAvailability = Boolean(result?.data && typeof result.data === "object" && "availability" in result.data);
  const savedDistrict = typeof result?.data?.district === "string" ? result.data.district : "";
  const savedStyle = PLAYER_PLAYING_STYLES.find((value) => value === result?.data?.style) ?? "balanced";
  const savedWindows: string[] = Array.isArray(result?.data?.availability)
    ? result.data.availability.filter((value: unknown): value is string =>
      PLAYER_AVAILABILITY_WINDOWS.some((window) => window === value))
    : [];

  return <>
  <PlayerPreferencesForm
    skill={preferences.skill}
    selected={preferences.positions}
    skills={PLAYER_SKILLS.map((value) => ({ value, label: common(`skill_level.${value}`) }))}
    positions={offered.positions.map((value) => {
      const [sport, key] = value.split(":");
      const positions = Object.entries(SPORT_POSITIONS_BY_SPORT).find(([slug]) => slug === sport)?.[1];
      const position = positions?.find((entry) => entry.key === key);
      return { value, label: `${common(`sport.${sport}`)} · ${position?.[locale] ?? key}` };
    })}
  />
  {hasAvailability ? <PlayerAvailabilityForm
    district={savedDistrict}
    style={savedStyle}
    selected={savedWindows}
    districts={BANGLADESH_DIVISIONS.flatMap((division) => division.districts).map((entry) => ({ value: entry.slug, label: entry[locale] }))}
    styles={PLAYER_PLAYING_STYLES.map((value) => ({ value, label: styles(value) }))}
    windows={PLAYER_AVAILABILITY_WINDOWS.map((value) => ({ value, label: t(`window.${value}`) }))}
  /> : <p className="mt-4 text-sm text-text-secondary">{t("availability_unavailable")}</p>}
  </>;
}
