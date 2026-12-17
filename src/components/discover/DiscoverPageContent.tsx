"use client";

import * as React from "react";
import Link from "next/link";

import enDiscover from "../../../messages/en/discover.json";
import bnDiscover from "../../../messages/bn/discover.json";

import type { AppLocale } from "@/lib/i18n/config";
import { FACILITY_DISCOVERY_SPORTS } from "@/lib/data/contracts/facility";
import type {
  DiscoverFilters,
  FacilitySummary,
  GroundType,
} from "@/lib/data/contracts";
import { useOptionalPlatformStore } from "@/lib/data/PlatformStoreContext";
import {
  BANGLADESH_DIVISIONS, findDivisionBySlugOrName, findDistrictBySlugOrName, getDistrictAreas,
} from "@/lib/data/bangladesh-locations";
import { parseDiscoverPriceRange } from "@/lib/data/discover-price-range";
import { rankFacilities } from "@/lib/data/facility-ranking";
import { formatBdtFromPaisa } from "@/lib/i18n/formatters";
import { DiscoverFilterPanel } from "./DiscoverFilterPanel";
import { facilityLocationHref } from "@/lib/data/facility-location";
import { isValidCoordinates, type MapMarker } from "@/components/map/types";

interface DiscoverPageContentProps {
  facilities: FacilitySummary[];
  markers: MapMarker[];
  locale: AppLocale;
  initialFilters?: DiscoverFilters;
  useFixtureStore?: boolean;
  mapPinsUnavailable?: boolean;
  pendingFacilities?: FacilitySummary[];
  pendingPreviewsUnavailable?: boolean;
}

const EMPTY_PENDING_FACILITIES: FacilitySummary[] = [];

