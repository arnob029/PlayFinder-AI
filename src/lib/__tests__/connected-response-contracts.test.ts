import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAccountBookings } from "@/lib/data/services/account-bookings";
import { getOwnerFacilityData } from "@/lib/data/services/owner-facilities";

const { client, session, result } = vi.hoisted(() => ({ client: vi.fn(), session: vi.fn(), result: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: client }));
vi.mock("@/lib/auth/account-session", () => ({ getAccountSession: session }));

const account = { isAuthenticated: true, userId: "synthetic-player", role: "player" as const,
  isMockSession: false, username: "synthetic_player", displayName: "Synthetic Player" };
const booking = { id: "synthetic-booking", starts_at: "2099-01-01T10:00:00Z", booked_price_paisa: 10000,
  status: "Pending", facilities: { name: "Synthetic facility", slug: "synthetic-facility" } };

beforeEach(() => {
  vi.resetAllMocks();
  session.mockResolvedValue(account);
  const query = { select: () => query, order: () => query, limit: () => query, overrideTypes: result };
  client.mockResolvedValue({ from: () => query });
});

describe("account booking response contract", () => {
  it("renders real-shaped records and retains bookings whose facility is hidden by RLS", async () => {
    result.mockResolvedValueOnce({ data: [booking, { ...booking, facilities: null }], error: null });
    expect(await getAccountBookings(account)).toEqual([
      { bookingId: booking.id, startsAt: booking.starts_at, bookedPrice: 10000, status: "Pending",
        facilityName: "Synthetic facility", facilitySlug: "synthetic-facility", paymentStatus: null, paymentReference: null, paymentProvider: null },
      { bookingId: booking.id, startsAt: booking.starts_at, bookedPrice: 10000, status: "Pending",
        facilityName: "", facilitySlug: "", paymentStatus: null, paymentReference: null, paymentProvider: null },
    ]);
    result.mockResolvedValueOnce({ data: [], error: null });
    expect(await getAccountBookings(account)).toEqual([]);
  });

  it.each([null, {}, [null], [{ ...booking, status: "Invalid" }], [{ ...booking, starts_at: "invalid" }],
    [{ ...booking, booked_price_paisa: -1 }], [{ ...booking, facilities: [] }]])(
    "returns unavailable for malformed data instead of crashing the dashboard: %j", async (data) => {
      result.mockResolvedValue({ data, error: null });
      expect(await getAccountBookings(account)).toBeNull();
    },
  );

  it("never fetches bookings for a mismatched account or a fixture session", async () => {
    expect(await getAccountBookings({ ...account, userId: "other" })).toBeNull();
    expect(await getAccountBookings({ ...account, isMockSession: true })).toBeNull();
    expect(client).not.toHaveBeenCalled();
  });
});

describe("Owner taxonomy response contract", () => {
  it.each(["sports", "amenities"])("reports unavailable when %s returns null without a database error", async (missing) => {
    const remote = { rpc: () => Promise.resolve({ data: [], error: null }), from: (table: string) => {
      const query = { select: () => query, order: () => query,
        overrideTypes: () => Promise.resolve({ data: table === missing ? null : [], error: null }) };
      return query;
    } } as unknown as SupabaseClient;
    expect(await getOwnerFacilityData(remote)).toBeNull();
  });
});
