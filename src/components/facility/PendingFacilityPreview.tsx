import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { FacilitySummary } from "@/lib/data/contracts";
import { SportsHero } from "@/components/ui/SportsHero";
import { FacilityLocation } from "./FacilityLocation";
import { facilityDirectionsHref } from "@/lib/data/facility-directions";
import { facilityLocationHref } from "@/lib/data/facility-location";

export async function PendingFacilityPreview({ facility, locale }: { facility: FacilitySummary; locale: string }) {
  const [t, common] = await Promise.all([getTranslations("discover.pending"), getTranslations("common")]);
  const detail = await getTranslations("discover.location");
  const directions = facilityDirectionsHref(facility);
  return <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
    <Link href={`/${locale}/discover`} className="inline-flex min-h-11 items-center font-semibold text-brand-primary hover:underline">← {t("back")}</Link>
    <SportsHero eyebrow={t("badge")} title={facility.name} description={[facility.area,facility.district,facility.division].filter(Boolean).join(", ")} />
    <section id="facility-information" className="space-y-5 rounded-2xl border border-border-subtle bg-bg-surface p-6">
      <p className="text-text-secondary">{t("explanation")}</p>
      <dl className="grid gap-4 sm:grid-cols-2">
        {[["address",facility.displayAddress],["division",facility.division],["district",facility.district],["area",facility.area],["type",common.has(`facility_type.${facility.verifiedType}`) ? common(`facility_type.${facility.verifiedType}`) : facility.verifiedType]].map(([key,value]) => <div key={key}><dt className="text-sm text-text-secondary">{detail(key!)}</dt><dd className="mt-1 break-words font-medium">{value || detail("missing")}</dd></div>)}
        <div><dt className="text-sm text-text-secondary">{detail("phone")}</dt><dd className="mt-1">{facility.businessPhone ? <a href={`tel:${facility.businessPhone.replace(/[^+\d]/g,"")}`} className="inline-flex min-h-11 items-center font-semibold text-brand-primary">{facility.businessPhone}</a> : detail("missing")}</dd></div>
      </dl>
      <div className="flex flex-wrap gap-2">{facility.sports.map((sport) => <span key={sport} className="rounded-full bg-brand-primary-subtle px-4 py-2 text-sm font-semibold text-brand-primary">{common.has(`sport.${sport}`) ? common(`sport.${sport}`) : sport}</span>)}</div>
      <div className="flex flex-wrap gap-3">
        <a href={facilityLocationHref(facility)} target="_blank" rel="noopener noreferrer" className="sports-action">{detail("open")}</a>
        {directions && <a href={directions} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-lg border border-border-strong px-4 font-semibold text-brand-primary">{detail("directions")}</a>}
        {facility.businessPhone && <a href={`tel:${facility.businessPhone.replace(/[^+\d]/g,"")}`} className="inline-flex min-h-11 items-center rounded-lg border border-border-strong px-4 font-semibold text-brand-primary">{detail("contact")}</a>}
      </div>
      <button type="button" disabled aria-describedby="pending-booking-reason" className="min-h-12 rounded-lg bg-bg-surface-muted px-5 font-semibold text-text-secondary">{t("booking_disabled")}</button>
      <p id="pending-booking-reason" className="text-sm text-text-secondary">{t("booking_reason")}</p>
    </section>
    <FacilityLocation facility={facility} />
  </main>;
}
