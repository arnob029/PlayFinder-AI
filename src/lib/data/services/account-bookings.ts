import type { BookingRecord } from "@/lib/data/contracts";
import { getAccountSession } from "@/lib/auth/account-session";
import type { AuthSession } from "@/lib/auth/mock-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AccountBooking = Pick<BookingRecord,
  "bookingId" | "facilityName" | "facilitySlug" | "startsAt" | "bookedPrice" | "status"> & {
  paymentStatus?: "pending" | "successful" | "failed" | "cancelled" | null;
  paymentReference?: string | null;
  paymentProvider?: "demo_simulated" | "shurjopay_sandbox" | null;
};

export async function getAccountBookings(session: AuthSession): Promise<AccountBooking[] | null> {
  const account = await getAccountSession();
  if (!account.isAuthenticated || !account.userId || account.userId !== session.userId ||
      account.role !== session.role || session.isMockSession) return null;
  const client = await createSupabaseServerClient();
  if (!client) return null;
  const query = client.from("bookings").select("id, starts_at, booked_price_paisa, status, payment_status, payment_reference, payment_provider, facilities(name, slug)")
    .order("starts_at", { ascending: false }).limit(100);
  const { data, error } = await query.overrideTypes<Array<{
    id: string;
    starts_at: string;
    booked_price_paisa: number;
    status: BookingRecord["status"];
    payment_status: AccountBooking["paymentStatus"];
    payment_reference: string | null;
    payment_provider: AccountBooking["paymentProvider"];
    facilities: { name: string; slug: string } | null;
  }>, { merge: false }>();
  if (error || !Array.isArray(data) || !data.every((row) => row &&
      typeof row.id === "string" && Number.isFinite(Date.parse(row.starts_at)) &&
      Number.isSafeInteger(row.booked_price_paisa) && row.booked_price_paisa >= 0 &&
      ["Pending", "Confirmed", "Rejected", "Cancelled", "Expired", "Completed"].includes(row.status) &&
      (row.payment_status == null || ["pending", "successful", "failed", "cancelled"].includes(row.payment_status)) &&
      (row.facilities === null || (typeof row.facilities?.name === "string" && typeof row.facilities.slug === "string")))) return null;
  return data.map((row) => ({
    bookingId: row.id,
    facilityName: row.facilities?.name ?? "",
    facilitySlug: row.facilities?.slug ?? "",
    startsAt: row.starts_at,
    bookedPrice: row.booked_price_paisa,
    status: row.status,
    paymentStatus: row.payment_status ?? null,
    paymentReference: row.payment_reference ?? null,
    paymentProvider: row.payment_provider ?? null,
  }));
}
