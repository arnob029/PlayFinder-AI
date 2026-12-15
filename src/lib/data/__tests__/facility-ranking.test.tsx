import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import source from "../../../../tools/staging-intake/appendix-a-facilities.json";
import type { DiscoverFilters, FacilitySummary } from "../contracts";
import { rankFacilities } from "../facility-ranking";
import { DiscoverPageContent } from "@/components/discover/DiscoverPageContent";

vi.mock("@/components/map/FacilityMap", () => ({ FacilityMap: () => null }));
vi.mock("@/lib/data/PlatformStoreContext", () => ({ useOptionalPlatformStore: () => null }));

// Supplied source snapshot for contract tests, not proof of live staging acceptance.
// No missing facility facts are invented; all unavailable values stay null/empty.
const facilities: FacilitySummary[] = source.map((row) => ({
  facilityId: row.slug, slug: row.slug, name: row.name, division: row.division,
  district: row.district, area: row.area, sports: row.sports, amenities: [],
  verifiedType: "commercial_turf", verificationStatus: "pending_verification",
  ownerId: null, priceFrom: null, ratingAvg: null, imageUrl: null, currency: "BDT",
}));

describe("complete catalog preference ranking", () => {
  it.each<{ preferences: DiscoverFilters; first: string; matched: number }>([
    { preferences: {}, first: "ashrafpur-turf-swimming-zone-cumilla", matched: 0 },
    { preferences: { sport: "cricket", division: "Dhaka" }, first: "turf-nation-tejgaon", matched: 2 },
    { preferences: { sport: "cricket", district: "Cumilla", area: "Ashrafpur" }, first: "ashrafpur-turf-swimming-zone-cumilla", matched: 3 },
    { preferences: { division: "Sylhet", district: "Habiganj", area: "Bahubal" }, first: "doctors-sports-arena-bahubal", matched: 3 },
    { preferences: { sport: "cricket", district: "Rajshahi" }, first: "rajshahi-turf-chondrima", matched: 2 },
  ])("ranks all 20 for $preferences", ({ preferences, first, matched }) => {
    const ranked = rankFacilities(facilities, preferences);
    expect(ranked).toHaveLength(20);
    expect(new Set(ranked.map((entry) => entry.facility.slug))).toEqual(new Set(source.map((row) => row.slug)));
    expect(ranked[0].facility.slug).toBe(first);
    expect(ranked[0].matched).toBe(matched);
    expect(ranked.map((entry) => entry.rank)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(ranked.map((entry) => entry.matched)).toEqual(ranked.map((entry) => entry.matched).sort((a, b) => b - a));
    expect(rankFacilities([...facilities].reverse(), preferences)).toEqual(ranked);
    expect([...ranked.slice(0, 7), ...ranked.slice(7, 14), ...ranked.slice(14)]).toEqual(ranked);
  });

  it("never rewards missing prices, ratings, ground type or amenities", () => {
    const ranked = rankFacilities(facilities, { priceMax: 100000, ratingMin: 4, groundType: "indoor_turf", amenities: ["parking"] });
    expect(ranked.every((entry) => entry.matched === 0 && entry.total === 4)).toBe(true);
  });

  it("reranks immediately, retains all 20, and restricts only on explicit request", () => {
    render(<DiscoverPageContent facilities={[]} pendingFacilities={facilities} markers={[]} locale="en" useFixtureStore={false} />);
    const firstSlug = () => within(screen.getAllByRole("article")[0]).getByRole("heading").textContent;
    expect(firstSlug()).toBe("Ashrafpur Turf & Swimming Zone");
    fireEvent.change(screen.getByLabelText("Sport", { exact: true }), { target: { value: "cricket" } });
    fireEvent.change(screen.getByLabelText("Division", { exact: true }), { target: { value: "Dhaka" } });
    expect(screen.getAllByRole("article")).toHaveLength(20);
    expect(firstSlug()).toBe("Turf Nation");
    expect(within(screen.getAllByRole("article")[0]).getByText("Rank 1 · 2/2 preferences matched")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "Only show facilities matching every selected preference" }));
    expect(screen.getAllByRole("article")).toHaveLength(1);
    fireEvent.click(screen.getByRole("checkbox", { name: "Only show facilities matching every selected preference" }));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Cumilla" } });
    expect(screen.getAllByRole("article")).toHaveLength(5);
  });

  it("makes actual source areas selectable even when absent from the administrative lookup", () => {
    render(<DiscoverPageContent facilities={[]} pendingFacilities={facilities} markers={[]} locale="en" useFixtureStore={false} />);
    fireEvent.change(screen.getByLabelText("District", { exact: true }), { target: { value: "Cumilla" } });
    expect(screen.getByRole("option", { name: "Ashrafpur" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Area", { exact: true }), { target: { value: "Ashrafpur" } });
    expect(within(screen.getAllByRole("article")[0]).getByRole("heading")).toHaveTextContent("Ashrafpur Turf & Swimming Zone");
    expect(screen.getAllByRole("article")).toHaveLength(20);
  });
});
