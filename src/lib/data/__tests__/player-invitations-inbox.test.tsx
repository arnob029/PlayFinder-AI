import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import enPlayers from "../../../../messages/en/players.json";
import enDashboard from "../../../../messages/en/dashboard.json";
import { PlayerInvitationsInbox } from "@/components/dashboards/PlayerInvitationsInbox";
import { ConnectedCommunityNotifications } from "@/components/dashboards/ConnectedCommunityNotifications";

const { rpc, client, respond } = vi.hoisted(() => ({ rpc: vi.fn(), client: vi.fn(), respond: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: client }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("next-intl/server", () => ({
  getTranslations: async (namespace: string) => {
    const messages = { "players.invitations": enPlayers.invitations, common: { sport: { football: "Football" } }, "dashboard.community_notifications": enDashboard.community_notifications }[namespace] as Record<string, unknown>;
    const lookup = (key: string) => key.split(".").reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], messages) as string | undefined;
    return Object.assign((key: string, values?: Record<string, string>) => (lookup(key) ?? key).replace(/\{(\w+)\}/g, (_, name) => values?.[name] ?? ""), { has: (key: string) => lookup(key) !== undefined });
  },
}));
vi.mock("@/components/dashboards/MarkCommunityNotificationRead", () => ({ MarkCommunityNotificationRead: () => null }));

const id = "11111111-1111-4111-8111-111111111111";
const row = (patch: Record<string, unknown>) => ({ id, direction: "received", counterpart_name: "Sender", counterpart_username: "sender", sport: "football", play_date: "2099-01-05", play_time: "18:30", location: "Road 5", facility_name: "Green Turf", facility_slug: "green-turf", manual_venue: null, message: "See you there", status: "Pending", created_at: "2026-12-01T00:00:00Z", ...patch });
beforeEach(() => { vi.resetAllMocks(); client.mockResolvedValue({ rpc }); void respond; });

describe("Player invitation inbox", () => {
  it("lets the receiver accept or decline a pending invitation and shows the details", async () => {
    rpc.mockResolvedValue({ data: [row({})], error: null });
    render(<NextIntlClientProvider locale="en" messages={{ players: enPlayers }}>{await PlayerInvitationsInbox({ locale: "en" })}</NextIntlClientProvider>);
    expect(screen.getByText(/From Sender/)).toBeInTheDocument();
    expect(screen.getByText("Location: Road 5")).toBeInTheDocument();
    expect(screen.getByText("Message: See you there")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Turf: Green Turf" })).toHaveAttribute("href", "/en/facilities/green-turf");
    expect(screen.getByRole("button", { name: "Accept" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Decline" })).toBeInTheDocument();
  });

  it("offers no response buttons for sent or already answered invitations", async () => {
    rpc.mockResolvedValue({ data: [row({ direction: "sent" }), row({ id: "22222222-2222-4222-8222-222222222222", status: "Accepted" })], error: null });
    render(<NextIntlClientProvider locale="en" messages={{ players: enPlayers }}>{await PlayerInvitationsInbox({ locale: "en" })}</NextIntlClientProvider>);
    expect(screen.queryByRole("button", { name: "Accept" })).toBeNull();
    expect(screen.getByText("Pending")).toBeInTheDocument();
    expect(screen.getByText("Accepted")).toBeInTheDocument();
  });

  it("reports unavailable data instead of an empty list", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "PGRST202" } });
    render(<NextIntlClientProvider locale="en" messages={{ players: enPlayers }}>{await PlayerInvitationsInbox({ locale: "en" })}</NextIntlClientProvider>);
    expect(screen.getByRole("alert")).toHaveTextContent("unavailable");
  });
});

describe("invitation notifications", () => {
  it("opens the invitation from the notification", async () => {
    const overrideTypes = vi.fn().mockResolvedValue({ data: [{ id: "33333333-3333-4333-8333-333333333333", event: "player_invitation_received", match_id: id, created_at: "2026-12-01T00:00:00Z", is_read: false }], error: null });
    rpc.mockReturnValue({ overrideTypes });
    render(await ConnectedCommunityNotifications({ locale: "en" }));
    expect(screen.getByRole("link", { name: "A Player invited you to play." })).toHaveAttribute("href", `/en/dashboard/matches#invitation-${id}`);
  });
});
