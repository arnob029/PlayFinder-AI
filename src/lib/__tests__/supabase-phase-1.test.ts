import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSupabasePublicConfig, isFixtureMode } from "@/lib/supabase/config";
import { getPublicFacilityBySlug } from "@/lib/data/services/public-facilities";
import { applyAdminOperation } from "@/lib/auth/admin-operations";
import { listPublishedSlots, reservePublishedSlot } from "@/lib/data/services/booking-actions";
import { reviewFacility } from "@/lib/auth/facility-review-actions";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const { createClient, accountSession, fixtureLookup } = vi.hoisted(() => ({
  createClient: vi.fn(),
  accountSession: vi.fn(),
  fixtureLookup: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: createClient }));
vi.mock("@/lib/auth/account-session", () => ({ readAccountSession: accountSession }));
vi.mock("@/lib/data/services/facility.service", () => ({
  mockFacilityService: { getFacilityBySlug: fixtureLookup },
}));

const testUrl = "https://phase1.example.test";
const targetId = "a1000000-0000-4000-8000-000000000001";
const approval = { operation: "facility_status", state: "active", targetId } as const;

function legacyKey(role: string) {
  const claims = Buffer.from(JSON.stringify({ role })).toString("base64url");
  return `synthetic.${claims}.signature`;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", undefined);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", undefined);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", undefined);
});
afterEach(() => vi.unstubAllEnvs());

describe("Supabase environment selection", () => {
  it("uses fixtures only when none of the Supabase settings is provided", async () => {
    createClient.mockResolvedValue(null);
    expect(isFixtureMode()).toBe(true);
    await getPublicFacilityBySlug("demo");
    expect(fixtureLookup).toHaveBeenCalledWith("demo");

    fixtureLookup.mockClear();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", testUrl);
    expect(isFixtureMode()).toBe(false);
    await expect(getPublicFacilityBySlug("demo")).rejects.toThrow("catalog unavailable");
    expect(fixtureLookup).not.toHaveBeenCalled();
  });

  it("prefers a publishable key and accepts a legacy anon key when needed", () => {
    const legacy = legacyKey("anon");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", testUrl);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", legacy);
    expect(getSupabasePublicConfig()).toEqual({ url: testUrl, publicKey: legacy });
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_synthetic");
    expect(getSupabasePublicConfig()).toEqual({ url: testUrl, publicKey: "sb_publishable_synthetic" });
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    expect(getSupabasePublicConfig()).not.toBeNull();
  });

  it("rejects secret and service-role keys and unsafe URLs", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", testUrl);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", legacyKey("service_role"));
    expect(getSupabasePublicConfig()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", legacyKey("anon"));
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_secret_synthetic");
    expect(getSupabasePublicConfig()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_synthetic");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://phase1.example.test");
    expect(getSupabasePublicConfig()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://phase1.example.test/?token=synthetic");
    expect(getSupabasePublicConfig()).toBeNull();
  });
});

describe("connected security boundaries", () => {
  it.each([{}, [], { id: targetId }, { id: "invalid", status: "Pending" }, { id: targetId, status: "Cancelled" }])(
    "does not report a successful reservation for an invalid RPC summary: %j", async (data) => {
      createClient.mockResolvedValue({ rpc: vi.fn().mockResolvedValue({ data, error: null }) });
      accountSession.mockResolvedValue({ role: "player" });
      expect(await reservePublishedSlot(targetId, "")).toBeNull();
    },
  );

  it("distinguishes valid availability, empty availability and malformed slot responses", async () => {
    const row = { slot_id: targetId, start_time: "10:00", end_time: "11:00", price_paisa: 10000, slot_status: "available" };
    const rpc = vi.fn().mockResolvedValueOnce({ data: [row], error: null })
      .mockResolvedValueOnce({ data: [], error: null });
    createClient.mockResolvedValue({ rpc });
    expect(await listPublishedSlots(targetId, "2099-01-01", 60)).toEqual([{
      slotId: targetId, date: "2099-01-01", startTime: "10:00", endTime: "11:00",
      pricePerSlot: 10000, currency: "BDT", durationMin: 60, status: "available",
    }]);
    expect(await listPublishedSlots(targetId, "2099-01-01", 60)).toEqual([]);
    for (const data of [[null], [{ ...row, price_paisa: -1 }], [{ ...row, start_time: "25:00" }], [{ ...row, slot_status: "unknown" }]]) {
      rpc.mockResolvedValueOnce({ data, error: null });
      expect(await listPublishedSlots(targetId, "2099-01-01", 60)).toBeNull();
    }
  });

  it("surfaces a catalog error without using a fixture", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ error: { code: "42501" } });
    const select = vi.fn().mockReturnValue({ eq: () => ({ maybeSingle }) });
    createClient.mockResolvedValue({ from: () => ({ select }) });
    await expect(getPublicFacilityBySlug("connected")).rejects.toThrow("catalog unavailable");
    expect(select).not.toHaveBeenCalledWith("*");
    expect(fixtureLookup).not.toHaveBeenCalled();
  });

  it("requires a verified Super Admin before forwarding the staff command", async () => {
    const rpc = vi.fn().mockResolvedValue({ error: { code: "42501" } });
    createClient.mockResolvedValue({ rpc });
    for (const role of ["guest", "player", "owner"]) {
      accountSession.mockResolvedValue({ role });
      expect(await applyAdminOperation(approval)).toBe(false);
    }
    expect(rpc).not.toHaveBeenCalled();
    accountSession.mockResolvedValue({ role: "super_admin" });
    expect(await applyAdminOperation(approval)).toBe(false);
    expect(rpc).toHaveBeenCalledWith("admin_apply_operation", {
      p_operation: "facility_status", p_target_id: targetId, p_state: "active", p_reason: null,
    });
  });

  it("returns only the reservation summary from an active Player's successful RPC", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { id: targetId, status: "Pending", notes: "Synthetic notes" } });
    createClient.mockResolvedValue({ rpc });
    accountSession.mockResolvedValue({ role: "owner" });
    expect(await reservePublishedSlot(targetId, "Synthetic notes")).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
    accountSession.mockResolvedValue({ role: "player" });
    expect(await reservePublishedSlot(targetId, "Synthetic notes")).toEqual({ bookingId: targetId, status: "Pending" });
    expect(rpc).toHaveBeenCalledWith("reserve_published_slot_summary", {
      p_slot_id: targetId, p_notes: "Synthetic notes",
    });
  });

  it("keeps facility review behind the existing staff RPC and surfaces failures", async () => {
    const rpc = vi.fn().mockResolvedValue({ error: null });
    createClient.mockResolvedValue({ rpc });
    const form = new FormData();
    form.set("state", "active");
    form.set("facilityId", targetId);
    accountSession.mockResolvedValue({ role: "owner" });
    expect(await reviewFacility("idle", form)).toBe("error");
    expect(rpc).not.toHaveBeenCalled();
    accountSession.mockResolvedValue({ role: "super_admin" });
    expect(await reviewFacility("idle", form)).toBe("saved");
    expect(rpc).toHaveBeenCalledWith("admin_apply_operation", {
      p_operation: "facility_status", p_target_id: targetId, p_state: "active", p_reason: null,
    });
    rpc.mockResolvedValueOnce({ error: { code: "42501" } });
    expect(await reviewFacility("idle", form)).toBe("error");
  });
});
