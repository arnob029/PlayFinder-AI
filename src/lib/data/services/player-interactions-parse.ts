/** Pure validation and parsing for Player comments and invitations; shared by server actions, pages and tests. */
export const COMMENT_MAX = 500;
export const MESSAGE_MAX = 500;
export const LOCATION_MAX = 200;
export const VENUE_MAX = 120;

const uuidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string => typeof value === "string" && uuidPattern.test(value);
const isString = (value: unknown): value is string => typeof value === "string";

export interface PlayerComment { id: string; authorName: string; authorUsername: string | null; body: string; createdAt: string }
export interface BookingInvitationContext { bookingId: string; facilityId: string; facilityName: string; facilitySlug: string; location: string; playDate: string; playTime: string }
export interface PlayerInvitation {
  id: string; direction: "received" | "sent"; counterpartName: string; counterpartUsername: string | null; sport: string;
  playDate: string; playTime: string; location: string; facilityName: string | null; facilitySlug: string | null;
  manualVenue: string | null; message: string | null; status: "Pending" | "Accepted" | "Declined" | "Cancelled"; createdAt: string;
}
export interface InvitationInput {
  username: string; sport: string; date: string; time: string; location: string;
  facilityId: string | null; manualVenue: string; message: string; bookingId: string | null;
}
export type InvitationField = "game" | "date" | "time" | "past" | "location" | "venue" | "message";

export function parseComment(value: unknown): PlayerComment | null {
  const v = value as Record<string, unknown> | null;
  if (!v || !isUuid(v.id) || !isString(v.author_name) || !isString(v.body) || !isString(v.created_at)) return null;
  if (v.author_username !== null && !isString(v.author_username)) return null;
  return { id: v.id, authorName: v.author_name, authorUsername: v.author_username as string | null, body: v.body, createdAt: v.created_at };
}

export function parseComments(value: unknown): PlayerComment[] | null {
  if (!Array.isArray(value)) return null;
  const parsed = value.map(parseComment);
  return parsed.includes(null) ? null : (parsed as PlayerComment[]);
}

export function parseBookingContext(value: unknown): BookingInvitationContext | null {
  const v = value as Record<string, unknown> | null;
  if (!v || !isUuid(v.booking_id) || !isUuid(v.facility_id) || !isString(v.facility_name) || !isString(v.facility_slug) ||
    !isString(v.location) || !isString(v.play_date) || !/^\d{4}-\d{2}-\d{2}$/.test(v.play_date) ||
    !isString(v.play_time) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(v.play_time)) return null;
  return { bookingId: v.booking_id, facilityId: v.facility_id, facilityName: v.facility_name, facilitySlug: v.facility_slug, location: v.location, playDate: v.play_date, playTime: v.play_time };
}

export function parseInvitations(value: unknown): PlayerInvitation[] | null {
  if (!Array.isArray(value)) return null;
  const rows = value.map((row): PlayerInvitation | null => {
    const v = row as Record<string, unknown> | null;
    if (!v || !isUuid(v.id) || !["received", "sent"].includes(v.direction as string) || !isString(v.counterpart_name) ||
      !isString(v.sport) || !isString(v.play_date) || !isString(v.play_time) || !isString(v.location) || !isString(v.created_at) ||
      !["Pending", "Accepted", "Declined", "Cancelled"].includes(v.status as string)) return null;
    for (const key of ["counterpart_username", "facility_name", "facility_slug", "manual_venue", "message"]) {
      if (v[key] !== null && !isString(v[key])) return null;
    }
    return {
      id: v.id, direction: v.direction as "received" | "sent", counterpartName: v.counterpart_name, counterpartUsername: v.counterpart_username as string | null,
      sport: v.sport, playDate: v.play_date, playTime: v.play_time, location: v.location, facilityName: v.facility_name as string | null,
      facilitySlug: v.facility_slug as string | null, manualVenue: v.manual_venue as string | null, message: v.message as string | null,
      status: v.status as PlayerInvitation["status"], createdAt: v.created_at,
    };
  });
  return rows.includes(null) ? null : (rows as PlayerInvitation[]);
}

/** Today in Bangladesh (the application's market time zone), as YYYY-MM-DD. */
export function todayInDhaka(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Returns the first invalid field, or null when the invitation may be submitted. Optional fields are only length-checked. */
export function validateInvitationInput(input: InvitationInput, supportedSports: readonly string[], now = new Date()): InvitationField | null {
  if (!supportedSports.includes(input.sport)) return "game";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || Number.isNaN(Date.parse(`${input.date}T00:00:00Z`))) return "date";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time)) return "time";
  if (Date.parse(`${input.date}T${input.time}:00+06:00`) <= now.getTime()) return "past";
  const location = input.location.trim();
  if (!location || location.length > LOCATION_MAX) return "location";
  if (input.manualVenue.trim().length > VENUE_MAX || (input.facilityId && input.manualVenue.trim())) return "venue";
  if (input.message.trim().length > MESSAGE_MAX) return "message";
  return null;
}

export function validateComment(body: string): "empty" | "long" | null {
  const text = body.trim();
  return !text ? "empty" : text.length > COMMENT_MAX ? "long" : null;
}
