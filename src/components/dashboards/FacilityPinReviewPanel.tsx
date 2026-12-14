"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { reviewFacilityMapPin } from "@/lib/auth/facility-review-actions";

export interface FacilityPinReview {
  id: string;
  name: string;
  display_address: string;
  lat: number | null;
  lng: number | null;
  revision: string;
}

function ReviewPin({ pin }: { pin: FacilityPinReview }) {
  const t = useTranslations("admin.pin_review");
  const [status, action, pending] = useActionState(reviewFacilityMapPin.bind(null, pin.id, pin.revision), "idle");
  const hasLocation = pin.lat !== null && pin.lng !== null;
  return (
    <li className="space-y-2 rounded-md border border-border-subtle p-4">
      <h3 className="font-semibold">{pin.name}</h3>
      <p className="break-words text-sm text-text-secondary">{pin.display_address}</p>
      {hasLocation && <p dir="ltr" className="text-start text-sm">{pin.lat}, {pin.lng}</p>}
      <form action={action} className="space-y-2">
        {!hasLocation && <div className="grid gap-2 sm:grid-cols-2">
          <Input name="latitude" type="number" min={-90} max={90} step="any" label={t("latitude")} required />
          <Input name="longitude" type="number" min={-180} max={180} step="any" label={t("longitude")} required />
        </div>}
        <Input name="source" type="url" maxLength={500} label={t("source")} helperText={t("source_hint")} required />
        <Button type="submit" isLoading={pending}>{t("verify")}</Button>
        {status !== "idle" && <p role={status === "saved" ? "status" : "alert"}>{t(status)}</p>}
      </form>
    </li>
  );
}

export function FacilityPinReviewPanel({ pins }: { pins: FacilityPinReview[] | null }) {
  const t = useTranslations("admin.pin_review");
  return (
    <section className="space-y-3 rounded-md border border-border-subtle bg-bg-surface p-5">
      <h2 className="text-h2">{t("heading")}</h2>
      {pins === null ? <p role="alert">{t("unavailable")}</p> : pins.length === 0 ? <p>{t("empty")}</p> : (
        <ul className="space-y-3">{pins.map((pin) => <ReviewPin key={`${pin.id}:${pin.revision}`} pin={pin} />)}</ul>
      )}
    </section>
  );
}
