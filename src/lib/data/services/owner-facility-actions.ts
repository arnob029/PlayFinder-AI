"use server";

import { revalidatePath } from "next/cache";
import { readAccountSession } from "@/lib/auth/account-session";
import { findDistrictBySlugOrName, findDivisionBySlugOrName, getDistrictAreas } from "@/lib/data/bangladesh-locations";
import type { OwnerFacilityFields } from "@/lib/data/contracts/owner-facility";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type SaveResult =
  | { status: "idle" | "invalid" | "denied" | "unavailable" }
  | { status: "saved"; id: string };

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function parseFacility(form: FormData): { id: string | null; fields: OwnerFacilityFields } | null {
  function text(name: string) {
    const value = form.get(name);
    return typeof value === "string" ? value.trim() : "";
  }

  function coordinate(name: string) {
    const value = text(name).replace(/[\u09e6-\u09ef]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6));
    return value ? (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(value) ? Number(value) : NaN) : null;
  }

  function taxonomy(name: string, max: number) {
    const values = form.getAll(name);
    return values.length <= max && values.every((value) => typeof value === "string" && value.length > 0 && value.length <= 100)
      ? [...new Set(values)] as string[] : null;
  }

  const id = text("facilityId") || null;
  const name = text("name");
  const description = text("description");
  const facilityType = text("facilityType");
  const groundType = text("groundType") || null;
  const bookingMode = text("bookingMode");
  const division = findDivisionBySlugOrName(text("division"));
  const district = division && findDistrictBySlugOrName(text("district"), division.slug);
  const area = getDistrictAreas(district).find((item) => item.slug === text("area"));
  const address = text("address");
  const phone = text("phone") || null;
  const email = text("email") || null;
  const latitude = coordinate("latitude");
  const longitude = coordinate("longitude");
  const sports = taxonomy("sports", 25);
  const amenities = taxonomy("amenities", 50);
  if ((id && !uuid.test(id)) || !name || name.length > 120 || description.length > 3000 ||
      (facilityType !== "commercial_turf" && facilityType !== "public_playground" && facilityType !== "other") ||
      (groundType !== null && groundType !== "indoor_turf" && groundType !== "outdoor_turf") ||
      (bookingMode !== "request" && bookingMode !== "instant") ||
      !division || !district || !area || !address || address.length > 300 ||
      (phone && !/^\+?[0-9 ()-]{7,24}$/.test(phone)) ||
      (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) ||
      ((latitude === null) !== (longitude === null)) ||
      (latitude !== null && (!Number.isFinite(latitude) || Math.abs(latitude) > 90)) ||
      (longitude !== null && (!Number.isFinite(longitude) || Math.abs(longitude) > 180)) ||
      !sports?.length || !amenities) return null;

  return {
    id,
    fields: {
      name, description, facility_type: facilityType, ground_type: groundType, booking_mode: bookingMode,
      division: division.en, district: district.en, area: area.en, display_address: address,
      business_phone: phone, business_email: email, latitude, longitude, sports, amenities,
    },
  };
}

export async function saveOwnerFacility(_previous: SaveResult, form: FormData): Promise<SaveResult> {
  if (!(form instanceof FormData)) return { status: "invalid" };
  const input = parseFacility(form);
  if (!input) return { status: "invalid" };
  let id: string;
  try {
    const client = await createSupabaseServerClient();
    if (!client) return { status: "unavailable" };
    const session = await readAccountSession(client);
    if (session.failure === "unavailable") return { status: "unavailable" };
    if (!session.isAuthenticated || session.role !== "owner") return { status: "denied" };
    const { data, error } = await client.rpc("save_owned_facility", {
      p_facility_id: input.id,
      p_details: input.fields,
    });
    if (error?.code === "42501") return { status: "denied" };
    if (error?.code === "22023" || error?.code === "22P02") return { status: "invalid" };
    if (error || typeof data !== "string" || !uuid.test(data)) return { status: "unavailable" };
    id = data;
  } catch {
    return { status: "unavailable" };
  }
  revalidatePath("/[locale]", "layout");
  return { status: "saved", id };
}
