"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { reviewFacility } from "@/lib/auth/facility-review-actions";
import type { FacilityReviewRow } from "@/lib/data/contracts/facility-review";
import type { FacilitySummary } from "@/lib/data/contracts";

function FacilityReviewForm({ facility, sports = [] }: { facility: FacilityReviewRow; sports?: string[] }) {
  const t = useTranslations("admin");
  const [status, submit, pending] = useActionState(reviewFacility, "idle");
  return (
    <form action={submit} data-facility-slug={facility.slug} className="py-3">
      <input type="hidden" name="facilityId" value={facility.id} />
      <h3 className="text-sm font-semibold">{facility.name}</h3>
      <p className="text-sm text-text-secondary">{facility.area}, {facility.district}, {facility.division}</p>
      <p className="mt-2 text-sm font-medium text-status-warning-text">{t("facility_review.pending")}</p>
      {sports.length > 0 && <p className="mt-2 text-sm">{sports.join(" · ")}</p>}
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

export function FacilityReviewPanel({ facilities, previews }: { facilities: FacilityReviewRow[] | null; previews?: FacilitySummary[] | null }) {
  const t = useTranslations("admin");
  const [search, setSearch] = useState("");
  const [district, setDistrict] = useState("");
  const [sport, setSport] = useState("");
  const [page, setPage] = useState(0);
  const sports = new Map((previews ?? []).map((facility) => [facility.slug, facility.sports]));
  const filtered = (facilities ?? []).filter((row) => (!district || row.district === district) && (!sport || sports.get(row.slug)?.includes(sport)) && [row.name,row.district,row.division,row.area,...(sports.get(row.slug) ?? [])].some((value) => value.toLowerCase().includes(search.trim().toLowerCase())));
  const pages = Math.max(1,Math.ceil(filtered.length / 20));
  const current = Math.min(page,pages-1);
  return (
    <section id="facilities" className="rounded-md border border-border-subtle bg-bg-surface p-5 sm:p-6">
      <h2 className="text-h2 text-text-primary">{t("sections.verification")}</h2>
      {facilities === null && <p role="status">{t("facility_review.unavailable")}</p>}
      {facilities?.length === 0 && <p className="text-sm text-text-secondary">{t("facility_review.empty")}</p>}
      {facilities && facilities.length > 0 && <p role="status" className="mt-2 text-sm">{t("facility_review.count", { count: facilities.length })}</p>}
      {previews === null && <p className="mt-3 text-sm text-text-secondary">{t("facility_review.sports_unavailable")}</p>}
      {facilities && facilities.length > 0 && <div className="my-4 grid gap-3 sm:grid-cols-3">
        <label className="text-sm font-medium">{t("facility_review.search")}<input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} className="mt-1 min-h-11 w-full rounded-lg border border-border-strong px-3" /></label>
        <label className="text-sm font-medium">{t("facility_review.district")}<select value={district} onChange={(event) => { setDistrict(event.target.value); setPage(0); }} className="mt-1 min-h-11 w-full rounded-lg border border-border-strong px-3"><option value="">{t("facility_review.all")}</option>{[...new Set(facilities.map((row) => row.district))].sort().map((value) => <option key={value}>{value}</option>)}</select></label>
        <label className="text-sm font-medium">{t("facility_review.sport")}<select value={sport} onChange={(event) => { setSport(event.target.value); setPage(0); }} className="mt-1 min-h-11 w-full rounded-lg border border-border-strong px-3"><option value="">{t("facility_review.all")}</option>{[...new Set([...sports.values()].flat())].sort().map((value) => <option key={value}>{value}</option>)}</select></label>
      </div>}
      <div className="divide-y divide-border-subtle">
        {filtered.slice(current*20,current*20+20).map((facility) => <FacilityReviewForm key={facility.id} facility={facility} sports={sports.get(facility.slug)} />)}
      </div>
      {filtered.length === 0 && facilities && facilities.length > 0 && <p className="py-4 text-sm">{t("facility_review.no_results")}</p>}
      {pages > 1 && <nav aria-label={t("facility_review.pagination")} className="mt-4 flex gap-3"><button type="button" disabled={current===0} onClick={() => setPage(current-1)} className="min-h-11 rounded-lg border border-border-strong px-4 disabled:opacity-50">{t("facility_review.previous")}</button><button type="button" disabled={current===pages-1} onClick={() => setPage(current+1)} className="min-h-11 rounded-lg border border-border-strong px-4 disabled:opacity-50">{t("facility_review.next")}</button></nav>}
    </section>
  );
}
