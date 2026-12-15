import { cache } from "react";
import { isFixtureMode } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidCoordinates, type MapMarker } from "@/components/map/types";
import type { FacilityDetailData, FacilitySummary } from "@/lib/data/contracts";
import { mockFacilityService } from "./facility.service";

const catalogColumns = "id,slug,name,area,district,division,facility_type,ground_type,verification_status,sports,amenities,image_paths,slot_prices,description,display_address,iana_timezone,business_phone,business_email,booking_mode,cancellation_policy,expected_opening_date";

interface CatalogRow {
  id: string;
  slug: string;
  name: string;
  area: string;
  district: string;
  division: string;
  facility_type: FacilityDetailData["verifiedType"];
  ground_type: FacilityDetailData["groundType"] | null;
  verification_status: "active" | "under_construction";
  sports: string[];
  amenities: string[];
  image_paths: string[];
  slot_prices: FacilityDetailData["priceInfo"];
  description: string;
  display_address: string;
  iana_timezone: string;
  business_phone: string | null;
  business_email: string | null;
  booking_mode: FacilityDetailData["bookingMode"];
  cancellation_policy: string | null;
  expected_opening_date: string | null;
}

interface VerifiedPin { id: string; lat: number; lng: number }

function isPublic(row: CatalogRow) {
  return row.verification_status === "active" || row.verification_status === "under_construction";
}

async function getVerifiedPins(client: NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>, ids: string[]) {
  const pins = new Map<string, VerifiedPin>();
  if (!ids.length) return { pins, unavailable: false };
  try {
    const result = await client.rpc("list_verified_facility_pins", { p_facility_ids: ids })
      .overrideTypes<VerifiedPin[], { merge: false }>();
    if (result.error || !Array.isArray(result.data)) return { pins, unavailable: true };
    const requested = new Set(ids);
    for (const row of result.data) {
      if (row && requested.has(row.id) && isValidCoordinates(row)) pins.set(row.id, row);
    }
    return { pins, unavailable: false };
  } catch {
    return { pins, unavailable: true };
  }
}

function toDetail(row: CatalogRow, pin?: VerifiedPin, mapPinUnavailable = false): FacilityDetailData {
  return {
    facilityId: row.id,
    slug: row.slug,
    name: row.name,
    ownerId: null,
    verifiedType: row.facility_type,
    groundType: row.ground_type ?? undefined,
    verificationStatus: row.verification_status,
    sports: row.sports,
    amenities: row.amenities,
    description: row.description,
    location: {
      area: row.area,
      district: row.district,
      division: row.division,
      lat: pin?.lat ?? Number.NaN,
      lng: pin?.lng ?? Number.NaN,
      displayAddress: row.display_address,
      timeZone: row.iana_timezone,
    },
    mapPinUnavailable,
    priceInfo: row.slot_prices,
    openingHours: [],
    contact: {
      phone: row.business_phone ?? undefined,
      email: row.business_email ?? undefined,
    },
    images: row.image_paths.filter((path) => path.startsWith("https://")),
    ratingAvg: null,
    reviewCount: 0,
    promotions: [],
    bookingMode: row.booking_mode,
    cancellationPolicySummary: row.cancellation_policy ?? undefined,
    expectedOpeningDate: row.expected_opening_date,
  };
}

function toSummary(facility: FacilityDetailData): FacilitySummary {
  return {
    facilityId: facility.facilityId,
    slug: facility.slug,
    name: facility.name,
    ownerId: facility.ownerId,
    area: facility.location.area,
    district: facility.location.district,
    division: facility.location.division,
    sports: facility.sports,
    amenities: facility.amenities,
    verifiedType: facility.verifiedType,
    groundType: facility.groundType,
    verificationStatus: facility.verificationStatus,
    ratingAvg: facility.ratingAvg,
    priceFrom: facility.priceInfo.length ? Math.min(...facility.priceInfo.map((price) => price.pricePerSlot)) : null,
    currency: "BDT",
    imageUrl: facility.images[0] ?? null,
    displayAddress: facility.location.displayAddress,
    businessPhone: facility.contact.phone ?? null,
    verifiedCoordinates: isValidCoordinates(facility.location) ? {lat:facility.location.lat,lng:facility.location.lng} : undefined,
  };
}

function toMarker(facility: FacilityDetailData): MapMarker | null {
  const { lat, lng, area, district } = facility.location;
  const coordinates = { lat, lng };
  return isValidCoordinates(coordinates) ? {
    id: facility.facilityId,
    title: facility.name,
    subtitle: [area, district].filter(Boolean).join(", "),
    coordinates,
    facilityType: facility.verifiedType,
  } : null;
}

export const getPublicFacilityBySlug = cache(async (slug: string) => {
  const client = await createSupabaseServerClient();
  if (!client) {
    if (isFixtureMode()) return mockFacilityService.getFacilityBySlug(slug);
    throw new Error("Public facility catalog unavailable");
  }
  const { data, error } = await client.from("facility_catalog").select(catalogColumns).eq("slug", slug).maybeSingle();
  if (error) throw new Error("Public facility catalog unavailable");
  if (!data) return null;
  const row = data as CatalogRow;
  if (!isPublic(row)) return null;
  const { pins, unavailable } = await getVerifiedPins(client, [row.id]);
  return toDetail(row, pins.get(row.id), unavailable);
});

export async function getPublicFacilityCatalog(featuredLimit?: number) {
  const client = await createSupabaseServerClient();
  if (!client) {
    if (!isFixtureMode()) throw new Error("Public facility catalog unavailable");
    const { facilities } = await mockFacilityService.discoverFacilities({});
    const details = await Promise.all(facilities.map(({ slug }) => mockFacilityService.getFacilityBySlug(slug)));
    const markers = details.flatMap((facility) => {
      const marker = facility && toMarker(facility);
      return marker ? [marker] : [];
    });
    return { facilities, markers, useFixtureStore: true, mapPinsUnavailable: false };
  }

  const facilities: FacilitySummary[] = [];
  const markers: MapMarker[] = [];
  let mapPinsUnavailable = false;
  const pageSize = featuredLimit ?? 500;
  for (let offset = 0; ; offset += pageSize) {
    const query = client.from("facility_catalog").select(catalogColumns);
    const { data, error } = await (featuredLimit ? query.eq("verification_status", "active") : query)
      .order(featuredLimit ? "name" : "id").range(offset, offset + pageSize - 1);
    if (error || !Array.isArray(data)) throw new Error("Public facility catalog unavailable");
    const rows = (data as CatalogRow[]).filter(isPublic);
    const { pins, unavailable } = await getVerifiedPins(client, featuredLimit ? [] : rows.map((row) => row.id));
    mapPinsUnavailable ||= unavailable;
    for (const row of rows) {
      const detail = toDetail(row, pins.get(row.id), unavailable);
      facilities.push(toSummary(detail));
      const marker = toMarker(detail);
      if (marker) markers.push(marker);
    }
    if (featuredLimit || data.length < pageSize) break;
  }
  return { facilities, markers, useFixtureStore: false, mapPinsUnavailable };
}
