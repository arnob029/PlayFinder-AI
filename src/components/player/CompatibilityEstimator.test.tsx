import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, expect, it, vi } from "vitest";
import enCommon from "../../../messages/en/common.json";
import enPlayers from "../../../messages/en/players.json";
import bnCommon from "../../../messages/bn/common.json";
import bnPlayers from "../../../messages/bn/players.json";
import type { CompatibilityPlayerBrief } from "@/lib/ai/compatibility";
import { CompatibilityEstimator } from "./CompatibilityEstimator";
import { CompatibilityProvider } from "./CompatibilityProvider";
import { PlayerRecommendations } from "./PlayerRecommendations";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const viewer: CompatibilityPlayerBrief = {
  username: "viewer_one", displayName: "Viewer One", avatarUrl: null, skillLevel: "intermediate", sports: ["football", "cricket", "badminton"],
  position: null, positions: { football: ["midfielder"], cricket: ["batter"], badminton: ["doubles"] }, district: "Dhaka",
  xpPoints: 120, level: 1, matchesCompleted: 3, ratingAverage: 4.5, ratingCount: 2,
};
const partner = { ...viewer, username: "partner_two", displayName: "Partner Two", skillLevel: "advanced", ratingAverage: null, ratingCount: 0, xpPoints: 40 };
const features = {
  sport: "football", position_pair: "defender__forward", skill_gap: 1, experience_gap_years: 2, availability_overlap_ratio: 0.5, distance_km: 6.5,
  previous_shared_matches: 0, prior_teamwork_rating: null, average_reliability_score: 0.9, playing_style_pair: "attacking__balanced",
};
const recommended = [
  { username: "partner_two", displayName: "Partner Two", skillLevel: "advanced", preferredDistrict: "Dhaka", score: 70, skillGap: 1, availabilityOverlap: 0.5, ratingAverage: 4.2, ratingCount: 5 },
  { username: "partner_three", displayName: "Partner Three", skillLevel: "beginner", preferredDistrict: "Dhaka", score: 55, skillGap: 1, availabilityOverlap: 0.4 },
];

