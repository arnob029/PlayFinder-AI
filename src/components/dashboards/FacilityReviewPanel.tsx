"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { reviewFacility } from "@/lib/auth/facility-review-actions";

export interface FacilityReviewRow {
  id: string;
  name: string;
  area: string;
  district: string;
  display_address: string;
  description: string;
}

function FacilityReviewForm({ facility }: { facility: FacilityReviewRow }) {
  const t = useTranslations("admin");
  const [status, submit, pending] = useActionState(reviewFacility, "idle");
  return (
    <form action={submit} className="py-3">
      <input type="hidden" name="facilityId" value={facility.id} />
      <h3 className="text-sm font-semibold">{facility.name}</h3>
      <p className="text-sm text-text-secondary">{facility.area}, {facility.district}</p>
      <p className="text-sm text-text-secondary">{facility.display_address}</p>
      {facility.description && <p className="my-2 break-words text-sm">{facility.description}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        <button name="state" value="active" disabled={pending}
          className="min-h-11 rounded-sm bg-brand-primary px-3 text-sm font-semibold text-white">
          {t("actions.approve_facility")}
        </button>
        <button name="state" value="suspended" disabled={pending}
          className="min-h-11 rounded-sm border border-border-strong px-3 text-sm font-medium text-status-error-text">
          {t("actions.suspend_facility")}
        </button>
      </div>
      {status !== "idle" && <p role={status === "error" ? "alert" : "status"}>{t(`facility_review.${status}`)}</p>}
    </form>
  );
}

export function FacilityReviewPanel({ facilities }: { facilities: FacilityReviewRow[] | null }) {
  const t = useTranslations("admin");
  return (
    <section id="facilities" className="rounded-md border border-border-subtle bg-bg-surface p-5 sm:p-6">
      <h2 className="text-h2 text-text-primary">{t("sections.verification")}</h2>
      {facilities === null && <p role="status">{t("facility_review.unavailable")}</p>}
      {facilities?.length === 0 && <p className="text-sm text-text-secondary">{t("facility_review.empty")}</p>}
      <div className="divide-y divide-border-subtle">
        {facilities?.map((facility) => <FacilityReviewForm key={facility.id} facility={facility} />)}
      </div>
    </section>
  );
}
