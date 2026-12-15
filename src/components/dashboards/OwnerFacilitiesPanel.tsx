"use client";

import { useActionState, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  BANGLADESH_DIVISIONS,
  findDistrictBySlugOrName,
  findDivisionBySlugOrName,
  getDistrictAreas,
} from "@/lib/data/bangladesh-locations";
import type { FacilityTaxonomyOption, OwnerFacility, OwnerFacilityData } from "@/lib/data/contracts/owner-facility";
import { saveOwnerFacility } from "@/lib/data/services/owner-facility-actions";
import { ImageUploadField, type MockSelectedImage } from "@/components/ui/ImageUploadField";

const inputClass = "min-h-[42px] w-full rounded-sm border border-border-strong bg-bg-surface px-3 text-sm";
const saveClass = "min-h-11 rounded-sm bg-brand-primary px-4 text-sm font-semibold text-white disabled:opacity-60";
const textFields = [
  { key: "name", max: 120, required: true },
  { key: "address", max: 300, required: true },
  { key: "phone", max: 24, type: "tel" },
  { key: "email", max: 254, type: "email" },
  { key: "latitude", max: 24, inputMode: "decimal" },
  { key: "longitude", max: 24, inputMode: "decimal" },
] as const;

function TaxonomyChoices({ name, options, initial }: {
  name: "sports" | "amenities";
  options: FacilityTaxonomyOption[];
  initial: string[];
}) {
  const locale = useLocale();
  const t = useTranslations("owner.facilities");
  const [selected, setSelected] = useState(initial);
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{t(name)}</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {options.map((option) => (
          <label key={option.slug} className="flex items-center gap-2 text-sm">
            <input type="checkbox" name={name} value={option.slug} checked={selected.includes(option.slug)}
              onChange={(event) => {
                const checked = event.target.checked;
                setSelected((current) => checked ? [...current, option.slug] : current.filter((slug) => slug !== option.slug));
              }}
            />
            {locale === "bn" ? option.name_bn : option.name_en}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function FacilityForm({ facility, data, startNew }: {
  facility?: OwnerFacility;
  data: OwnerFacilityData;
  startNew: () => void;
}) {
  const locale = useLocale() === "bn" ? "bn" : "en";
  const t = useTranslations("owner.facilities");
  const initialDivision = findDivisionBySlugOrName(facility?.division);
  const initialDistrict = initialDivision && findDistrictBySlugOrName(facility?.district, initialDivision.slug);
  const [divisionSlug, setDivision] = useState(initialDivision?.slug ?? "");
  const [districtSlug, setDistrict] = useState(initialDistrict?.slug ?? "");
  const [areaSlug, setArea] = useState(() =>
    getDistrictAreas(initialDistrict).find((area) =>
      area.en.toLowerCase() === facility?.area.toLowerCase() || area.slug === facility?.area)?.slug ?? "");
  const [values, setValues] = useState({
    name: facility?.name ?? "",
    description: facility?.description ?? "",
    address: facility?.display_address ?? "",
    phone: facility?.business_phone ?? "",
    email: facility?.business_email ?? "",
    latitude: facility?.latitude?.toString() ?? "",
    longitude: facility?.longitude?.toString() ?? "",
    facilityType: facility?.facility_type ?? "commercial_turf",
    groundType: facility?.ground_type ?? "",
    bookingMode: facility?.booking_mode ?? "request",
  });
  const [images, setImages] = useState<MockSelectedImage[]>([]);
  const [result, submit, pending] = useActionState(saveOwnerFacility, { status: "idle" });
  const division = findDivisionBySlugOrName(divisionSlug);
  const district = division && findDistrictBySlugOrName(districtSlug, division.slug);
  const savedNew = !facility && result.status === "saved";

  return (
    <div className="space-y-4">
      <h3 className="font-semibold">{t(facility ? "edit_title" : "create_title")}</h3>
      <form action={submit} className="space-y-4">
        <input type="hidden" name="facilityId" value={facility?.id ?? ""} />
        <fieldset disabled={pending || savedNew} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {textFields.map((field) => (
              <label key={field.key} className="space-y-1 text-sm">
                <span>{t(field.key)}</span>
                <input name={field.key} className={inputClass} maxLength={field.max}
                  required={"required" in field && field.required}
                  type={"type" in field ? field.type : "text"}
                  inputMode={"inputMode" in field ? field.inputMode : undefined}
                  value={values[field.key]}
                  onChange={(event) => setValues({ ...values, [field.key]: event.target.value })}
                />
              </label>
            ))}
            <label className="space-y-1 text-sm">{t("division")}
              <select name="division" className={inputClass} value={divisionSlug} required onChange={(event) => {
                setDivision(event.target.value);
                setDistrict("");
                setArea("");
              }}>
                <option value="">{t("choose")}</option>
                {BANGLADESH_DIVISIONS.map((item) => <option key={item.slug} value={item.slug}>{item[locale]}</option>)}
              </select>
            </label>
            <label className="space-y-1 text-sm">{t("district")}
              <select name="district" className={inputClass} value={districtSlug} required disabled={!division} onChange={(event) => {
                setDistrict(event.target.value);
                setArea("");
              }}>
                <option value="">{t("choose")}</option>
                {division?.districts.map((item) => <option key={item.slug} value={item.slug}>{item[locale]}</option>)}
              </select>
            </label>
            <label className="space-y-1 text-sm">{t("area")}
              <select name="area" className={inputClass} value={areaSlug} required disabled={!district}
                onChange={(event) => setArea(event.target.value)}>
                <option value="">{t("choose")}</option>
                {getDistrictAreas(district).map((item) => <option key={item.slug} value={item.slug}>{item[locale]}</option>)}
              </select>
            </label>
            {([
              ["facilityType", "facility_type", ["commercial_turf", "public_playground", "other"]],
              ["groundType", "ground_type", ["", "indoor_turf", "outdoor_turf"]],
              ["bookingMode", "booking_mode", ["request", "instant"]],
            ] as const).map(([key, label, options]) => (
              <label key={key} className="space-y-1 text-sm">{t(label)}
                <select name={key} className={inputClass} value={values[key]}
                  onChange={(event) => setValues({ ...values, [key]: event.target.value })}>
                  {options.map((option) => <option key={option} value={option}>{t(`option.${option || "unspecified"}`)}</option>)}
                </select>
              </label>
            ))}
          </div>
          <p className="text-xs text-text-secondary">{t("manual_location")}</p>
          <label className="block space-y-1 text-sm">{t("description")}
            <textarea name="description" rows={3} maxLength={3000} className={inputClass} value={values.description}
              onChange={(event) => setValues({ ...values, description: event.target.value })} />
          </label>
          <TaxonomyChoices name="sports" options={data.sports} initial={facility?.sports ?? []} />
          <TaxonomyChoices name="amenities" options={data.amenities} initial={facility?.amenities ?? []} />
          {!data.sports.length && <p role="status">{t("taxonomy_unavailable")}</p>}
          <button type="submit" className={saveClass} disabled={!data.sports.length}>
            {t(pending ? "saving" : facility ? "save_edit" : "submit")}
          </button>
        </fieldset>
        {!pending && result.status !== "idle" && (
          <p role={result.status === "saved" ? "status" : "alert"} className="text-sm">
            {t(result.status === "saved" ? (facility ? "saved_edit" : "saved_new") : result.status)}
          </p>
        )}
      </form>
      {savedNew && <button type="button" className={saveClass} onClick={startNew}>{t("create_title")}</button>}
      <ImageUploadField label={t("image_preview")} helperText={t("image_local")}
        selectLabel={t("select_images")} removeLabel={t("remove_image")}
        images={images} onChange={setImages} />
    </div>
  );
}

export function OwnerFacilitiesPanel({ data, initialFacilityId, onlyNew = false }: { data: OwnerFacilityData | null; initialFacilityId?: string; onlyNew?: boolean }) {
  const t = useTranslations("owner.facilities");
  const [selection, setSelection] = useState(onlyNew ? "" : initialFacilityId ?? "");
  const [newForm, setNewForm] = useState(0);
  const facility = data?.facilities.find((row) => row.id === selection);

  function startNew() {
    setSelection("");
    setNewForm((current) => current + 1);
  }

  return (
    <section id="manage-facilities" className="space-y-4 rounded-md border border-border-subtle bg-bg-surface p-5">
      <h2 className="text-h2 text-text-primary">{t("heading")}</h2>
      {data === null ? <p role="status">{t("unavailable")}</p> : (
        <>
          {!onlyNew && data.facilities.length > 0 && (
            <label className="block max-w-lg space-y-1 text-sm">{t("select_facility")}
              <select className={inputClass} value={facility?.id ?? ""} onChange={(event) => setSelection(event.target.value)}>
                <option value="">{t("create_title")}</option>
                {data.facilities.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name} ({t(`status.${row.verification_status}`)})
                  </option>
                ))}
              </select>
            </label>
          )}
          {facility && <p className="text-sm text-text-secondary">{t(`status.${facility.verification_status}`)}</p>}
          <FacilityForm key={facility?.id ?? newForm} data={data} facility={facility} startNew={startNew} />
        </>
      )}
    </section>
  );
}