function mockApi(overrides: { compat?: () => Response; recs?: () => Response } = {}) {
  const fetch = vi.fn(async (url: string) => {
    if (url === "/api/ai/recommendations") return overrides.recs?.() ?? Response.json({ candidateCount: 2, players: recommended });
    if (url === "/api/ai/compatibility") return overrides.compat?.() ?? Response.json({ sport: "football", score: 61, modelVersion: "player-synergy-rf-prototype-1.0.0", features, viewer, candidate: partner });
    throw new Error(`unexpected ${url}`);
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

function setup(locale: "en" | "bn" = "en", withList = false, who: CompatibilityPlayerBrief | null = viewer) {
  const messages = locale === "en" ? { common: enCommon, players: enPlayers } : { common: bnCommon, players: bnPlayers };
  return render(
    <NextIntlClientProvider locale={locale} messages={messages}>
      <CompatibilityProvider>
        {withList && <PlayerRecommendations locale={locale} manual={<p>Manual</p>} />}
        <CompatibilityEstimator locale={locale} viewer={who} />
      </CompatibilityProvider>
    </NextIntlClientProvider>,
  );
}
const calls = (fetch: ReturnType<typeof mockApi>, url: string) => (fetch.mock.calls as unknown as [string, RequestInit | undefined][]).filter(([u]) => u === url);

it("identifies the signed-in player automatically and needs no manual player entry", () => {
  mockApi();
  setup();
  const you = screen.getByTestId("compat-you");
  expect(within(you).getByText("Viewer One")).toBeInTheDocument();
  expect(you).toHaveTextContent("Football · Intermediate · Midfielder");
  expect(you).toHaveTextContent("Level 1");
  expect(you).toHaveTextContent("120 XP");
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
  expect(document.body.textContent).not.toMatch(/@example|email|phone/i);
});

it("direct access loads the existing AI recommendations and selecting a card compares that exact player", async () => {
  const fetch = mockApi();
  setup();
  fireEvent.click(screen.getByRole("button", { name: "Show recommended players" }));
  const cards = await screen.findAllByRole("button", { name: "Compare Compatibility" });
  expect(cards).toHaveLength(2);
  expect(calls(fetch, "/api/ai/recommendations")[0]?.[1]).toMatchObject({ body: JSON.stringify({ sport: "football", position: "", skill: "", district: "", style: "" }) });
  fireEvent.click(cards[0]);
  expect(await screen.findByTestId("compat-score")).toHaveTextContent("61/100");
  expect(JSON.parse(String(calls(fetch, "/api/ai/compatibility")[0]?.[1]?.body))).toEqual({ username: "partner_two", sport: "football" });
  expect(within(screen.getByTestId("compat-partner")).getByText("Partner Two")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "View player profile" })).toHaveAttribute("href", "/en/players/partner_two?sport=football");
  expect(screen.getByRole("link", { name: "Invite to match" })).toHaveAttribute("href", "/en/players/partner_two?sport=football");
});

it("Compare Compatibility on the AI Recommendation list selects the exact player without a second recommendation request", async () => {
  const fetch = mockApi();
  setup("en", true);
  fireEvent.click(screen.getByRole("button", { name: "AI Recommendation" }));
  fireEvent.click(screen.getByRole("button", { name: "Find recommended Players" }));
  const compare = await screen.findAllByRole("button", { name: "Compare Compatibility" });
  fireEvent.click(compare[1]);
  await screen.findByTestId("compat-score");
  expect(JSON.parse(String(calls(fetch, "/api/ai/compatibility")[0]?.[1]?.body))).toEqual({ username: "partner_three", sport: "football" });
  expect(calls(fetch, "/api/ai/recommendations")).toHaveLength(1);
  expect(screen.getByRole("button", { name: "Selected for comparison" })).toBeInTheDocument();
});

it("shows only the football purposes for football and no cricket or badminton options", async () => {
  mockApi();
  setup();
  fireEvent.click(screen.getByRole("button", { name: "Show recommended players" }));
  fireEvent.click((await screen.findAllByRole("button", { name: "Compare Compatibility" }))[0]);
  await screen.findByTestId("compat-score");
  expect(screen.getAllByRole("radio").map((r) => (r as HTMLInputElement).value)).toEqual(["team_combination", "regular_teammate", "practice_partner"]);
  expect(screen.queryByText("Batting partnership")).not.toBeInTheDocument();
  expect(screen.queryByText("Doubles partnership")).not.toBeInTheDocument();
});

it.each([
  ["cricket", ["batting_partnership", "bowling_combination", "overall_team"], "batter__bowler", "Batting style is not stored"],
  ["badminton", ["doubles_partnership", "practice_partner", "practice_opponent"], "doubles__doubles", "Front-court or back-court preference is not stored"],
] as const)("%s uses its own purposes and states unsupported inputs instead of inventing them", async (sport, purposes, pair, note) => {
  mockApi({ compat: () => Response.json({ sport, score: 48, modelVersion: "player-synergy-rf-prototype-1.0.0", features: { ...features, sport, position_pair: pair }, viewer, candidate: partner }) });
  setup();
  fireEvent.change(screen.getByLabelText("Sport to compare"), { target: { value: sport } });
  fireEvent.click(screen.getByRole("button", { name: "Show recommended players" }));
  fireEvent.click((await screen.findAllByRole("button", { name: "Compare Compatibility" }))[0]);
  await screen.findByTestId("compat-score");
  expect(screen.getAllByRole("radio").map((r) => (r as HTMLInputElement).value)).toEqual(purposes);
  expect(screen.getByRole("note")).toHaveTextContent(note);
  expect(screen.queryByText("Team combination")).not.toBeInTheDocument();
});

it("changing the purpose keeps the same model score and never refetches or fabricates history", async () => {
  const fetch = mockApi();
  setup();
  fireEvent.click(screen.getByRole("button", { name: "Show recommended players" }));
  fireEvent.click((await screen.findAllByRole("button", { name: "Compare Compatibility" }))[0]);
  await screen.findByTestId("compat-score");
  fireEvent.click(screen.getByRole("radio", { name: /Practice partner/ }));
  expect(screen.getByTestId("compat-score")).toHaveTextContent("61/100");
  expect(calls(fetch, "/api/ai/compatibility")).toHaveLength(1);
  const result = screen.getByTestId("compat-result");
  expect(result).toHaveTextContent("Similar skill level");
  fireEvent.click(screen.getByRole("radio", { name: /Team combination/ }));
  expect(result).toHaveTextContent("No shared match history is recorded yet");
  expect(result).not.toHaveTextContent(/confirmed shared match/);
});

it("explains a different-sport or ineligible pair instead of scoring it", async () => {
  mockApi({ compat: () => Response.json({ error: "not_eligible" }, { status: 404 }) });
  setup();
  fireEvent.click(screen.getByRole("button", { name: "Show recommended players" }));
  fireEvent.click((await screen.findAllByRole("button", { name: "Compare Compatibility" }))[0]);
  expect(await screen.findByRole("alert")).toHaveTextContent("cannot be compared in this sport");
  expect(screen.queryByTestId("compat-score")).not.toBeInTheDocument();
});

it.each([
  ["model", 503, "AI predictions are temporarily unavailable. No substitute score is shown."],
  ["profile_incomplete", 422, "Complete your sport, position, district and availability profile"],
  ["database", 503, "Player data is temporarily unavailable."],
])("shows the %s error with no score", async (code, status, text) => {
  mockApi({ compat: () => Response.json({ error: code }, { status }) });
  setup();
  fireEvent.click(screen.getByRole("button", { name: "Show recommended players" }));
  fireEvent.click((await screen.findAllByRole("button", { name: "Compare Compatibility" }))[0]);
  expect(await screen.findByRole("alert")).toHaveTextContent(text);
  expect(screen.queryByTestId("compat-score")).not.toBeInTheDocument();
});

it("rejects a malformed model response and a network failure without showing a score", async () => {
  mockApi({ compat: () => Response.json({ score: 101, modelVersion: "x", features, viewer, candidate: partner }) });
  setup();
  fireEvent.click(screen.getByRole("button", { name: "Show recommended players" }));
  fireEvent.click((await screen.findAllByRole("button", { name: "Compare Compatibility" }))[0]);
  expect(await screen.findByRole("alert")).toHaveTextContent("No substitute score");
  cleanup();
  vi.stubGlobal("fetch", vi.fn(async (url: string) => { if (url === "/api/ai/recommendations") return Response.json({ candidateCount: 1, players: recommended }); throw new TypeError("offline"); }));
  setup();
  fireEvent.click(screen.getByRole("button", { name: "Show recommended players" }));
  fireEvent.click((await screen.findAllByRole("button", { name: "Compare Compatibility" }))[0]);
  expect(await screen.findByRole("alert")).toHaveTextContent("could not reach the service");
});

it("shows loading, empty and error states for the recommendation list", async () => {
  mockApi({ recs: () => Response.json({ candidateCount: 0, players: [] }) });
  setup();
  fireEvent.click(screen.getByRole("button", { name: "Show recommended players" }));
  expect(await screen.findByRole("status")).toHaveTextContent("No recommended players are available for this sport yet.");
  cleanup();
  mockApi({ recs: () => Response.json({ error: "setup_required" }, { status: 503 }) });
  setup();
  fireEvent.click(screen.getByRole("button", { name: "Show recommended players" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("awaiting activation");
});

it("shows honest states for a signed-out viewer or a profile without a supported sport", () => {
  mockApi();
  setup("en", false, null);
  expect(screen.getByRole("status")).toHaveTextContent("Sign in with a Player account");
  cleanup();
  setup("en", false, { ...viewer, sports: ["tennis"] });
  expect(screen.getByRole("status")).toHaveTextContent("Add a sport and position to your profile");
});

it("renders the whole flow in Bengali with no English fallback text", async () => {
  mockApi();
  setup("bn");
  fireEvent.click(screen.getByRole("button", { name: "সুপারিশকৃত খেলোয়াড় দেখান" }));
  fireEvent.click((await screen.findAllByRole("button", { name: "সামঞ্জস্য তুলনা করুন" }))[0]);
  expect(await screen.findByTestId("compat-score")).toHaveTextContent("৬১/১০০");
  const text = screen.getByTestId("compat-result").textContent ?? "";
  expect(text).toContain("সামঞ্জস্য");
  expect(text).not.toMatch(/Compatibility|Strengths|Potential challenges|No shared match/);
  await waitFor(() => expect(screen.getAllByRole("radio")).toHaveLength(3));
  expect(screen.getByRole("link", { name: "খেলোয়াড়ের প্রোফাইল দেখুন" })).toHaveAttribute("href", "/bn/players/partner_two?sport=football");
});

it("uses correct singular and plural wording for the experience difference", async () => {
  mockApi({ compat: () => Response.json({ sport: "football", score: 61, modelVersion: "player-synergy-rf-prototype-1.0.0", features: { ...features, experience_gap_years: 1 }, viewer, candidate: partner }) });
  setup();
  fireEvent.click(screen.getByRole("button", { name: "Show recommended players" }));
  fireEvent.click((await screen.findAllByRole("button", { name: "Compare Compatibility" }))[0]);
  await screen.findByTestId("compat-score");
  fireEvent.click(screen.getByRole("radio", { name: /Practice partner/ }));
  expect(screen.getByTestId("compat-result")).toHaveTextContent("about 1 year apart");
  expect(screen.getByTestId("compat-result")).not.toHaveTextContent("1 years");
});

it("labels the score as general pair compatibility and shows that the purpose only changes the highlighted findings", async () => {
  mockApi();
  setup();
  fireEvent.click(screen.getByRole("button", { name: "Show recommended players" }));
  fireEvent.click((await screen.findAllByRole("button", { name: "Compare Compatibility" }))[0]);
  const score = await screen.findByTestId("compat-score");
  const result = screen.getByTestId("compat-result");
  expect(result).toHaveTextContent("General compatibility of this pair");
  expect(result).toHaveTextContent("One AI score for the two players, the same for every purpose");
  expect(result).toHaveTextContent("Findings highlighted for Team combination");
  fireEvent.click(screen.getByRole("radio", { name: /Regular teammate/ }));
  expect(result).toHaveTextContent("Findings highlighted for Regular teammate");
  expect(score).toHaveTextContent("61/100");
  expect(result).toHaveTextContent("Level, XP and rating are shown for context only. They are not inputs to the AI score.");
});

it("never presents the default reliability value as a player finding", async () => {
  mockApi();
  setup();
  fireEvent.click(screen.getByRole("button", { name: "Show recommended players" }));
  fireEvent.click((await screen.findAllByRole("button", { name: "Compare Compatibility" }))[0]);
  await screen.findByTestId("compat-score");
  const result = screen.getByTestId("compat-result");
  expect(result).toHaveTextContent("Reliability is not recorded from attendance yet");
  expect(result).not.toHaveTextContent(/reliable|90%|0\.9/i);
  for (const factor of result.querySelectorAll("li[data-status]")) expect(factor.textContent).not.toMatch(/reliab/i);
});

it("explains the same score/purpose relationship in Bengali", async () => {
  mockApi();
  setup("bn");
  fireEvent.click(screen.getByRole("button", { name: "সুপারিশকৃত খেলোয়াড় দেখান" }));
  fireEvent.click((await screen.findAllByRole("button", { name: "সামঞ্জস্য তুলনা করুন" }))[0]);
  await screen.findByTestId("compat-score");
  const text = screen.getByTestId("compat-result").textContent ?? "";
  expect(text).toContain("এই জুটির সামগ্রিক সামঞ্জস্য");
  expect(text).toContain("দুজন খেলোয়াড়ের জন্য একটিই এআই স্কোর, সব উদ্দেশ্যে একই");
  expect(text).toContain("উপস্থিতির ভিত্তিতে নির্ভরযোগ্যতা এখনো রেকর্ড করা হয় না");
  expect(text).toContain("এগুলো এআই স্কোরের ইনপুট নয়");
});
