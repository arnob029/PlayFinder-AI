import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { createTranslator } from "next-intl";
import { PlayerActivityHistory, PlayerActivityStats } from "./PlayerActivity";
import { parsePlayerActivity, type PlayerActivity } from "@/lib/data/services/player-activity";
import enPlayers from "../../../messages/en/players.json";
import bnPlayers from "../../../messages/bn/players.json";
import enCommon from "../../../messages/en/common.json";
import bnCommon from "../../../messages/bn/common.json";

const raw = {
  xp_points: 1130, level: 3, xp_into_level: 130, matches_completed: 2, rating_count: 2, rating_average: 4.4,
  rating_dimensions: { teamwork: 4.5, punctuality: 4, sportsmanship: 4.5, communication: 4, reliability: 4 },
  recent_matches: [{ sport: "football", title: "Evening football game", district: "Dhaka", played_on: "2026-11-02T12:00:00Z" }],
  recent_reviews: [
    { reviewer_name: "Reviewer One", reviewer_username: "reviewerone", rating: 4.6, comment: "Reliable and positive.", reviewed_on: "2026-11-03T12:00:00Z", sport: "football" },
    { reviewer_name: "Reviewer Two", reviewer_username: null, rating: 3.8, comment: null, reviewed_on: "2026-11-04T12:00:00Z", sport: "football" },
  ],
};
const translators = (locale: "en" | "bn") => {
  const messages = { players: locale === "en" ? enPlayers : bnPlayers, common: locale === "en" ? enCommon : bnCommon } as never;
  return { t: createTranslator({ locale, messages, namespace: "players" } as never) as never, common: createTranslator({ locale, messages, namespace: "common" } as never) as never };
};

describe("player activity summary", () => {
  it("accepts the documented shape and rejects anything else", () => {
    expect(parsePlayerActivity(raw)).toMatchObject({ xpPoints: 1130, level: 3, matchesCompleted: 2, ratingAverage: 4.4 });
    expect(parsePlayerActivity(null)).toBeNull();
    expect(parsePlayerActivity({ ...raw, level: "3" })).toBeNull();
    expect(parsePlayerActivity({ ...raw, recent_reviews: [{ reviewer_name: 5 }] })).toBeNull();
    expect(parsePlayerActivity({ ...raw, rating_average: null, rating_dimensions: null, rating_count: 0, recent_reviews: [] })).toMatchObject({ ratingAverage: null, ratingDimensions: null });
  });
  it.each(["en", "bn"] as const)("renders XP, level, rating, history and reviews in %s without internal wording", (locale) => {
    const activity = parsePlayerActivity(raw) as PlayerActivity; const { t, common } = translators(locale);
    render(<><PlayerActivityStats activity={activity} t={t} /><PlayerActivityHistory activity={activity} locale={locale} t={t} common={common} /></>);
    expect(screen.getByTestId("activity-rating")).toHaveTextContent("4.4 / 5");
    expect(screen.getByTestId("activity-level")).toHaveTextContent("3");
    expect(screen.getByTestId("activity-matches")).toHaveTextContent("2");
    expect(screen.getByText("1130 XP")).toBeInTheDocument();
    expect(screen.getByText("Evening football game")).toBeInTheDocument();
    expect(screen.getByText("Reviewer One")).toBeInTheDocument();
    expect(screen.getByText("Reliable and positive.")).toBeInTheDocument();
    expect(screen.getAllByRole("progressbar")).toHaveLength(1);
    expect(document.body.textContent).not.toMatch(/synthetic|demo|fake|sample|mock|dummy|seed|test/i);
  });
  it.each(["en", "bn"] as const)("shows honest empty states for a player without activity in %s", (locale) => {
    const activity = parsePlayerActivity({ ...raw, xp_points: 0, level: 1, xp_into_level: 0, matches_completed: 0, rating_count: 0, rating_average: null, rating_dimensions: null, recent_matches: [], recent_reviews: [] }) as PlayerActivity;
    const { t, common } = translators(locale);
    render(<><PlayerActivityStats activity={activity} t={t} /><PlayerActivityHistory activity={activity} locale={locale} t={t} common={common} /></>);
    expect(screen.getAllByRole("status")).toHaveLength(2);
    expect(screen.getByTestId("activity-matches")).toHaveTextContent("0");
    expect(screen.queryByRole("heading", { level: 3 })).not.toBeInTheDocument();
  });
});
