"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { BookingRecord, BookingSlot } from "@/lib/data/contracts";
import { revalidatePath } from "next/cache";
import { readAccountSession } from "@/lib/auth/account-session";

const uuidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
type Reservation = Pick<BookingRecord, "bookingId" | "status">;

export async function listPublishedSlots(
  facilityId: string, date: string, durationMin: number,
): Promise<BookingSlot[] | null> {
  if (!uuidPattern.test(facilityId) || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isInteger(durationMin) || durationMin < 15 || durationMin > 480) return null;
  const client = await createSupabaseServerClient();
  if (!client) return null;
  const { data, error } = await client.rpc("list_bookable_slots", {
    p_facility_id: facilityId,
    p_date: date,
    p_duration_min: durationMin,
  });
  if (error || !Array.isArray(data) || !data.every((row) => row && uuidPattern.test(row.slot_id) &&
      typeof row.start_time === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(row.start_time) &&
      typeof row.end_time === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(row.end_time) &&
      Number.isSafeInteger(row.price_paisa) && row.price_paisa >= 0 &&
      ["available", "booked", "blocked", "expired"].includes(row.slot_status))) return null;
  return data.map((row) => ({
    slotId: row.slot_id, date, startTime: row.start_time, endTime: row.end_time,
    pricePerSlot: row.price_paisa, currency: "BDT", durationMin, status: row.slot_status,
  }));
}

export async function reservePublishedSlot(slotId: string, notes: string): Promise<Reservation | null> {
  if (!uuidPattern.test(slotId) || typeof notes !== "string" || notes.length > 500) return null;
  const client = await createSupabaseServerClient();
  if (!client || (await readAccountSession(client)).role !== "player") return null;
  const { data, error } = await client.rpc("reserve_published_slot_summary", {
    p_slot_id: slotId, p_notes: notes.trim() || null,
  });
  if (error || !data || typeof data.id !== "string" || !uuidPattern.test(data.id) ||
      !["Pending", "Confirmed"].includes(data.status)) return null;
  return { bookingId: data.id, status: data.status };
}

export async function savePublishedSlot(_previous: "idle" | "saved" | "error", form: FormData) {
  const facilityId = String(form.get("facilityId") ?? "");
  const slotId = String(form.get("slotId") ?? "");
  const localStart = String(form.get("start") ?? "");
  const duration = Number(form.get("duration"));
  const price = String(form.get("price") ?? "");
  if (!uuidPattern.test(facilityId) || (slotId && !uuidPattern.test(slotId)) ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(localStart) ||
      !Number.isInteger(duration) || duration < 15 || duration > 480 ||
      !/^\d{1,7}(?:\.\d{1,2})?$/.test(price)) return "error";

  const client = await createSupabaseServerClient();
  if (!client || (await readAccountSession(client)).role !== "owner") return "error";
  const { error } = await client.rpc("save_published_slot", {
    p_facility_id: facilityId,
    p_local_start: localStart,
    p_duration_min: duration,
    p_price_paisa: Math.round(Number(price) * 100),
    p_slot_id: slotId || null,
  });
  if (error) return "error";
  revalidatePath("/[locale]/owner/dashboard", "page");
  return "saved";
}

export async function changeAccountBookingStatus(
  _previous: "idle" | "saved" | "error", form: FormData,
) {
  const id = String(form.get("bookingId") ?? "");
  const status = String(form.get("status") ?? "");
  if (!uuidPattern.test(id)) return "error";
  const client = await createSupabaseServerClient();
  if (!client) return "error";
  const session = await readAccountSession(client);
  const expectedStatus = session.role === "player" && status === "Cancelled"
    ? ["Pending", "Confirmed"]
    : session.role === "owner" && (status === "Confirmed" || status === "Rejected") ? ["Pending"] : [];
  if (!expectedStatus.length) return "error";
  const { data, error } = await client.from("bookings").update({ status })
    .eq("id", id).in("status", expectedStatus).select("id").maybeSingle();
  if (error || !data) return "error";
  revalidatePath("/[locale]/dashboard", "page");
  revalidatePath("/[locale]/owner/dashboard", "page");
  return "saved";
}
