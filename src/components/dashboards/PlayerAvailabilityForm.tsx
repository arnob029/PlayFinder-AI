"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { useSubmitWithoutReset } from "./useSubmitWithoutReset";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { savePlayerAvailability } from "@/lib/auth/player-availability-actions";

export function PlayerAvailabilityForm({ district, style, selected, districts, styles, windows }: {
  district: string;
  style: string;
  selected: string[];
  districts: { value: string; label: string }[];
  styles: { value: string; label: string }[];
  windows: { value: string; label: string }[];
}) {
  const t = useTranslations("auth.preferences");
  const [status, action, pending] = useActionState(savePlayerAvailability, "idle");
  const onSubmit = useSubmitWithoutReset(action);

  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-4 rounded-md border border-border-subtle bg-bg-surface p-5">
      <h2 className="text-h2">{t("availability_heading")}</h2>
      <p className="text-sm text-text-secondary">{t("availability_help")}</p>
      <Select label={t("district")} name="district" options={districts} defaultValue={district} placeholder={t("district_placeholder")} required />
      <Select label={t("style")} name="style" options={styles} defaultValue={style} required />
      <fieldset className="grid gap-2 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-medium">{t("windows")}</legend>
        {windows.map(({ value, label }) => (
          <label key={value} className="inline-flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" name="window" value={value} defaultChecked={selected.includes(value)} />
            {label}
          </label>
        ))}
      </fieldset>
      <Button type="submit" isLoading={pending}>{t("save_availability")}</Button>
      {status !== "idle" && <p role={status === "saved" ? "status" : "alert"}>{t(`availability_${status}`)}</p>}
    </form>
  );
}
