import { getTranslations } from "next-intl/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SPORT_POSITIONS_BY_SPORT } from "@/lib/data/bangladesh-locations";
import { parsePlayerPreferences } from "@/lib/data/player-preferences";
import { PLAYER_SKILLS } from "@/lib/data/services/connected-players";
import type { AppLocale } from "@/lib/i18n/config";
import { PlayerPreferencesForm } from "./PlayerPreferencesForm";

export async function ConnectedPlayerPreferences({ locale }: { locale: AppLocale }) {
  const [client, t, common] = await Promise.all([
    createSupabaseServerClient(), getTranslations("auth.preferences"), getTranslations("common"),
  ]);
  const result = await client?.rpc("get_my_player_preferences");
  const preferences = parsePlayerPreferences(result?.data?.skill, result?.data?.positions);
  const offered = parsePlayerPreferences(result?.data?.skill, result?.data?.availablePositions);
  if (!preferences || !offered || result?.error) return <p className="mt-4 text-sm text-text-secondary">{t("unavailable")}</p>;

  return <PlayerPreferencesForm
    key={JSON.stringify(preferences)}
    skill={preferences.skill}
    selected={preferences.positions}
    skills={PLAYER_SKILLS.map((value) => ({ value, label: common(`skill_level.${value}`) }))}
    positions={offered.positions.map((value) => {
      const [sport, key] = value.split(":");
      const positions = Object.entries(SPORT_POSITIONS_BY_SPORT).find(([slug]) => slug === sport)?.[1];
      const position = positions?.find((entry) => entry.key === key);
      return { value, label: `${common(`sport.${sport}`)} · ${position?.[locale] ?? key}` };
    })}
  />;
}
