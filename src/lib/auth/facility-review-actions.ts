"use server";

import { revalidatePath } from "next/cache";
import { applyAdminOperation } from "./admin-operations";
import { readAccountSession } from "./account-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function reviewFacility(
  _previous: "idle" | "saved" | "error",
  form: FormData,
): Promise<"idle" | "saved" | "error"> {
  if (!(form instanceof FormData)) return "error";
  const targetId = form.get("facilityId");
  const state = form.get("state");
  if (typeof targetId !== "string" || (state !== "active" && state !== "suspended")) return "error";

  try {
    const saved = await applyAdminOperation({ operation: "facility_status", targetId, state });
    if (!saved) return "error";
  } catch {
    return "error";
  }
  revalidatePath("/[locale]", "layout");
  return "saved";
}

export async function reviewFacilityMapPin(
  targetId: string, revision: string, _previous: "idle" | "saved" | "error" | "conflict", form: FormData,
): Promise<"saved" | "error" | "conflict"> {
  const source = form.get("source");
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(targetId)
    || !/^[0-9a-f]{32}$/.test(revision) || typeof source !== "string" || source.length > 500
    || !/^https:\/\/[A-Za-z0-9][A-Za-z0-9.-]+(?:\/[A-Za-z0-9._~/%+,-]*)?$/.test(source)) return "error";
  const latitude = form.get("latitude"), longitude = form.get("longitude");
  const hasCoordinates = latitude !== null || longitude !== null;
  const lat = Number(latitude), lng = Number(longitude);
  if (hasCoordinates && (typeof latitude !== "string" || typeof longitude !== "string" || !latitude.trim() || !longitude.trim()
    || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0))) return "error";
  const client = await createSupabaseServerClient();
  if (!client) return "error";
  const session = await readAccountSession(client);
  if (!session.isAuthenticated || session.isMockSession || session.role !== "super_admin") return "error";
  const { data, error } = await client.rpc("verify_facility_map_pin", {
    p_facility_id: targetId, p_revision: revision, p_source_url: source,
    ...(hasCoordinates ? { p_lat: lat, p_lng: lng } : {}),
  });
  if (error) return "error";
  if (data === false) {
    revalidatePath("/[locale]/admin/dashboard", "page");
    return "conflict";
  }
  if (data !== true) return "error";
  revalidatePath("/[locale]", "layout");
  return "saved";
}
