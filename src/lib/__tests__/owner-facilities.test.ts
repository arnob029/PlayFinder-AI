import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveOwnerFacility } from "@/lib/data/services/owner-facility-actions";

const { createClient, readSession, revalidatePath } = vi.hoisted(() => ({
  createClient: vi.fn(),
  readSession: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: createClient }));
vi.mock("@/lib/auth/account-session", () => ({ readAccountSession: readSession }));
vi.mock("next/cache", () => ({ revalidatePath }));

const facilityId = "01000000-0000-4000-8000-000000000001";
const rpc = vi.fn();

function form() {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    name: "Synthetic facility", description: "For testing only", address: "Synthetic test address",
    facilityType: "commercial_turf", groundType: "indoor_turf", bookingMode: "request",
    division: "dhaka", district: "dhaka", area: "mirpur", latitude: "২৩.২", longitude: "৯০.১",
    sports: "football", amenities: "parking",
  })) data.set(key, value);
  return data;
}

beforeEach(() => {
  vi.resetAllMocks();
  createClient.mockResolvedValue({ rpc });
  readSession.mockResolvedValue({ isAuthenticated: true, role: "owner" });
  rpc.mockResolvedValue({ data: facilityId, error: null });
});

describe("connected Owner facility save", () => {
  it("validates linked geography and requires both coordinates", async () => {
    const invalid = form();
    invalid.set("district", "cumilla");
    expect(await saveOwnerFacility({ status: "idle" }, invalid)).toEqual({ status: "invalid" });
    const partial = form();
    partial.delete("longitude");
    expect(await saveOwnerFacility({ status: "idle" }, partial)).toEqual({ status: "invalid" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("omits browser identity and status and sends canonical names and coordinates", async () => {
    const data = form();
    data.set("owner_id", "synthetic-wrong-owner");
    data.set("verification_status", "active");
    expect(await saveOwnerFacility({ status: "idle" }, data)).toEqual({ status: "saved", id: facilityId });
    expect(rpc).toHaveBeenCalledWith("save_owned_facility", {
      p_facility_id: null,
      p_details: {
        name: "Synthetic facility", description: "For testing only", display_address: "Synthetic test address",
        facility_type: "commercial_turf", ground_type: "indoor_turf", booking_mode: "request",
        division: "Dhaka", district: "Dhaka", area: "Mirpur", latitude: 23.2, longitude: 90.1,
        sports: ["football"], amenities: ["parking"], business_phone: null, business_email: null,
      },
    });
    expect(revalidatePath).toHaveBeenCalledWith("/[locale]", "layout");
  });

  it("fails closed for Guests and wrong roles without calling the RPC", async () => {
    readSession.mockResolvedValueOnce({ isAuthenticated: false, role: "guest" })
      .mockResolvedValueOnce({ isAuthenticated: true, role: "super_admin" });
    expect(await saveOwnerFacility({ status: "idle" }, form())).toEqual({ status: "denied" });
    expect(await saveOwnerFacility({ status: "idle" }, form())).toEqual({ status: "denied" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("preserves the edit ID and separates database rejection from a backend failure", async () => {
    const data = form();
    data.set("facilityId", facilityId);
    rpc.mockResolvedValueOnce({ error: { code: "42501" } })
      .mockResolvedValueOnce({ error: { code: "PGRST202" } })
      .mockResolvedValueOnce({ error: { code: "22023" } });
    expect(await saveOwnerFacility({ status: "idle" }, data)).toEqual({ status: "denied" });
    expect(await saveOwnerFacility({ status: "idle" }, data)).toEqual({ status: "unavailable" });
    expect(await saveOwnerFacility({ status: "idle" }, data)).toEqual({ status: "invalid" });
    expect(rpc).toHaveBeenCalledWith("save_owned_facility", expect.objectContaining({ p_facility_id: facilityId }));
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
