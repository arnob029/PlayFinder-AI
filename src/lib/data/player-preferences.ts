import { SPORT_POSITIONS_BY_SPORT } from "@/lib/data/bangladesh-locations";
import { PLAYER_SKILLS } from "@/lib/data/services/connected-players";

export function parsePlayerPreferences(skill: unknown, positions: unknown) {
  if (typeof skill !== "string" || !PLAYER_SKILLS.some((value) => value === skill)
    || !Array.isArray(positions) || positions.length > 10) return null;
  const supported = new Set(Object.entries(SPORT_POSITIONS_BY_SPORT).flatMap(
    ([sport, entries]) => entries.map(({ key }) => `${sport}:${key}`),
  ));
  if (!positions.every((position): position is string => typeof position === "string" && supported.has(position))) return null;
  return { skill, positions: [...new Set(positions)] };
}
