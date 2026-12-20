import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import enPlayers from "../../../../messages/en/players.json";
import bnPlayers from "../../../../messages/bn/players.json";
import { PlayerComments } from "../PlayerComments";
import { SendInvitation } from "../SendInvitation";

const actions = vi.hoisted(() => ({ addPlayerComment: vi.fn(), sendPlayerInvitation: vi.fn(), searchInvitationFacilities: vi.fn() }));
vi.mock("@/lib/data/services/player-interactions", () => actions);

const sports = [
  { slug: "football", nameEn: "Football", nameBn: "ফুটবল" },
  { slug: "cricket", nameEn: "Cricket", nameBn: "ক্রিকেট" },
  { slug: "badminton", nameEn: "Badminton", nameBn: "ব্যাডমিন্টন" },
];
const tomorrow = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
const wrap = (node: React.ReactNode, locale: "en" | "bn" = "en") => (
  <NextIntlClientProvider locale={locale} messages={{ players: locale === "en" ? enPlayers : bnPlayers, common: {} }}>{node}</NextIntlClientProvider>
);
const existing = [{ id: "11111111-1111-4111-8111-111111111111", authorName: "Player", authorUsername: null, body: "Reliable teammate", createdAt: "2026-12-01T10:00:00Z" }];
beforeEach(() => { vi.resetAllMocks(); actions.searchInvitationFacilities.mockResolvedValue([]); });

