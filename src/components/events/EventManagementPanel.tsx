"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { SiteImage, IllustrativeBadge } from "@/components/ui/SiteImage";
import { GENERIC_EVENT_IMAGES, pickGeneric } from "@/lib/assets/site-images";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { manageCommunityEvent } from "@/lib/auth/event-management-actions";
import type { AppLocale } from "@/lib/i18n/config";
import { formatDateTime } from "@/lib/i18n/formatters";

export interface ManagedEvent {
  id: string;
  title: string;
  description: string;
  facility_name: string;
  starts_at: string;
  ends_at: string;
  status: "Pending" | "Active";
  capacity: number;
  enrolled_count: number;
}

type FacilityOption = { value: string; label: string };

function OwnerEventForm({ facilities, locale }: { facilities: FacilityOption[]; locale: AppLocale }) {
  const t = useTranslations("matches.event_management");
  const [status, submit, pending] = useActionState(manageCommunityEvent.bind(null, locale), "idle");
  return (
    <form action={submit} className="grid gap-3 rounded-md border border-border-subtle p-4 sm:grid-cols-2">
      <input type="hidden" name="operation" value="submit" />
      <Select name="id" label={t("facility")} options={facilities} required />
      <Input name="title" label={t("title")} maxLength={120} required />
      <label className="space-y-1 text-sm sm:col-span-2">
        <span>{t("description")}</span>
        <textarea name="description" maxLength={3000} className="block min-h-20 w-full rounded-sm border border-border-strong p-2" />
      </label>
      <Input name="starts" label={t("starts")} type="datetime-local" required />
      <Input name="ends" label={t("ends")} type="datetime-local" required />
      <Input name="capacity" label={t("capacity")} type="number" min={1} max={2147483647} required />
      <Button type="submit" isLoading={pending}>{t("submit")}</Button>
      {status !== "idle" && <p role={status === "saved" ? "status" : "alert"} className="sm:col-span-2">{t(status)}</p>}
    </form>
  );
}

function ManageEvent({ event, locale, admin }: { event: ManagedEvent; locale: AppLocale; admin: boolean }) {
  const t = useTranslations("matches.event_management");
  const tCommon = useTranslations("common");
  const [status, submit, pending] = useActionState(manageCommunityEvent.bind(null, locale), "idle");
  return (
    <li className="space-y-2 overflow-hidden break-words rounded-xl border border-border-subtle p-4">
      <div className="relative -mx-4 -mt-4 mb-2 h-32 overflow-hidden">
        <SiteImage src={pickGeneric(GENERIC_EVENT_IMAGES, event.id)} sizes="(min-width: 768px) 50vw, 100vw" />
        <IllustrativeBadge label={tCommon("illustrative_image")} />
      </div>
      <h3 className="text-h3">{event.title}</h3>
      <p className="whitespace-pre-wrap">{event.description}</p>
      <p>{event.facility_name} · {t(event.status === "Pending" ? "pending" : "active")}</p>
      <p>{formatDateTime(event.starts_at, locale)} – {formatDateTime(event.ends_at, locale)}</p>
      <p>{t("attendance", { count: event.enrolled_count, capacity: event.capacity })}</p>
      <form action={submit} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="id" value={event.id} />
        <input type="hidden" name="operation" value={admin ? "review" : "capacity"} />
        {admin ? <>
          {event.status === "Pending" && <Button name="state" value="Active" type="submit" isLoading={pending}>{t("approve")}</Button>}
          <Button name="state" value="Removed" type="submit" variant="secondary" isLoading={pending}>{t("remove")}</Button>
        </> : <>
          <Input type="number" name="capacity" label={t("capacity")} defaultValue={event.capacity}
            min={Math.max(1, event.enrolled_count)} max={2147483647} required />
          <Button type="submit" isLoading={pending}>{t("update")}</Button>
        </>}
        {status !== "idle" && <p role={status === "saved" ? "status" : "alert"} className="w-full">{t(status)}</p>}
      </form>
    </li>
  );
}

export function EventManagementPanel({ events, locale, facilities }: {
  events: ManagedEvent[] | null; locale: AppLocale; facilities?: FacilityOption[];
}) {
  const t = useTranslations("matches.event_management");
  const admin = facilities === undefined;
  return (
    <section className="space-y-4 rounded-md border border-border-subtle bg-bg-surface p-5">
      <h2 className="text-h2">{t(admin ? "review_heading" : "owner_heading")}</h2>
      {events === null ? <p>{t("unavailable")}</p> : <>
        {facilities?.length ? <OwnerEventForm locale={locale} facilities={facilities} /> : null}
        {events.length ? <ul className="space-y-3">{events.map((event) => (
          <ManageEvent key={`${event.id}:${event.status}:${event.capacity}`} event={event} locale={locale} admin={admin} />
        ))}</ul> : <p>{t("empty")}</p>}
      </>}
    </section>
  );
}
