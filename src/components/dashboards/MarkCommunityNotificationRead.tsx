"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import type { AppLocale } from "@/lib/i18n/config";
import { markCommunityNotificationRead } from "@/lib/data/services/community-match-actions";

export function MarkCommunityNotificationRead({ locale, id }: { locale: AppLocale; id: string }) {
  const t = useTranslations("dashboard.community_notifications");
  const [status, submit, pending] = useActionState(() => markCommunityNotificationRead(locale, id), "idle");
  if (status === "saved") return <p role="status">{t("read")}</p>;
  return (
    <form action={submit} className="space-y-1">
      <Button type="submit" variant="secondary" isLoading={pending}>{t("mark_read")}</Button>
      {status !== "idle" && <p role="alert" className="text-sm">{t("mark_failed")}</p>}
    </form>
  );
}
