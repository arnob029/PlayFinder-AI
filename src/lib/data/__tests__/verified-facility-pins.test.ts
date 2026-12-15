import { beforeEach, expect, it, vi } from "vitest";
import { getPublicFacilityBySlug, getPublicFacilityCatalog } from "@/lib/data/services/public-facilities";

const client = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => client }));

const active = { id: "synthetic-active", slug: "active", name: "Synthetic active venue", area: "Test area", district: "Dhaka", division: "Dhaka",
  verification_status: "active", facility_type: "commercial_turf", image_paths: [], sports: [], amenities: [], slot_prices: [], lat: 23.5, lng: 90.5 };
const pending = { ...active, id: "synthetic-pending", slug: "pending", verification_status: "pending_verification" };

beforeEach(() => vi.resetAllMocks());

it("denies pending facility detail lookups before requesting any map pins", async () => {
  client.from.mockReturnValue({ select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: pending }) }) }) });
  expect(await getPublicFacilityBySlug("pending")).toBeNull();
  expect(client.rpc).not.toHaveBeenCalled();
});

it("keeps unreviewed coordinates and pending rows out of connected Discover markers", async () => {
  const select = vi.fn(() => ({ order: () => ({ range: () => Promise.resolve({ data: [active, pending] }) }) }));
  client.from.mockReturnValue({ select });
  client.rpc.mockReturnValue({ overrideTypes: () => Promise.resolve({ data: [{ id: pending.id, lat: 23.6, lng: 90.6 }] }) });
  const result = await getPublicFacilityCatalog();
  expect(result.facilities.map((item) => item.facilityId)).toEqual([active.id]);
  expect(result.markers).toEqual([]);
  expect(client.rpc).toHaveBeenCalledWith("list_verified_facility_pins", { p_facility_ids: [active.id] });
});

it("uses approved coordinates in facility details and keeps details available during a pin outage", async () => {
  client.from.mockReturnValue({ select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: active }) }) }) });
  client.rpc.mockReturnValueOnce({ overrideTypes: () => Promise.resolve({ data: [{ id: active.id, lat: 23.1, lng: 90.1 }] }) })
    .mockReturnValueOnce({ overrideTypes: () => Promise.reject(new Error("Test unavailable")) });
  expect(await getPublicFacilityBySlug("test-approved")).toMatchObject({ location: { lat: 23.1, lng: 90.1 } });
  expect(await getPublicFacilityBySlug("test-outage")).toMatchObject({ location: { lat: Number.NaN, lng: Number.NaN }, mapPinUnavailable: true });
});
