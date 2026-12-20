import { render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import enPlayers from "../../../../messages/en/players.json";
import enFacility from "../../../../messages/en/facility.json";
import enCommon from "../../../../messages/en/common.json";
import { ConnectedPlayerDirectory, ConnectedPlayerProfile } from "@/components/player/ConnectedPlayers";
import { AccountBookingList } from "@/components/dashboards/AccountBookingList";

const { rpc, from, client, session } = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), client: vi.fn(), session: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: client }));
vi.mock("@/lib/auth/avatars", () => ({ getAvatarUrls: async () => new Map() }));
vi.mock("@/lib/auth/account-session", () => ({ getAccountSession: session, readAccountSession: session }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("notFound"); }, useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("next-intl/server", () => ({ getTranslations: () => Object.assign((key: string) => key, { has: () => true }) }));
vi.mock("@/components/player/PlayerRecommendations", () => ({ PlayerRecommendations: ({ manual, booking }: { manual: React.ReactNode; booking?: string }) => <div data-booking={booking}>{manual}</div> }));
vi.mock("@/components/player/CompatibilityEstimator", () => ({ CompatibilityEstimator: () => null }));

const bookingId = "55555555-5555-4555-8555-555555555555";
const playerRow = { username: "target", display_name: "Target", skill_level: "beginner", preferred_district: "Dhaka", preferred_sports: ["football"], sport_positions: { football: ["defender"] } };
const future = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
const context = { booking_id: bookingId, facility_id: "44444444-4444-4444-8444-444444444444", facility_name: "Green Turf", facility_slug: "green-turf", location: "Road 5", play_date: future, play_time: "18:00" };

function builder(data: unknown) {
  const b: Record<string, unknown> = {};
  for (const key of ["select", "eq", "in", "gt", "order", "range", "ilike", "maybeSingle", "limit"]) b[key] = vi.fn().mockReturnValue(b);
  b.overrideTypes = vi.fn().mockResolvedValue({ data, error: null });
  return b;
}
beforeEach(() => {
  vi.resetAllMocks();
  client.mockResolvedValue({ rpc, from });
  session.mockResolvedValue({ isAuthenticated: true, role: "player", userId: "viewer", username: "viewer", isMockSession: false });
  from.mockImplementation(() => builder([{ slug: "football", name_en: "Football", name_bn: "ফুটবল" }, { slug: "cricket", name_en: "Cricket", name_bn: "ক্রিকেট" }]));
  rpc.mockImplementation((name: string, args: { p_booking_id?: string }) => {
    if (name === "search_community_players") return builder([playerRow]);
    if (name === "get_community_player") return builder(playerRow);
    if (name === "list_player_profile_comments") return Promise.resolve({ data: [], error: null });
    if (name === "get_my_booking_invitation_context") return Promise.resolve({ data: args.p_booking_id === bookingId ? context : null, error: null });
    return Promise.resolve({ data: null, error: { code: "PGRST202" } });
  });
});

describe("booking context through the Players pages", () => {
  it("keeps the booking and the game filter on every profile link", async () => {
    render(await ConnectedPlayerDirectory({ locale: "en", searchParams: Promise.resolve({ booking: bookingId, sport: "football" }) }));
    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href")).filter((href) => href?.includes("/players/target"));
    expect(hrefs.length).toBeGreaterThan(0);
    hrefs.forEach((href) => { expect(href).toContain(`booking=${bookingId}`); expect(href).toContain("sport=football"); });
  });

  it("ignores a malformed booking and adds nothing when the page is opened directly", async () => {
    render(await ConnectedPlayerDirectory({ locale: "en", searchParams: Promise.resolve({ booking: "not-a-uuid" }) }));
    screen.getAllByRole("link").map((link) => link.getAttribute("href")).filter((href) => href?.includes("/players/target"))
      .forEach((href) => expect(href).toBe("/en/players/target"));
  });

  it("prefills the invitation from the viewer's own booking record and nothing else", async () => {
    const view = render(<NextIntlClientProvider locale="en" messages={{ players: enPlayers, common: enCommon }}>{await ConnectedPlayerProfile({ locale: "en", username: "target", context: { booking: bookingId, sport: "football" } })}</NextIntlClientProvider>);
    expect(rpc).toHaveBeenCalledWith("get_my_booking_invitation_context", { p_booking_id: bookingId });
    expect(within(view.container).getByTestId("send-invitation")).toBeInTheDocument();
    expect(within(view.container).getByTestId("player-comments")).toBeInTheDocument();
  });

  it("does not look up a booking when none (or an invalid one) is supplied", async () => {
    await ConnectedPlayerProfile({ locale: "en", username: "target", context: {} });
    await ConnectedPlayerProfile({ locale: "en", username: "target", context: { booking: "../etc" } });
    expect(rpc).not.toHaveBeenCalledWith("get_my_booking_invitation_context", expect.anything());
  });

  it("offers Find Players only for the Player's active upcoming bookings", () => {
    const rows = [
      { bookingId, facilityName: "Green Turf", facilitySlug: "green-turf", startsAt: new Date(Date.now() + 86400000).toISOString(), bookedPrice: 100000, status: "Confirmed" as const },
      { bookingId: "66666666-6666-4666-8666-666666666666", facilityName: "Old", facilitySlug: "old", startsAt: new Date(Date.now() - 86400000).toISOString(), bookedPrice: 100000, status: "Confirmed" as const },
      { bookingId: "77777777-7777-4777-8777-777777777777", facilityName: "Cancelled", facilitySlug: "c", startsAt: new Date(Date.now() + 86400000).toISOString(), bookedPrice: 100000, status: "Cancelled" as const },
    ];
    render(<NextIntlClientProvider locale="en" messages={{ players: enPlayers, common: enCommon, facility: enFacility }}><AccountBookingList rows={rows} role="player" /></NextIntlClientProvider>);
    const links = screen.getAllByTestId("find-players");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", `/en/players?booking=${bookingId}`);
  });
});
