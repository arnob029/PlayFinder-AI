import { describe, expect, it } from "vitest";
import { parseBookingContext, parseComments, parseInvitations, validateComment, validateInvitationInput, type InvitationInput } from "../services/player-interactions-parse";

const base: InvitationInput = { username: "x", sport: "football", date: "2099-01-01", time: "18:00", location: "Road 1", facilityId: null, manualVenue: "", message: "", bookingId: null };
const sports = ["football", "cricket"];
describe("invitation validation", () => {
  it("accepts a minimal invitation", () => expect(validateInvitationInput(base, sports)).toBeNull());
  it.each([
    [{ sport: "" }, "game"], [{ sport: "chess" }, "game"], [{ date: "" }, "date"], [{ date: "2099-13-45" }, "date"],
    [{ time: "" }, "time"], [{ time: "25:00" }, "time"], [{ date: "2020-01-01" }, "past"], [{ location: "   " }, "location"],
    [{ location: "x".repeat(201) }, "location"], [{ manualVenue: "x".repeat(121) }, "venue"],
    [{ facilityId: "44444444-4444-4444-8444-444444444444", manualVenue: "Also manual" }, "venue"], [{ message: "x".repeat(501) }, "message"],
  ] as [Partial<InvitationInput>, string][])("rejects %o as %s", (patch, field) => expect(validateInvitationInput({ ...base, ...patch }, sports)).toBe(field));
  it("treats today's earlier time as past in Bangladesh time", () => {
    const now = new Date("2026-12-20T10:00:00Z"); // 16:00 in Dhaka
    expect(validateInvitationInput({ ...base, date: "2026-12-20", time: "15:00" }, sports, now)).toBe("past");
    expect(validateInvitationInput({ ...base, date: "2026-12-20", time: "17:00" }, sports, now)).toBeNull();
  });
  it("validates comments", () => {
    expect(validateComment("  ")).toBe("empty"); expect(validateComment("x".repeat(501))).toBe("long"); expect(validateComment("ok")).toBeNull();
  });
});

describe("response parsers", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  it("parses comments and rejects malformed rows", () => {
    expect(parseComments([{ id, author_name: "A", author_username: null, body: "hi", created_at: "2026-01-01T00:00:00Z" }])).toHaveLength(1);
    expect(parseComments([{ id: "bad", author_name: "A", author_username: null, body: "hi", created_at: "x" }])).toBeNull();
    expect(parseComments("nope")).toBeNull();
  });
  it("parses booking context and invitations", () => {
    expect(parseBookingContext({ booking_id: id, facility_id: id, facility_name: "T", facility_slug: "t", location: "L", play_date: "2026-12-25", play_time: "18:00" })?.playTime).toBe("18:00");
    expect(parseBookingContext({ booking_id: id, facility_id: id, facility_name: "T", facility_slug: "t", location: "L", play_date: "2026-12-25", play_time: "6pm" })).toBeNull();
    expect(parseInvitations([{ id, direction: "received", counterpart_name: "P", counterpart_username: null, sport: "football", play_date: "2026-12-25", play_time: "18:00", location: "L", facility_name: null, facility_slug: null, manual_venue: null, message: null, status: "Pending", created_at: "2026-01-01T00:00:00Z" }])).toHaveLength(1);
    expect(parseInvitations([{ id, direction: "other" }])).toBeNull();
  });
});
