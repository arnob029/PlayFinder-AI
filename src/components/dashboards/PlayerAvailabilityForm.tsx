"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { savePlayerAvailability } from "@/lib/auth/player-availability-actions";

type Status = "idle" | "saved" | "invalid" | "denied" | "unavailable";

/**
 * Same pattern as the sports profile editor: a temporary input form that always starts empty and
 * empties again after a confirmed save. The saved availability lives in the database and is shown
 * read-only above the form; a failed save keeps what was entered so it can be retried.
 */
export function PlayerAvailabilityForm({ district, style, selected, districts, styles, windows }: {
  district: string;
  style: string;
  selected: string[];
  districts: { value: string; label: string }[];
  styles: { value: string; label: string }[];
  windows: { value: string; label: string }[];
}) {
  const t = useTranslations("auth.preferences");
  const [status, setStatus] = useState<Status>("idle");
  const [pending, startTransition] = useTransition();
  const [districtValue, setDistrictValue] = useState("");
  const [styleValue, setStyleValue] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);

  const savedDistrict = districts.find((option) => option.value === district)?.label;
  const savedStyle = styles.find((option) => option.value === style)?.label;
  const savedWindows = windows.filter((option) => selected.includes(option.value)).map((option) => option.label);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (!districtValue || !styleValue || !chosen.length) return setStatus("invalid");
    const form = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await savePlayerAvailability("idle", form);
      setStatus(result);
      if (result === "saved") { setDistrictValue(""); setStyleValue(""); setChosen([]); }
    });
  }

  return (
    <form onSubmit={onSubmit} autoComplete="off" className="mt-4 space-y-4 rounded-md border border-border-subtle bg-bg-surface p-5">
      <h2 className="text-h2">{t("availability_heading")}</h2>
      <section aria-label={t("availability_saved_heading")} className="rounded-sm bg-bg-surface-muted p-3 text-sm">
        <h3 className="font-semibold">{t("availability_saved_heading")}</h3>
        {savedDistrict && savedStyle && savedWindows.length
          ? <dl className="mt-1 space-y-1">
              <div><dt className="inline font-medium">{t("district")}: </dt><dd className="inline">{savedDistrict}</dd></div>
              <div><dt className="inline font-medium">{t("style")}: </dt><dd className="inline">{savedStyle}</dd></div>
              <div><dt className="inline font-medium">{t("windows")}: </dt><dd className="inline">{savedWindows.join(", ")}</dd></div>
            </dl>
          : <p className="mt-1 text-text-secondary">{t("availability_saved_none")}</p>}
      </section>
      <p className="text-sm text-text-secondary">{t("availability_help")}</p>
      <Select label={t("district")} name="district" options={districts} value={districtValue} placeholder={t("district_placeholder")}
        onChange={(event) => setDistrictValue(event.target.value)} required />
      <Select label={t("style")} name="style" options={styles} value={styleValue} placeholder={t("style_placeholder")}
        onChange={(event) => setStyleValue(event.target.value)} required />
      <fieldset className="grid gap-2 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-medium">{t("windows")}</legend>
        {windows.map(({ value, label }) => (
          <label key={value} className="inline-flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" name="window" value={value} checked={chosen.includes(value)}
              onChange={(event) => setChosen((current) => event.target.checked ? [...new Set([...current, value])] : current.filter((entry) => entry !== value))} />
            {label}
          </label>
        ))}
      </fieldset>
      <Button type="submit" isLoading={pending} disabled={pending}>{t("save_availability")}</Button>
      {status !== "idle" && <p role={status === "saved" ? "status" : "alert"}>{t(`availability_${status}`)}</p>}
    </form>
  );
}
