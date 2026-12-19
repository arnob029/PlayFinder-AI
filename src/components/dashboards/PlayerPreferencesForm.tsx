"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { useSubmitWithoutReset } from "./useSubmitWithoutReset";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { savePlayerPreferences } from "@/lib/auth/player-preference-actions";

export function PlayerPreferencesForm({ skill, selected, skills, positions }: {
  skill: string;
  selected: string[];
  skills: { value: string; label: string }[];
  positions: { value: string; label: string }[];
}) {
  const t = useTranslations("auth.preferences");
  const [status, action, pending] = useActionState(savePlayerPreferences, "idle");
  const onSubmit = useSubmitWithoutReset(action);
  // The form shows what the Player chose and re-seeds from the saved data whenever that changes,
  // so a saved selection can never fall back to an earlier one.
  const savedKey = `${skill}|${[...selected].sort().join(",")}`;
  const [seededFrom, setSeededFrom] = useState(savedKey);
  const [skillValue, setSkillValue] = useState(skill);
  const [chosen, setChosen] = useState(selected);
  if (seededFrom !== savedKey) {
    setSeededFrom(savedKey);
    setSkillValue(skill);
    setChosen(selected);
  }

  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-4 rounded-md border border-border-subtle bg-bg-surface p-5">
      <h2 className="text-h2">{t("heading")}</h2>
      <Select label={t("skill")} name="skill" options={skills} value={skillValue} onChange={(event) => setSkillValue(event.target.value)} required />
      <fieldset className="grid gap-2 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-medium">{t("positions")}</legend>
        {positions.map(({ value, label }) => (
          <label key={value} className="inline-flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" name="position" value={value} checked={chosen.includes(value)}
              onChange={(event) => setChosen((current) => event.target.checked ? [...new Set([...current, value])] : current.filter((entry) => entry !== value))} />
            {label}
          </label>
        ))}
      </fieldset>
      <Button type="submit" isLoading={pending}>{t("save")}</Button>
      {status !== "idle" && <p role={status === "saved" ? "status" : "alert"}>{t(status)}</p>}
    </form>
  );
}
