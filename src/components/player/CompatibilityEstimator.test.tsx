import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, expect, it, vi } from "vitest";
import common from "../../../messages/en/common.json";
import players from "../../../messages/en/players.json";
import { CompatibilityEstimator } from "./CompatibilityEstimator";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function submit(omitted?: string) {
  const { container } = render(
    <NextIntlClientProvider locale="en" messages={{ common, players }}>
      <CompatibilityEstimator locale="en" />
    </NextIntlClientProvider>,
  );
  const details = container.querySelector("details")!;
  details.open = true;
  const form = details.querySelector("form")!;
  const fields = {
    positionA: "forward", positionB: "defender", styleA: "balanced", styleB: "attacking",
    skill_gap: "1", experience_gap_years: "3", availability_overlap_ratio: "0.5", distance_km: "8",
    previous_shared_matches: "0", average_reliability_score: "0.9",
  };
  for (const [name, value] of Object.entries(fields)) {
    if (name !== omitted) fireEvent.change(form.querySelector(`[name="${name}"]`)!, { target: { value } });
  }
  if (omitted) fireEvent.submit(form);
  else fireEvent.click(within(form).getByRole("button", { name: "Calculate compatibility" }));
}

it("sends only the ten aggregate fields and displays a genuine model result", async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json({ source: "fastapi", modelVersion: "player-synergy-rf-prototype-1.0.0", compatibilityScore: 45 }));
  vi.stubGlobal("fetch", fetch);
  submit();
  expect(await screen.findByRole("status")).toHaveTextContent("Compatibility score: 45/100");
  const [path, init] = fetch.mock.calls[0];
  expect(path).toBe("/api/ai/synergy");
  expect(JSON.parse(init.body)).toEqual({ features: {
    sport: "football", position_pair: "defender__forward", playing_style_pair: "attacking__balanced",
    skill_gap: 1, experience_gap_years: 3, availability_overlap_ratio: 0.5, distance_km: 8,
    previous_shared_matches: 0, prior_teamwork_rating: null, average_reliability_score: 0.9,
  } });
});

it("rejects missing numeric features before the request", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  submit("skill_gap");
  expect(await screen.findByRole("alert")).toHaveTextContent("Check the inputs and try again.");
  expect(fetch).not.toHaveBeenCalled();
});

it.each([
  () => new Response(null, { status: 503 }),
  () => Response.json({ source: "fastapi", modelVersion: "test", compatibilityScore: 101 }),
  () => Response.json({ source: "fastapi", compatibilityScore: 45 }),
])("keeps unavailable or malformed model responses out of the score display", async (respond) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(respond()));
  submit();
  expect(await screen.findByRole("alert")).toHaveTextContent("The compatibility model is unavailable.");
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
});

it("rejects a fallback response instead of presenting it as trained model output", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ source: "rule_fallback", compatibilityScore: 45 })));
  submit();
  expect(await screen.findByRole("alert")).toHaveTextContent("The compatibility model is unavailable.");
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
});
