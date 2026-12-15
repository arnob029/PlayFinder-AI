"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { reviewOwnerApplication } from "@/lib/auth/owner-review-actions";

export interface OwnerApplicationReview { user_id: string; display_name: string; business_name: string; business_email: string; submitted_at: string; email_confirmed: boolean }

function Application({ row }: { row: OwnerApplicationReview }) {
  const t = useTranslations("auth.owner_review");
  const [status, action, pending] = useActionState(reviewOwnerApplication, "idle");
  return <form action={action} className="space-y-3 py-5">
    <input type="hidden" name="userId" value={row.user_id} />
    <h3 className="text-h3">{row.business_name}</h3><p>{row.display_name}</p><p className="break-all text-sm text-text-secondary">{row.business_email}</p>
    {!row.email_confirmed && <p className="text-sm text-status-warning-text">{t("unverified")}</p>}
    <label className="block text-sm font-medium">{t("reason")}<textarea name="reason" required maxLength={1000} className="mt-2 min-h-20 w-full rounded-lg border border-border-strong p-3" /></label>
    <div className="flex flex-wrap gap-3"><button name="decision" value="approved" disabled={pending || !row.email_confirmed} className="min-h-11 rounded-lg bg-brand-primary px-4 font-semibold text-white disabled:opacity-50">{t("approve")}</button><button name="decision" value="rejected" disabled={pending} className="min-h-11 rounded-lg border border-border-strong px-4 font-semibold">{t("reject")}</button></div>
    {status !== "idle" && <p role={status === "saved" ? "status" : "alert"}>{t(status)}</p>}
  </form>;
}

export function OwnerApplicationReviewPanel({ rows, unavailable = false }: { rows: OwnerApplicationReview[]; unavailable?: boolean }) {
  const t = useTranslations("auth.owner_review");
  return <section className="rounded-xl border border-border-subtle bg-bg-surface p-6"><h2 className="text-h2">{t("heading")}</h2>{unavailable ? <p role="status">{t("unavailable")}</p> : rows.length === 0 ? <p className="mt-3 text-sm">{t("empty")}</p> : <div className="divide-y divide-border-subtle">{rows.map((row) => <Application key={row.user_id} row={row} />)}</div>}</section>;
}
