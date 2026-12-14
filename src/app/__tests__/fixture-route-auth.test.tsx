import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import LocaleLayout from "@/app/[locale]/layout";
import { CreateMatchPageContent } from "@/components/matches/CreateMatchPageContent";
import { MatchDetailPageContent } from "@/components/matches/MatchDetailPageContent";
import { useMockAuth } from "@/lib/auth/MockAuthContext";
import { MOCK_SESSIONS } from "@/lib/auth/mock-session";
import { mockMatchService } from "@/lib/data/services/match.service";
import enCommon from "../../../messages/en/common.json";
import enMatches from "../../../messages/en/matches.json";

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
  notFound: vi.fn(),
  useRouter: () => ({ push }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next-intl/server", () => ({
  getMessages: () => ({ common: enCommon, matches: enMatches }),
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

it("allows only the fixture Player to create a match through the localized layout", async () => {
  const { container } = await renderRoute(<CreateMatchPageContent />);
  expect(getAccountSession).not.toHaveBeenCalled();
  expect(screen.getByRole("status")).toHaveTextContent("guest");
  expect(container.querySelector("main form")).toBeNull();
  for (const role of ["owner", "super_admin"] as const) {
    fireEvent.click(screen.getByRole("button", { name: role }));
    expect(screen.getByRole("status")).toHaveTextContent(role);
    expect(container.querySelector("main form")).toBeNull();
  }
  fireEvent.click(screen.getByRole("button", { name: "player" }));
  const form = container.querySelector("main form");
  expect(form).not.toBeNull();
  fireEvent.submit(form!);
  expect(push).toHaveBeenCalledWith(expect.stringMatching(/^\/en\/matches\/.+/));
});

it("does not allow synthetic role changes in connected mode", async () => {
  isFixtureMode.mockReturnValue(false);
  await renderRoute(null);
  expect(getAccountSession).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button", { name: "super_admin" }));
  expect(screen.getByRole("status")).toHaveTextContent("guest");
});

it("renders an organizer without a fixture profile as text rather than a dead link", async () => {
  const matchId = "mock-match-open";
  const match = await mockMatchService.getMatchDetail(matchId, MOCK_SESSIONS.guest);
  expect(match).not.toBeNull();
  await renderRoute(<MatchDetailPageContent matchId={matchId} initialPublicMatch={match} />);
  expect(screen.getByText(match!.organizer.displayName)).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: match!.organizer.displayName })).not.toBeInTheDocument();
});
