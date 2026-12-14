"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { savePublishedSlot } from "@/lib/data/services/booking-actions";

interface PublishedSlot {
  id: string;
  starts_at: string;
  duration_min: number;
  facility_slot_configs: { price_paisa: number } | null;
}

export interface OwnedFacility {
  id: string;
  name: string;
  iana_timezone: string;
  facility_booking_slots: PublishedSlot[];
}

function SlotForm({ facility, slot }: { facility: OwnedFacility; slot?: PublishedSlot }) {
  const t = useTranslations("owner.published_slots");
  const [result, submit, pending] = useActionState(savePublishedSlot, "idle");
  const start = slot && new Date(slot.starts_at).toLocaleString("sv-SE", {
    timeZone: facility.iana_timezone,
  }).replace(" ", "T").slice(0, 16);
  const price = slot?.facility_slot_configs?.price_paisa;
  const inputClass = "min-h-[40px] w-full rounded-sm border border-border-strong bg-bg-surface px-2";
  return (
    <form action={submit} className="flex flex-wrap items-end gap-3 py-3">
      <input type="hidden" name="facilityId" value={facility.id} />
      {slot && <input type="hidden" name="slotId" value={slot.id} />}
      <label className="text-sm">{t("start", { timezone: facility.iana_timezone })}
        <input className={inputClass} name="start" type="datetime-local" defaultValue={start} required />
      </label>
      <label className="text-sm">{t("duration")}
        <input className={inputClass} name="duration" type="number" min="15" max="480" defaultValue={slot?.duration_min ?? 60} required />
      </label>
      <label className="text-sm">{t("price")}
        <input className={inputClass} name="price" type="number" min="0" max="9999999.99" step="0.01" defaultValue={price === undefined ? undefined : price / 100} required />
      </label>
      <button type="submit" disabled={pending} className="min-h-[40px] rounded-sm bg-brand-primary px-3 text-sm font-semibold text-white">
        {t(slot ? "update" : "publish")}
      </button>
      {result !== "idle" && <p role={result === "error" ? "alert" : "status"} className="text-sm">{t(result)}</p>}
    </form>
  );
}

export function PublishedSlotsPanel({ facilities }: { facilities: OwnedFacility[] | null }) {
  const t = useTranslations("owner.published_slots");
  return (
    <section id="published-slots" className="rounded-md border border-border-subtle bg-bg-surface p-5">
      <h2 className="text-h2 text-text-primary">{t("heading")}</h2>
      {facilities === null && <p role="status">{t("unavailable")}</p>}
      {facilities?.length === 0 && <p>{t("empty")}</p>}
      {facilities?.map((facility) => (
        <div key={facility.id} className="mt-4 divide-y divide-border-subtle">
          <h3 className="font-semibold">{facility.name}</h3>
          <SlotForm facility={facility} />
          {facility.facility_booking_slots.map((slot) => (
            <SlotForm key={slot.id} facility={facility} slot={slot} />
          ))}
        </div>
      ))}
    </section>
  );
}
