"use client";
import {useTranslations} from "next-intl";
import type {FacilitySummary} from "@/lib/data/contracts";
import {FacilityMap} from "@/components/map/FacilityMap";
import {isValidCoordinates} from "@/components/map/types";

export function FacilityLocation({facility}:{facility:FacilitySummary}){
 const t=useTranslations("discover.location");
 const point=facility.verifiedCoordinates;
 return <section id="facility-location" className="scroll-mt-20 space-y-4 rounded-2xl border border-border-subtle bg-bg-surface p-5">
  <h2 className="text-h2">{t("heading")}</h2>
  {!isValidCoordinates(point)?<p role="status" className="text-sm text-text-secondary">{t("not_verified")}</p>:
   <FacilityMap markers={[{id:facility.facilityId,title:facility.name,subtitle:facility.displayAddress,coordinates:point,facilityType:facility.verifiedType}]} center={point} zoom={16} selectedMarkerId={facility.facilityId}
    labels={{regionLabel:t("heading"),loading:t("loading"),unavailable:t("not_verified"),error:t("not_verified"),retry:t("retry"),coordinatesLabel:t("coordinates"),emptyMarkers:t("not_verified")}}/>}
  <a href="#facility-information" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-primary">{t("back")}</a>
 </section>;
}