export function DiscoverPageContent({
  facilities: propFacilities,
  markers: propMarkers,
  locale,
  initialFilters,
  useFixtureStore = true,
  pendingFacilities = EMPTY_PENDING_FACILITIES,
  pendingPreviewsUnavailable = false,
}: DiscoverPageContentProps) {
  const fixtureStore = useOptionalPlatformStore();
  const store = useFixtureStore ? fixtureStore : null;
  const isBangla = locale === "bn";
  const msg = isBangla ? bnDiscover : enDiscover;

  // Merge SSR facilities with publicly approved live store additions only
  const facilities = React.useMemo(() => {
    const isPubliclyDiscoverable = (f: FacilitySummary) =>
      f.verificationStatus === "active" ||
      f.verificationStatus === "under_construction";

    if (!store) return [...propFacilities.filter(isPubliclyDiscoverable), ...pendingFacilities.filter((facility) => facility.verificationStatus === "pending_verification")];
    const byId = new Map<string, FacilitySummary>();
    for (const f of propFacilities) {
      if (isPubliclyDiscoverable(f)) byId.set(f.facilityId, f);
    }
    for (const f of store.facilitySummaries) {
      if (isPubliclyDiscoverable(f) && !byId.has(f.facilityId)) {
        byId.set(f.facilityId, f);
      }
    }
    return Array.from(byId.values());
  }, [propFacilities, store, pendingFacilities]);

  const markers = React.useMemo(() => {
    const visibleFacilityIds = new Set(facilities.filter((f) => f.verificationStatus !== "pending_verification").map((f) => f.facilityId));
    if (!store) return propMarkers.filter((m) => visibleFacilityIds.has(m.id));
    const byId = new Map<string, MapMarker>();
    for (const m of propMarkers) {
      if (visibleFacilityIds.has(m.id)) byId.set(m.id, m);
    }
    for (const detail of store.facilities) {
      if (
        visibleFacilityIds.has(detail.facilityId) &&
        !byId.has(detail.facilityId) &&
        isValidCoordinates({ lat: detail.location.lat, lng: detail.location.lng })
      ) {
        byId.set(detail.facilityId, {
          id: detail.facilityId,
          title: detail.name,
          subtitle: `${detail.location.area}, ${detail.location.district}`,
          coordinates: { lat: detail.location.lat, lng: detail.location.lng },
          facilityType: detail.verifiedType,
        });
      }
    }
    return Array.from(byId.values());
  }, [propMarkers, store, facilities]);

  const [search, setSearch] = React.useState(initialFilters?.search ?? "");
  const [restrictMatches, setRestrictMatches] = React.useState(Boolean(initialFilters && Object.values(initialFilters).some((value) => value !== undefined && value !== "")));
  const [sport, setSport] = React.useState(initialFilters?.sport ?? "");
  const [division, setDivision] = React.useState(initialFilters?.division ?? "");
  const [district, setDistrict] = React.useState(initialFilters?.district ?? "");
  const [areaQuery, setAreaQuery] = React.useState(initialFilters?.area ?? "");
  const [groundType, setGroundType] = React.useState<string>(
    initialFilters?.groundType ?? "",
  );
  const [facilityType, setFacilityType] = React.useState<string>(
    initialFilters?.facilityType ?? "",
  );
  const [priceText, setPriceText] = React.useState(() =>
    initialFilters?.priceMax === undefined ? "" :
      (initialFilters.priceMin ?? 0) / 100 + " - " + initialFilters.priceMax / 100,
  );
  const [priceEdited, setPriceEdited] = React.useState(false);
  const priceRange = parseDiscoverPriceRange(priceText);
  const priceMin = priceRange.kind === "valid" ? priceRange.min : !priceEdited ? initialFilters?.priceMin : undefined;
  const priceMax = priceRange.kind === "valid" ? priceRange.max : !priceEdited ? initialFilters?.priceMax : undefined;
  const [minRating, setMinRating] = React.useState(
    initialFilters?.ratingMin ? String(initialFilters.ratingMin) : "",
  );
  const [selectedAmenities, setSelectedAmenities] = React.useState<string[]>(
    initialFilters?.amenities ?? [],
  );
  const hasActiveFilters = Boolean(
    search.trim() || sport || division || district || areaQuery.trim() ||
    groundType || facilityType || priceMin !== undefined || priceMax !== undefined ||
    minRating || selectedAmenities.length,
  );
  const selectedDivision = findDivisionBySlugOrName(division);
  const selectedDistrict = findDistrictBySlugOrName(district, division);
  const districtAreas = getDistrictAreas(selectedDistrict);
  const knownAreaOptions = districtAreas.map((area) => ({
    value: area.en, label: isBangla ? area.bn : area.en,
  }));
  const areaOptions = [...knownAreaOptions, ...Array.from(new Set(facilities
    .filter((facility) => selectedDistrict && facility.district.toLowerCase() === selectedDistrict.en.toLowerCase())
    .map((facility) => facility.area).filter(Boolean)))
    .filter((area) => !knownAreaOptions.some((option) => option.value.toLowerCase() === area.toLowerCase()))
    .map((area) => ({ value: area, label: area }))].sort((a, b) => a.value.localeCompare(b.value));
  const divisions = BANGLADESH_DIVISIONS.map((entry) => ({
    value: entry.en, label: isBangla ? entry.bn : entry.en,
  }));
  const districts = (selectedDivision?.districts ?? BANGLADESH_DIVISIONS.flatMap((entry) => entry.districts))
    .map((entry) => ({ value: entry.en, label: isBangla ? entry.bn : entry.en }))
    .sort((a, b) => a.value.localeCompare(b.value));
  const activeArea = districtAreas.find((area) =>
    [area.en.toLowerCase(), area.slug, area.bn].includes(areaQuery.trim().toLowerCase())
  )?.en ?? areaQuery;

  const amenities = React.useMemo(
    () =>
      [...new Set(facilities.flatMap((facility) => facility.amenities))].sort(),
    [facilities],
  );

  const rankedFacilities = React.useMemo(() => rankFacilities(facilities, {
    sport, division, district, area: activeArea, groundType: groundType as GroundType || undefined,
    facilityType: facilityType as DiscoverFilters["facilityType"] || undefined,
    priceMin, priceMax, ratingMin: minRating === "" ? undefined : Number(minRating), amenities: selectedAmenities,
  }), [facilities, sport, division, district, activeArea, groundType, facilityType, priceMin, priceMax, minRating, selectedAmenities]);
  const ranksById = new Map(rankedFacilities.map((entry) => [entry.facility.facilityId, entry]));
  const filteredFacilities = React.useMemo(() => {
    const searchTerm = search.trim().toLowerCase();
    const areaTerm = activeArea.trim().toLowerCase();

    return rankedFacilities.map((entry) => entry.facility).filter((facility) => {
      if (
        searchTerm &&
        ![
          facility.name,
          facility.area,
          facility.district,
          facility.division,
          ...facility.sports,
          ...facility.amenities,
        ].some((value) => value.toLowerCase().includes(searchTerm))
      ) {
        return false;
      }

      if (!restrictMatches) return true;

      if (
        sport &&
        !facility.sports.some(
          (item) => item.toLowerCase() === sport.toLowerCase(),
        )
      ) {
        return false;
      }

      if (
        division &&
        facility.division.toLowerCase() !== division.toLowerCase()
      ) {
        return false;
      }

      if (
        district &&
        facility.district.toLowerCase() !== district.toLowerCase()
      ) {
        return false;
      }

      if (
        areaTerm &&
        !facility.area.toLowerCase().includes(areaTerm)
      ) {
        return false;
      }

      if (
        groundType &&
        facility.groundType !== (groundType as GroundType)
      ) {
        return false;
      }

      if (facilityType && facility.verifiedType !== facilityType) {
        return false;
      }

      if (
        (priceMin !== undefined || priceMax !== undefined) &&
        (facility.priceFrom === null ||
          (priceMin !== undefined && facility.priceFrom < priceMin) ||
          (priceMax !== undefined && facility.priceFrom > priceMax))
      ) {
        return false;
      }

      if (
        minRating !== "" &&
        (facility.ratingAvg === null ||
          facility.ratingAvg < Number(minRating))
      ) {
        return false;
      }

      if (
        selectedAmenities.length > 0 &&
        !selectedAmenities.every((amenity) =>
          facility.amenities.some(
            (item) => item.toLowerCase() === amenity.toLowerCase(),
          ),
        )
      ) {
        return false;
      }

      return true;
    });
  }, [
    rankedFacilities,
    restrictMatches,
    search,
    sport,
    division,
    district,
    activeArea,
    groundType,
    facilityType,
    priceMin,
    priceMax,
    minRating,
    selectedAmenities,
  ]);

  // Verified coordinates, when recorded, for each listed facility's Location link.
  const visibleMarkers = React.useMemo(
    () =>
      filteredFacilities.flatMap((facility) => {
        const marker = markers.find(
          (item) => item.id === facility.facilityId,
        );
        if (marker) return [marker];
        return isValidCoordinates(facility.verifiedCoordinates) ? [{id:facility.facilityId,title:facility.name,subtitle:facility.displayAddress,coordinates:facility.verifiedCoordinates,facilityType:facility.verifiedType}] : [];
      }),
    [filteredFacilities, markers],
  );

  function toggleAmenity(amenity: string) {
    setSelectedAmenities((current) =>
      current.includes(amenity)
        ? current.filter((item) => item !== amenity)
        : [...current, amenity],
    );
  }

  function resetFilters() {
    setSearch("");
    setSport("");
    setDivision("");
    setDistrict("");
    setAreaQuery("");
    setGroundType("");
    setFacilityType("");
    setPriceText("");
    setPriceEdited(true);
    setMinRating("");
    setSelectedAmenities([]);
  }

  function formatPrice(price: number | null) {
    if (price === null) {
      return msg.results.price_unavailable;
    }
    return formatBdtFromPaisa(price, locale);
  }

  return (
    <section className="space-y-6">
      {pendingPreviewsUnavailable && <p role="status" className="rounded-lg border border-status-warning-border bg-status-warning-bg p-4 text-sm text-status-warning-text">{msg.pending.unavailable}</p>}


      {/* Search */}
      <div className="rounded-md border border-border-subtle bg-bg-surface p-4">
        <label
          htmlFor="facility-search"
          className="mb-2 block text-sm font-medium text-text-primary"
        >
          {msg.filter.search_label}
        </label>

        <input
          id="facility-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={msg.filter.search_placeholder}
          className="min-h-[44px] w-full rounded-sm border border-border-strong bg-bg-surface px-4 py-2 text-sm outline-none focus:border-brand-primary"
        />
      </div>

      {/* Filters */}
      <DiscoverFilterPanel labels={msg.filter} onReset={resetFilters}>
        <p className="mb-3 text-sm text-text-secondary">{msg.ranking.explanation}</p>
        <label className="mb-4 flex min-h-11 items-center gap-3 text-sm text-text-primary">
          <input type="checkbox" checked={restrictMatches} onChange={(event) => setRestrictMatches(event.target.checked)} />
          {msg.ranking.restrict}
        </label>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FilterSelect
            id="discover-sport"
            label={msg.filter.sport}
            value={sport}
            onChange={setSport}
            options={FACILITY_DISCOVERY_SPORTS.map((s) => ({
              value: s,
              label: msg.sports[s],
            }))}
            placeholder={msg.filter.all_sports}
          />

          <FilterSelect
            id="discover-division"
            label={msg.filter.division}
            value={selectedDivision?.en ?? ""}
            onChange={(value) => {
              setDivision(value);
              setDistrict("");
              setAreaQuery("");
            }}
            options={divisions}
            placeholder={msg.filter.all_divisions}
          />

          <FilterSelect
            id="discover-district"
            label={msg.filter.district}
            value={selectedDistrict?.en ?? ""}
            onChange={(value) => { setDistrict(value); setAreaQuery(""); }}
            options={districts}
            placeholder={msg.filter.all_districts}
          />

          <FilterSelect
            id="discover-area"
            label={msg.filter.area}
            value={activeArea}
            onChange={setAreaQuery}
            disabled={areaOptions.length === 0}
            options={areaOptions}
            placeholder={!selectedDistrict ? msg.filter.select_district : !areaOptions.length
              ? msg.filter.no_verified_areas : msg.filter.all_areas}
          />

          <FilterSelect
            id="discover-ground-type"
            label={msg.filter.ground_type}
            value={groundType}
            onChange={setGroundType}
            options={[
              { value: "indoor_turf", label: msg.types.indoor_turf },
              { value: "outdoor_turf", label: msg.types.outdoor_turf },
            ]}
            placeholder={msg.filter.all_ground_types}
          />

          <div>
            <label htmlFor="discover-price" className="mb-2 block text-sm font-medium text-text-primary">
              {msg.filter.price_range}
            </label>
            <input
              id="discover-price"
              type="text"
              value={priceText}
              onChange={(event) => { setPriceEdited(true); setPriceText(event.target.value); }}
              aria-invalid={priceRange.kind === "invalid"}
              aria-describedby="discover-price-hint"
              placeholder={msg.filter.price_example}
              className="min-h-[44px] w-full rounded-sm border border-border-strong bg-bg-surface px-3 text-sm"
            />
            <p id="discover-price-hint" aria-live="polite" className="mt-1 text-xs text-text-secondary">
              {priceRange.kind === "invalid" ? msg.filter.price_invalid : msg.filter.price_hint}
            </p>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label
                htmlFor="rating-filter"
                className="text-sm font-medium text-text-primary"
              >
                {msg.filter.rating}
              </label>

              <span className="text-sm font-semibold text-brand-primary tabular-nums">
                {minRating === ""
                  ? msg.filter.any_rating
                  : `${Number(minRating).toFixed(1)}+ ★`}
              </span>
            </div>

            <input
              id="rating-filter"
              type="range"
              min="0"
              max="5"
              step="0.5"
              value={minRating === "" ? 0 : Number(minRating)}
              onChange={(event) =>
                setMinRating(
                  event.target.value === "0" ? "" : event.target.value,
                )
              }
              className="w-full cursor-pointer accent-[#174C3C]"
            />

            <div className="flex justify-between text-xs text-text-secondary">
              <span>0 ★</span>
              <span>2.5 ★</span>
              <span>5 ★</span>
            </div>
          </div>
        </div>

        {amenities.length > 0 && (
          <div className="mt-5">
            <p className="mb-3 text-sm font-medium text-text-primary">
              {msg.filter.amenities}
            </p>

            <div className="flex flex-wrap gap-2">
              {amenities.map((amenity) => {
                const selected = selectedAmenities.includes(amenity);

                return (
                  <button
                    key={amenity}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleAmenity(amenity)}
                    className={`min-h-[36px] rounded-full border px-3 py-1 text-sm transition ${
                      selected
                        ? "border-brand-primary bg-brand-primary text-white"
                        : "border-border-strong bg-bg-surface text-text-primary hover:border-brand-primary"
                    }`}
                  >
                    {amenity}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </DiscoverFilterPanel>

      <div>
        <h2 className="text-lg font-semibold text-text-primary">
          {msg.results.heading}
        </h2>

        {hasActiveFilters && (
        <p role="status" className="mt-1 text-sm text-text-secondary">
          {isBangla
            ? `${filteredFacilities.length}টি ফ্যাসিলিটি পাওয়া গেছে`
            : `${filteredFacilities.length} ${
                filteredFacilities.length === 1
                  ? "facility found"
                  : "facilities found"
              }`}
        </p>
        )}
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
          {filteredFacilities.length === 0 ? (
            <div className="rounded-md border border-border-subtle bg-bg-surface p-10 text-center">
              <h3 className="text-base font-semibold text-text-primary">
                {msg.empty.title}
              </h3>
              <p className="mt-2 text-sm text-text-secondary">
                {msg.empty.message}
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 inline-flex min-h-[44px] items-center rounded-sm bg-brand-primary px-5 text-sm font-medium text-white hover:bg-brand-primary-hover"
              >
                {msg.filter.clear_all}
              </button>
            </div>
          ) : (
            filteredFacilities.map((facility) => {
              const marker = visibleMarkers.find((item) => item.id === facility.facilityId);
              const locationHref = facilityLocationHref(facility, marker?.coordinates);
              return (
              <article
                key={facility.facilityId}
                className="overflow-hidden rounded-md border border-border-subtle bg-bg-surface"
              >
                <div className="flex flex-col sm:flex-row">
                  <div className="flex h-36 w-full shrink-0 items-center justify-center bg-[#1D2D27] px-4 text-center text-xs font-semibold text-[#D2DCD6] sm:h-auto sm:w-40">
                    {facility.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={facility.imageUrl}
                        alt={facility.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span>{msg.results.no_image}</span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        {facility.verificationStatus === "pending_verification" && <span className="rounded-full bg-status-warning-bg px-3 py-1 text-sm font-semibold text-status-warning-text">{msg.pending.badge}</span>}
                        <span className="rounded-xs bg-brand-primary-subtle px-2 py-0.5 text-xs font-medium text-brand-primary">
                          {msg.types[facility.verifiedType]}
                        </span>
                        {facility.groundType && (
                          <span className="rounded-xs bg-bg-surface-muted px-2 py-0.5 text-xs font-medium text-text-secondary">
                            {msg.types[facility.groundType]}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-2 text-base font-semibold text-text-primary">
                        <Link href={`/${locale}/facilities/${encodeURIComponent(facility.slug)}`} className="hover:underline">{facility.name}</Link>
                      </h3>
                      <p className="mt-1 text-sm font-medium text-brand-primary">
                        {msg.ranking.position} {ranksById.get(facility.facilityId)?.rank}
                        {Boolean(ranksById.get(facility.facilityId)?.total) && ` · ${ranksById.get(facility.facilityId)?.matched}/${ranksById.get(facility.facilityId)?.total} ${msg.ranking.matches}`}
                      </p>

                      <p className="mt-1 text-sm text-text-secondary">
                        {facility.area}, {facility.district}, {facility.division}
                      </p>

                      <p className="mt-2 text-xs font-medium text-text-secondary">
                        {facility.sports.join(" · ")}
                      </p>

                      {facility.amenities.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {facility.amenities.slice(0, 3).map((amenity) => (
                            <span
                              key={amenity}
                              className="rounded-xs bg-bg-surface-muted px-2 py-0.5 text-xs text-text-secondary"
                            >
                              {amenity}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3">
                      <span className="font-semibold text-brand-primary tabular-nums">
                        {formatPrice(facility.priceFrom)}
                      </span>

                      <span className="text-sm text-text-secondary tabular-nums">
                        {facility.ratingAvg !== null
                          ? `★ ${facility.ratingAvg.toFixed(1)}`
                          : msg.results.not_rated}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link
                        href={`/${locale}/facilities/${encodeURIComponent(facility.slug)}`}
                        className="inline-flex min-h-[40px] items-center justify-center rounded-sm bg-brand-primary px-2.5 text-center text-xs font-semibold text-white no-underline transition hover:bg-brand-primary-hover sm:text-sm"
                      >
                        {msg.results.view_details}
                      </Link>
                      {facility.verificationStatus === "pending_verification" && <p className="w-full text-sm text-text-secondary">{msg.pending.booking_reason}</p>}

                      <a
                        href={locationHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[40px] items-center justify-center rounded-sm border border-brand-primary px-2.5 text-center text-xs font-medium text-brand-primary no-underline transition hover:bg-brand-primary-subtle sm:text-sm"
                      >
                        {msg.results.show_on_map}
                      </a>
                    </div>
                  </div>
                </div>
              </article>
              );
            })
          )}
      </div>
    </section>
  );
}

interface FilterSelectProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder: string;
  disabled?: boolean;
}

function FilterSelect({
  id,
  label,
  value,
  onChange,
  options,
  placeholder,
  disabled,
}: FilterSelectProps) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-2 block text-sm font-medium text-text-primary"
      >
        {label}
      </label>

      <select
        id={id}
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-[44px] w-full rounded-sm border border-border-strong bg-bg-surface px-3 text-sm outline-none focus:border-brand-primary"
      >
        <option value="">{placeholder}</option>

        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
