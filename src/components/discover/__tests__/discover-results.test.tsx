import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { FacilitySummary } from "@/lib/data/contracts";
import { compareByRating, sortByRating } from "@/lib/data/facility-sorting";
import en from "../../../../messages/en/discover.json";
import bn from "../../../../messages/bn/discover.json";
import { DiscoverPageContent } from "../DiscoverPageContent";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn() }) }));
vi.mock("@/components/map/FacilityMap", () => ({ FacilityMap: () => null }));
vi.mock("@/lib/data/PlatformStoreContext", () => ({ useOptionalPlatformStore: () => null }));

// Synthetic fixtures for behaviour tests only; not facility data.
const make = (name: string, ratingAvg: number | null, extra: Partial<FacilitySummary> = {}): FacilitySummary => ({
  facilityId: name, slug: name.toLowerCase().replace(/\W+/g, "-"), name, ownerId: null, area: "Area", district: "Dhaka", division: "Dhaka",
  sports: ["football"], amenities: [], verifiedType: "commercial_turf", verificationStatus: "active", ratingAvg, priceFrom: 100000,
  currency: "BDT", imageUrl: null, ...extra,
});
const catalog = [
  make("Delta Unrated", null),
  make("Bravo Four", 4),
  make("Alpha Five", 5),
  make("Charlie Four", 4),
  make("Echo Cricket", 3.5, { sports: ["cricket"], district: "Cumilla", division: "Chattogram" }),
  make("Foxtrot Unrated Cricket", null, { sports: ["cricket"], district: "Cumilla", division: "Chattogram" }),
];
const names = () => screen.queryAllByRole("article").map((card) => within(card).getByRole("heading", { level: 3 }).textContent);
const open = (locale: "en" | "bn" = "en") => render(<DiscoverPageContent facilities={catalog} markers={[]} locale={locale} useFixtureStore={false} />);

describe("rating order", () => {
  it("puts the highest rating first, unrated last, with a fixed tie order", () => {
    expect(sortByRating(catalog).map((f) => f.name)).toEqual(["Alpha Five", "Bravo Four", "Charlie Four", "Echo Cricket", "Delta Unrated", "Foxtrot Unrated Cricket"]);
  });
  it("does not depend on the input order, so every page of results agrees", () => {
    const expected = sortByRating(catalog).map((f) => f.slug);
    expect(sortByRating([...catalog].reverse()).map((f) => f.slug)).toEqual(expected);
    expect(sortByRating([...catalog].sort(() => 0.5 - Math.random())).map((f) => f.slug)).toEqual(expected);
  });
  it("never treats a missing rating as a rating, not even 0", () => {
    expect(compareByRating(make("A", null), make("B", 0))).toBeGreaterThan(0);
    expect(compareByRating(make("A", 0), make("B", null))).toBeLessThan(0);
  });
});

describe("Discover results", () => {
  it("lists facilities by rating with no rank numbers anywhere", () => {
    open();
    expect(names()).toEqual(["Alpha Five", "Bravo Four", "Charlie Four", "Echo Cricket", "Delta Unrated", "Foxtrot Unrated Cricket"]);
    expect(document.body.textContent).not.toMatch(/\bRank\b|#\d|preferences matched/i);
    expect(screen.queryByRole("checkbox", { name: /matching every selected preference/i })).toBeNull();
  });
  it("shows only matching facilities, still highest rating first", () => {
    open();
    fireEvent.change(screen.getByLabelText("Sport", { exact: true }), { target: { value: "cricket" } });
    expect(names()).toEqual(["Echo Cricket", "Foxtrot Unrated Cricket"]);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "unrated" } });
    expect(names()).toEqual(["Foxtrot Unrated Cricket"]);
  });
  it("applies the minimum rating without admitting unrated facilities", () => {
    open();
    fireEvent.change(screen.getByLabelText(/rating/i), { target: { value: "4" } });
    expect(names()).toEqual(["Alpha Five", "Bravo Four", "Charlie Four"]);
  });

  describe.each([["en", en], ["bn", bn]] as const)("no match, %s", (locale, messages) => {
    const emptyState = () => screen.getByText(messages.no_match.title).parentElement as HTMLElement;
    it("shows the empty state for a search that matches nothing and keeps the search text", () => {
      open(locale);
      fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz-no-such-turf" } });
      expect(names()).toEqual([]);
      expect(within(emptyState()).getByRole("heading")).toHaveTextContent(messages.no_match.title);
      expect(emptyState()).toHaveTextContent(messages.no_match.message);
      expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe("zzz-no-such-turf");
    });
    it("shows it for a single filter with no match, and keeps the filter", () => {
      open(locale);
      fireEvent.change(screen.getByLabelText(messages.filter.sport, { exact: true }), { target: { value: "badminton" } });
      expect(names()).toEqual([]);
      expect(within(emptyState()).getByRole("heading")).toHaveTextContent(messages.no_match.title);
      expect((screen.getByLabelText(messages.filter.sport, { exact: true }) as HTMLSelectElement).value).toBe("badminton");
    });
    it("shows it for combined filters that each match something alone, and keeps every input", () => {
      open(locale);
      fireEvent.change(screen.getByLabelText(messages.filter.sport, { exact: true }), { target: { value: "cricket" } });
      expect(names()).toHaveLength(2);
      fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Alpha" } });
      expect(names()).toEqual([]);
      expect(within(emptyState()).getByRole("heading")).toHaveTextContent(messages.no_match.title);
      expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe("Alpha");
      expect((screen.getByLabelText(messages.filter.sport, { exact: true }) as HTMLSelectElement).value).toBe("cricket");
    });
    it("shows no unrelated facility alongside the empty state, and recovers when the filters change", () => {
      open(locale);
      fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
      expect(screen.queryAllByRole("article")).toHaveLength(0);
      fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Alpha" } });
      expect(names()).toEqual(["Alpha Five"]);
      expect(screen.queryByText(messages.no_match.title)).toBeNull();
    });
  });

  it("states the empty-state wording the product asked for", () => {
    expect(en.no_match.title).toBe("No turf available");
    expect(bn.no_match.title).toBe("কোনো টার্ফ পাওয়া যায়নি");
  });
  it("shows the empty state when the catalog itself has no facilities", () => {
    render(<DiscoverPageContent facilities={[]} markers={[]} locale="en" useFixtureStore={false} />);
    expect(screen.getByRole("heading", { name: "No turf available" })).toBeInTheDocument();
  });
});
