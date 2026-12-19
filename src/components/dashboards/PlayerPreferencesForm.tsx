"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { savePlayerPreferences } from "@/lib/auth/player-preference-actions";

type Status = "idle" | "saved" | "invalid" | "denied" | "unavailable" | "positions_required";

/**
 * A temporary input form. It always starts empty, never from the saved profile, and it empties
 * again after a successful save. The saved profile lives in the database and is only displayed
 * (read-only) above the form.
 */
export function PlayerPreferencesForm({ skill, selected, skills, positions }: {
  skill: string;
  selected: string[];
  skills: { value: string; label: string }[];
  positions: { value: string; label: string }[];
}) {
  const t = useTranslations("auth.preferences");
  const [status, setStatus] = useState<Status>("idle");
  const [pending, startTransition] = useTransition();
  const [skillValue, setSkillValue] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);

  const savedSkill = skills.find((option) => option.value === skill)?.label;
  const savedPositions = positions.filter((option) => selected.includes(option.value)).map((option) => option.label);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!skillValue) return setStatus("invalid");
    if (!chosen.length) return setStatus("positions_required");
    const form = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await savePlayerPreferences("idle", form);
      setStatus(result);
      if (result === "saved") { setSkillValue(""); setChosen([]); }
    });
  }

  return (
    <form onSubmit={onSubmit} autoComplete="off" className="mt-4 space-y-4 rounded-md border border-border-subtle bg-bg-surface p-5">
      <h2 className="text-h2">{t("heading")}</h2>
      <section aria-label={t("saved_heading")} className="rounded-sm bg-bg-surface-muted p-3 text-sm">
        <h3 className="font-semibold">{t("saved_heading")}</h3>
        {savedSkill && savedPositions.length
          ? <dl className="mt-1 space-y-1">
              <div><dt className="inline font-medium">{t("saved_skill")}: </dt><dd className="inline">{savedSkill}</dd></div>
              <div><dt className="inline font-medium">{t("saved_positions")}: </dt><dd className="inline">{savedPositions.join(", ")}</dd></div>
            </dl>
          : <p className="mt-1 text-text-secondary">{t("saved_none")}</p>}
      </section>
      <p className="text-sm text-text-secondary">{t("editor_help")}</p>
      <Select label={t("skill")} name="skill" options={skills} placeholder={t("skill_placeholder")} value={skillValue}
        onChange={(event) => setSkillValue(event.target.value)} required />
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