describe("profile comments", () => {
  it("shows existing comments with neutral names and posts a new one without a reload", async () => {
    actions.addPlayerComment.mockResolvedValue({ ok: true, comment: { id: "22222222-2222-4222-8222-222222222222", authorName: "Me", authorUsername: "me", body: "Nice game", createdAt: "2026-12-02T10:00:00Z" } });
    render(wrap(<PlayerComments username="target" locale="en" viewer="player" initialComments={existing} />));
    expect(screen.getByText("Reliable teammate")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Write a comment"), { target: { value: "  Nice game  " } });
    fireEvent.click(screen.getByRole("button", { name: "Post comment" }));
    expect(await screen.findByText("Nice game")).toBeInTheDocument();
    expect(actions.addPlayerComment).toHaveBeenCalledWith("target", "  Nice game  ");
    expect(screen.getAllByTestId("player-comment")[0]).toHaveTextContent("Nice game");
    expect(screen.getByRole("status")).toHaveTextContent("Your comment was posted.");
    expect((screen.getByLabelText("Write a comment") as HTMLTextAreaElement).value).toBe("");
  });

  it("rejects empty and over-long comments and reports a failed save", async () => {
    render(wrap(<PlayerComments username="target" locale="en" viewer="player" initialComments={[]} />));
    fireEvent.click(screen.getByRole("button", { name: "Post comment" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Write a comment before posting.");
    fireEvent.change(screen.getByLabelText("Write a comment"), { target: { value: "x".repeat(501) } });
    fireEvent.click(screen.getByRole("button", { name: "Post comment" }));
    expect(screen.getByRole("alert")).toHaveTextContent("up to 500");
    expect(actions.addPlayerComment).not.toHaveBeenCalled();
    actions.addPlayerComment.mockResolvedValue({ ok: false, error: "unavailable" });
    fireEvent.change(screen.getByLabelText("Write a comment"), { target: { value: "ok" } });
    fireEvent.click(screen.getByRole("button", { name: "Post comment" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("could not be posted");
    expect(screen.queryByText("Your comment was posted.")).toBeNull();
  });

  it("blocks commenting on one's own profile and asks guests to log in", () => {
    const { rerender } = render(wrap(<PlayerComments username="me" locale="en" viewer="self" initialComments={[]} />));
    expect(screen.queryByLabelText("Write a comment")).toBeNull();
    expect(screen.getByText("You cannot comment on your own profile.")).toBeInTheDocument();
    rerender(wrap(<PlayerComments username="me" locale="en" viewer="guest" initialComments={[]} />));
    expect(screen.getByRole("link", { name: "Log in" })).toBeInTheDocument();
  });
});

describe("send invitation form", () => {
  const submitButton = () => document.querySelector('form button[type="submit"]') as HTMLElement;
  const open = () => fireEvent.click(screen.getByTestId("send-invitation"));
  const fill = (date = tomorrow) => {
    fireEvent.change(screen.getByLabelText("Game / Sport"), { target: { value: "cricket" } });
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: date } });
    fireEvent.change(screen.getByLabelText("Playing time"), { target: { value: "17:30" } });
    fireEvent.change(screen.getByLabelText("Location"), { target: { value: "Open field" } });
  };

  it("lists the supported games, keeps the required field order and offers a send button on the profile", () => {
    render(wrap(<SendInvitation username="target" displayName="Target" locale="en" viewer="player" sports={sports} />));
    open();
    const labels = ["Game / Sport", "Date", "Playing time", "Location", "Turf", "Message (optional)"].map((name) => screen.getByLabelText(name));
    labels.slice(1).forEach((node, index) => expect(labels[index].compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy());
    expect(within(screen.getByLabelText("Game / Sport")).getAllByRole("option").map((option) => option.textContent)).toEqual(["Select a game", "Football", "Cricket", "Badminton"]);
  });

  it("preselects the filtered game and leaves the choice open for Any", () => {
    const { unmount } = render(wrap(<SendInvitation username="target" displayName="Target" locale="en" viewer="player" sports={sports} defaultSport="cricket" />));
    open();
    expect((screen.getByLabelText("Game / Sport") as HTMLSelectElement).value).toBe("cricket");
    unmount();
    render(wrap(<SendInvitation username="target" displayName="Target" locale="en" viewer="player" sports={sports} defaultSport="not-a-game" />));
    open();
    expect((screen.getByLabelText("Game / Sport") as HTMLSelectElement).value).toBe("");
  });

  it("requires game, date, time and location but not the turf or message", async () => {
    render(wrap(<SendInvitation username="target" displayName="Target" locale="en" viewer="player" sports={sports} />));
    open();
    fireEvent.click(submitButton());
    expect(screen.getByRole("alert")).toHaveTextContent("Select a game.");
    expect(actions.sendPlayerInvitation).not.toHaveBeenCalled();
    actions.sendPlayerInvitation.mockResolvedValue({ ok: true, id: "33333333-3333-4333-8333-333333333333" });
    fill();
    fireEvent.click(submitButton());
    expect(await screen.findByRole("status")).toHaveTextContent("Invitation sent to Target.");
    expect(actions.sendPlayerInvitation).toHaveBeenCalledWith(expect.objectContaining({
      username: "target", sport: "cricket", date: tomorrow, time: "17:30", location: "Open field", facilityId: null, manualVenue: "", message: "", bookingId: null,
    }));
  });

  it("rejects a past date and never reports success when saving fails", async () => {
    render(wrap(<SendInvitation username="target" displayName="Target" locale="en" viewer="player" sports={sports} />));
    open();
    fill("2020-01-01");
    fireEvent.click(submitButton());
    expect(screen.getAllByRole("alert")[0]).toHaveTextContent("future");
    expect(actions.sendPlayerInvitation).not.toHaveBeenCalled();
    fill();
    actions.sendPlayerInvitation.mockResolvedValue({ ok: false, error: "unavailable" });
    fireEvent.click(submitButton());
    expect(await screen.findByText("The invitation could not be sent. Please try again.")).toBeInTheDocument();
    expect(screen.queryByText("Invitation sent to Target.")).toBeNull();
  });

  it("ignores repeated clicks while a submission is in flight", async () => {
    let resolve: (value: unknown) => void = () => {};
    actions.sendPlayerInvitation.mockReturnValue(new Promise((done) => { resolve = done; }));
    render(wrap(<SendInvitation username="target" displayName="Target" locale="en" viewer="player" sports={sports} />));
    open();
    fill();
    const form = document.querySelector("form") as HTMLFormElement;
    fireEvent.submit(form); fireEvent.submit(form); fireEvent.submit(form);
    expect(actions.sendPlayerInvitation).toHaveBeenCalledTimes(1);
    resolve({ ok: true, id: "33333333-3333-4333-8333-333333333333" });
    await screen.findByRole("status");
  });

  it("fills the location from a listed turf and keeps a typed venue as a manual venue", async () => {
    actions.searchInvitationFacilities.mockResolvedValue([{ id: "44444444-4444-4444-8444-444444444444", slug: "turf", name: "Green Turf", location: "Road 5, Dhanmondi" }]);
    actions.sendPlayerInvitation.mockResolvedValue({ ok: true, id: "33333333-3333-4333-8333-333333333333" });
    render(wrap(<SendInvitation username="target" displayName="Target" locale="en" viewer="player" sports={sports} />));
    open();
    fill();
    fireEvent.change(screen.getByLabelText("Turf"), { target: { value: "Green" } });
    fireEvent.click(await screen.findByText("Green Turf", {}, { timeout: 2000 }));
    expect((screen.getByLabelText("Location") as HTMLInputElement).value).toBe("Road 5, Dhanmondi");
    expect(screen.getByTestId("invite-facility")).toHaveTextContent("Green Turf");
    fireEvent.click(submitButton());
    await waitFor(() => expect(actions.sendPlayerInvitation).toHaveBeenCalledWith(expect.objectContaining({ facilityId: "44444444-4444-4444-8444-444444444444", manualVenue: "" })));
  });

  it("sends a manually typed venue without inventing a facility id", async () => {
    actions.sendPlayerInvitation.mockResolvedValue({ ok: true, id: "33333333-3333-4333-8333-333333333333" });
    render(wrap(<SendInvitation username="target" displayName="Target" locale="en" viewer="player" sports={sports} />));
    open();
    fill();
    fireEvent.change(screen.getByLabelText("Turf"), { target: { value: "Neighbourhood ground" } });
    fireEvent.click(submitButton());
    await waitFor(() => expect(actions.sendPlayerInvitation).toHaveBeenCalledWith(expect.objectContaining({ facilityId: null, manualVenue: "Neighbourhood ground", location: "Open field" })));
  });

  it("prefills turf, location, date and time from a booking and sends its id", async () => {
    actions.sendPlayerInvitation.mockResolvedValue({ ok: true, id: "33333333-3333-4333-8333-333333333333" });
    const booking = { bookingId: "55555555-5555-4555-8555-555555555555", facilityId: "44444444-4444-4444-8444-444444444444", facilityName: "Green Turf", facilitySlug: "green-turf", location: "Road 5, Dhanmondi", playDate: tomorrow, playTime: "18:00" };
    render(wrap(<SendInvitation username="target" displayName="Target" locale="en" viewer="player" sports={sports} defaultSport="football" booking={booking} />));
    open();
    expect((screen.getByLabelText("Date") as HTMLInputElement).value).toBe(tomorrow);
    expect((screen.getByLabelText("Playing time") as HTMLInputElement).value).toBe("18:00");
    expect((screen.getByLabelText("Location") as HTMLInputElement).value).toBe("Road 5, Dhanmondi");
    expect(screen.getByTestId("invite-facility")).toHaveTextContent("Green Turf");
    expect(screen.getByText("Details filled in from your booking at Green Turf.")).toBeInTheDocument();
    fireEvent.click(submitButton());
    await waitFor(() => expect(actions.sendPlayerInvitation).toHaveBeenCalledWith(expect.objectContaining({ bookingId: booking.bookingId, facilityId: booking.facilityId, date: tomorrow, time: "18:00", sport: "football" })));
  });

  it("starts empty without a booking and hides the form for one's own profile", () => {
    const { rerender } = render(wrap(<SendInvitation username="target" displayName="Target" locale="en" viewer="player" sports={sports} />));
    open();
    expect((screen.getByLabelText("Date") as HTMLInputElement).value).toBe("");
    expect((screen.getByLabelText("Location") as HTMLInputElement).value).toBe("");
    expect(screen.queryByTestId("invite-facility")).toBeNull();
    rerender(wrap(<SendInvitation username="target" displayName="Target" locale="en" viewer="self" sports={sports} />));
    expect(screen.queryByTestId("send-invitation")).toBeNull();
  });

  it("renders the Bangla labels", () => {
    render(wrap(<SendInvitation username="target" displayName="Target" locale="bn" viewer="player" sports={sports} />, "bn"));
    expect(screen.getByTestId("send-invitation")).toHaveTextContent("আমন্ত্রণ পাঠান");
    open();
    expect(screen.getByLabelText("তারিখ")).toBeInTheDocument();
    expect(within(screen.getByLabelText("খেলা")).getByText("ক্রিকেট")).toBeInTheDocument();
  });
});
