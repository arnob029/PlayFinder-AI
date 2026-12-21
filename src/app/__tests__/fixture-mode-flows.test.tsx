import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import LocaleLayout from "@/app/[locale]/layout";
import { MatchDetailPageContent } from "@/components/matches/MatchDetailPageContent";
import { useMockAuth } from "@/lib/auth/MockAuthContext";
import { MOCK_SESSIONS } from "@/lib/auth/mock-session";
import { mockMatchService } from "@/lib/data/services/match.service";
import enCommon from "../../../messages/en/common.json";
import enMatches from "../../../messages/en/matches.json";
import enDashboard from "../../../messages/en/dashboard.json";
import enPlayers from "../../../messages/en/players.json";
import enFacility from "../../../messages/en/facility.json";
import enAuth from "../../../messages/en/auth.json";
import { PlayerDashboardContent } from "@/components/dashboards/PlayerDashboardContent";
import { useOptionalPlatformStore } from "@/lib/data/PlatformStoreContext";

const { isFixtureMode, getAccountSession, push } = vi.hoisted(() => ({
  isFixtureMode: vi.fn(),
  getAccountSession: vi.fn(),
  push: vi.fn(),
}));

vi.mock("next/font/google", () => {
  const font = () => ({ variable: "" });
  return { Inter: font, JetBrains_Mono: font, Manrope: font, Noto_Sans_Bengali: font };
});
vi.mock("next/navigation", () => ({
  usePathname: () => "/en/dashboard",
  notFound: vi.fn(),
  useRouter: () => ({ push }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next-intl/server", () => ({
  getMessages: () => ({ common: enCommon, matches: enMatches, dashboard: enDashboard, players: enPlayers, facility: enFacility, auth: enAuth }),
  setRequestLocale: vi.fn(),
}));
vi.mock("@/lib/supabase/config", () => ({ isFixtureMode }));
vi.mock("@/lib/auth/account-session", () => ({ getAccountSession }));
vi.mock("@/lib/auth/actions", () => ({ signOut: vi.fn() }));
vi.mock("@/components/navigation/GlobalHeader", () => ({ GlobalHeader: () => null }));
vi.mock("@/components/navigation/PageBackButton", () => ({ PageBackButton: () => null }));
vi.mock("@/components/navigation/Footer", () => ({ Footer: () => null }));

function RoleControls() {
  const { session, setRole } = useMockAuth();
  return (
    <>
      <output>{session.role}</output>
      {(["player", "owner", "super_admin"] as const).map((role) => (
        <button key={role} type="button" onClick={() => setRole(role)}>{role}</button>
      ))}
    </>
  );
}

async function renderRoute(children: React.ReactNode) {
  return render(await LocaleLayout({
    children: <><RoleControls />{children}</>,
    params: Promise.resolve({ locale: "en" }),
  }));
}

beforeEach(() => {
  vi.clearAllMocks();
  isFixtureMode.mockReturnValue(true);
  getAccountSession.mockResolvedValue({ ...MOCK_SESSIONS.guest, isMockSession: false });
});

const m = enMatches.detail;
const matchFor = (id: string) => mockMatchService.getMatchDetail(id, MOCK_SESSIONS.guest);

it("fixture Match Details: a guest is asked to log in, never shown venue details", async () => {
  const match = await matchFor("mock-match-open");
  await renderRoute(<MatchDetailPageContent matchId="mock-match-open" initialPublicMatch={match} />);
  expect(screen.getByRole("link", { name: m.login_to_join })).toBeInTheDocument();
  expect(screen.queryByText(/Private venue/)).not.toBeInTheDocument();
});

it("fixture Match Details: a signed-in non-participant can request to join and then sees the pending state", async () => {
  const match = await matchFor("mock-match-open");
  await renderRoute(<MatchDetailPageContent matchId="mock-match-open" initialPublicMatch={match} />);
  fireEvent.click(screen.getByRole("button", { name: "owner" }));
  fireEvent.click(screen.getByRole("button", { name: m.join_cta }));
  expect(screen.getByText(m.request_cta)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: m.join_cta })).not.toBeInTheDocument();
});

it("fixture Match Details: a confirmed Player sees venue, roster and the review section but no organizer controls", async () => {
  const match = await matchFor("mock-match-open");
  await renderRoute(<MatchDetailPageContent matchId="mock-match-open" initialPublicMatch={match} />);
  fireEvent.click(screen.getByRole("button", { name: "player" }));
  expect(screen.getByText(/Private venue/)).toBeInTheDocument();
  expect(screen.getByText(m.review_cta, { selector: "h2" })).toBeInTheDocument();
  expect(screen.queryByText(m.organizer_controls)).not.toBeInTheDocument();
});

function CreateThenOpen({ onCreated }: { onCreated: (id: string) => void }) {
  const store = useOptionalPlatformStore();
  return <button type="button" onClick={() => onCreated(store!.createMatch({
    sport: "football", area: "Dhanmondi", district: "Dhaka", division: "Dhaka", bookingId: null,
    date: "2030-01-15", startTime: "18:00", endTime: "19:30", requiredPlayers: 10, skillLevel: "intermediate",
    description: "Created in a local test.", exactVenueDetails: "Pitch 1", meetingInstructions: "Gate",
} as never).matchId)}>create-match</button>;
}

it("fixture Match Details: the organizer of a Player-created match gets the management controls", async () => {
  let created = "";
  const { rerender } = await renderRoute(<CreateThenOpen onCreated={(id) => { created = id; }} />);
  fireEvent.click(screen.getByRole("button", { name: "player" }));
  fireEvent.click(screen.getByRole("button", { name: "create-match" }));
  expect(created).not.toBe("");
  rerender(await LocaleLayout({
    children: <><RoleControls /><CreateThenOpen onCreated={() => {}} /><MatchDetailPageContent matchId={created} initialPublicMatch={null} /></>,
    params: Promise.resolve({ locale: "en" }),
  }));
  expect(screen.getByText(m.organizer_controls)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: m.update_status })).toBeInTheDocument();
});

it("fixture dashboard: Mark all read clears every unread notification at once, and single marks clear one", async () => {
  await renderRoute(<PlayerDashboardContent section="notifications" />);
  fireEvent.click(screen.getByRole("button", { name: "player" }));
  const checks = () => screen.queryAllByRole("button", { name: "✓" });
  const unread = checks().length;
  expect(unread).toBeGreaterThan(0);
  if (unread > 1) {
    fireEvent.click(checks()[0]);
    expect(checks()).toHaveLength(unread - 1);
  }
  fireEvent.click(screen.getByRole("button", { name: enDashboard.actions.mark_all_read }));
  expect(checks()).toHaveLength(0);
});
