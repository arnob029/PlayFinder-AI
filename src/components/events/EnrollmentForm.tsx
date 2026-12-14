"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { setEventEnrollment } from "@/lib/data/services/community-event-actions";
import type { AppLocale } from "@/lib/i18n/config";

export function EnrollmentForm({ id, locale, enrolled }: { id: string; locale: AppLocale; enrolled: boolean }) {
  const t = useTranslations("matches.events");
  const [status, submit, pending] = useActionState(setEventEnrollment.bind(null, locale, id), "idle");
  return (
    <form action={submit} className="space-y-2">
      <input type="hidden" name="enroll" value={String(!enrolled)} />
      <Button type="submit" isLoading={pending} variant={enrolled ? "secondary" : "primary"}>
        {t(enrolled ? "cancel" : "enroll")}
      </Button>
      {status !== "idle" && <p role={status === "saved" ? "status" : "alert"}>{t(status)}</p>}
    </form>
  );
}
