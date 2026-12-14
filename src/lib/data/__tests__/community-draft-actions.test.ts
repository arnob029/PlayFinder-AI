import { beforeEach, describe, expect, it, vi } from "vitest";
import { savePlayerPreferences } from "@/lib/auth/player-preference-actions";
import { reviewFacilityMapPin } from "@/lib/auth/facility-review-actions";
import { setEventEnrollment } from "@/lib/data/services/community-event-actions";
import { editCommunityMatch, markCommunityNotificationRead, respondToCommunityInvitation, sendCommunityInvitation } from "@/lib/data/services/community-match-actions";

const service = vi.hoisted(() => ({
  rpc: vi.fn(),
  session: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => ({ rpc: service.rpc }) }));
vi.mock("@/lib/auth/account-session", () => ({ readAccountSession: service.session }));
vi.mock("next/cache", () => ({ revalidatePath: service.revalidate }));

const match = "dc150000-0000-4000-8000-000000000001";
const invitation = "dc150000-0000-4000-8000-000000000002";

beforeEach(() => {
  vi.resetAllMocks();
  service.session.mockResolvedValue({ role: "player", isAuthenticated: true, isMockSession: false });
});

describe("Connected workflow actions", () => {
  it("rejects an unsupported position before calling Supabase and deduplicates supported choices", async () => {
    const form = new FormData();
    form.set("skill", "advanced");
    form.append("position", "football:batter");
    expect(await savePlayerPreferences("idle", form)).toBe("invalid");
    expect(service.rpc).not.toHaveBeenCalled();
    form.set("position", "football:forward");
    form.append("position", "football:forward");
    service.rpc.mockResolvedValue({ error: null });
    expect(await savePlayerPreferences("idle", form)).toBe("saved");
    expect(service.rpc).toHaveBeenCalledWith("save_my_player_preferences", {
      p_skill: "advanced", p_positions: ["football:forward"],
    });
  });

  it("prevents an Owner session from initiating Player writes", async () => {
    service.session.mockResolvedValue({ role: "owner", isAuthenticated: true, isMockSession: false });
    const form = new FormData();
    form.set("username", "test_player");
    expect(await sendCommunityInvitation("en", match, "idle", form)).toBe("denied");
    form.set("enroll", "true");
    expect(await setEventEnrollment("en", match, "idle", form)).toBe("denied");
    expect(service.rpc).not.toHaveBeenCalled();
  });

  it("sends the requested invitation response and rejects an unexpected result", async () => {
    const form = new FormData();
    form.set("response", "Accepted");
    service.rpc.mockResolvedValueOnce({ data: "Declined", error: null })
      .mockResolvedValueOnce({ data: "Accepted", error: null });
    expect(await respondToCommunityInvitation("en", invitation, match, "idle", form)).toBe("unavailable");
    expect(await respondToCommunityInvitation("en", invitation, match, "idle", form)).toBe("saved");
    expect(service.rpc).toHaveBeenCalledWith("respond_community_invitation", {
      p_invitation_id: invitation, p_response: "Accepted",
    });
    expect(service.revalidate).toHaveBeenCalledWith("/en/dashboard");
  });

  it("reports a full event and accepts a confirmed cancellation result", async () => {
    service.rpc.mockResolvedValueOnce({ error: { code: "23514" } })
      .mockResolvedValueOnce({ data: false, error: null });
    const form = new FormData();
    form.set("enroll", "true");
    expect(await setEventEnrollment("bn", match, "idle", form)).toBe("full");
    form.set("enroll", "false");
    expect(await setEventEnrollment("bn", match, "idle", form)).toBe("saved");
    expect(service.rpc).toHaveBeenLastCalledWith("set_my_event_enrollment", { p_event_id: match, p_enroll: false });
    expect(service.revalidate).toHaveBeenCalledWith("/bn/events");
  });

  it("validates match edits and preserves a database revision conflict", async () => {
    const form = new FormData();
    form.set("startsAt", "2027-01-04T12:00");
    form.set("endsAt", "2027-01-04T11:00");
    form.set("skill", "beginner");
    form.set("requiredPlayers", "6");
    const revision = "2026-12-14T02:25:31.654321+06:00";
    expect(await editCommunityMatch("en", match, revision, "idle", form)).toBe("invalid");
    expect(service.rpc).not.toHaveBeenCalled();
    form.set("endsAt", "2027-01-04T13:00");
    service.rpc.mockResolvedValueOnce({ data: "conflict" }).mockResolvedValueOnce({ data: "saved" });
    expect(await editCommunityMatch("en", match, revision, "idle", form)).toBe("conflict");
    expect(service.revalidate).not.toHaveBeenCalledWith("/en/matches");
    expect(await editCommunityMatch("en", match, revision, "idle", form)).toBe("saved");
    expect(service.rpc).toHaveBeenCalledWith("edit_my_community_match", {
      p_match_id: match, p_revision: revision, p_starts_at: "2027-01-04T12:00", p_ends_at: "2027-01-04T13:00",
      p_skill: "beginner", p_required_players: 6, p_exact_venue: null, p_instructions: null,
    });
    expect(service.revalidate).toHaveBeenCalledWith("/en/matches");
  });

  it("keeps a denied or unavailable notification read from appearing saved", async () => {
    service.rpc.mockResolvedValueOnce({ data: false }).mockResolvedValueOnce({ error: { code: "PGRST202" } })
      .mockResolvedValueOnce({ data: true });
    expect(await markCommunityNotificationRead("en", invitation)).toBe("denied");
    expect(await markCommunityNotificationRead("en", invitation)).toBe("unavailable");
    expect(service.revalidate).not.toHaveBeenCalled();
    expect(await markCommunityNotificationRead("en", invitation)).toBe("saved");
    expect(service.rpc).toHaveBeenCalledWith("mark_my_community_notification_read", { p_notification_id: invitation });
    expect(service.revalidate).toHaveBeenCalledWith("/en/dashboard");
  });

  it("requires a complete first pin and the active Super Admin role", async () => {
    const form = new FormData();
    const revision = "0123456789abcdef0123456789abcdef";
    form.set("source", "https://example.invalid/public-pin");
    form.set("latitude", "23.2");
    expect(await reviewFacilityMapPin(match, revision, "idle", form)).toBe("error");
    form.set("longitude", "90.2");
    expect(await reviewFacilityMapPin(match, revision, "idle", form)).toBe("error");
    expect(service.rpc).not.toHaveBeenCalled();
    service.session.mockResolvedValue({ role: "super_admin", isAuthenticated: true, isMockSession: false });
    service.rpc.mockResolvedValue({ data: true });
    expect(await reviewFacilityMapPin(match, revision, "idle", form)).toBe("saved");
    expect(service.rpc).toHaveBeenCalledWith("verify_facility_map_pin", {
      p_facility_id: match, p_revision: revision, p_source_url: "https://example.invalid/public-pin", p_lat: 23.2, p_lng: 90.2,
    });
  });
});
