import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

import type { FacilitySummary } from "@/lib/data/contracts";
import type { MapMarker } from "@/components/map/types";
import { BANGLADESH_DIVISIONS, findDistrictBySlugOrName, getDistrictAreas } from "@/lib/data/bangladesh-locations";
import { parseDiscoverPriceRange } from "@/lib/data/discover-price-range";
import upazilasByDistrict from "@/lib/data/bangladesh-upazilas.json";
import { mockFacilityService } from "@/lib/data/services/facility.service";

// --------------------------------------------------
// Mocks
// --------------------------------------------------

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    back: vi.fn(),
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

import { DiscoverPageContent } from "../DiscoverPageContent";

// --------------------------------------------------
// Fixtures
// --------------------------------------------------

const FACILITY: FacilitySummary = {
  facilityId: "mock-facility-1",
  slug: "mock-turf",
  name: "Mock Turf Arena",
  ownerId: "mock-owner-1",
  area: "Dhanmondi",
  district: "Dhaka",
  division: "Dhaka",
  sports: ["Football"],
  amenities: ["Parking"],
  verifiedType: "commercial_turf",
  verificationStatus: "active",
  ratingAvg: 4.5,
  priceFrom: 100000,
  currency: "BDT",
  imageUrl: null,
};

const MARKERS: MapMarker[] = [
  {
    id: "mock-facility-1",
    title: "Mock Turf Arena",
    subtitle: "Dhanmondi, Dhaka",
    coordinates: {
      lat: 23.747,
      lng: 90.375,
    },
    facilityType: "commercial_turf",
  },
];

describe("Discover public filters", () => {
  it("shows the matching count after a search and excludes results outside the price range", () => {
    render(<DiscoverPageContent facilities={[FACILITY]} markers={MARKERS} locale="en" />);
    expect(screen.queryByText(/facilit(?:y|ies) found/)).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Mock Turf" } });
    expect(screen.getByText("1 facility found")).toBeInTheDocument();

    const link = screen.getByRole("link", { name: "Location" });
    expect(new URL(link.getAttribute("href")!).searchParams.get("query")).toBe("23.747,90.375");
    fireEvent.change(screen.getByLabelText("Price range (BDT)"), { target: { value: "1100 - 1500" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Only show facilities matching every selected preference" }));
    expect(screen.getByText("0 facilities found")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Location" })).not.toBeInTheDocument();
  });

  it("limits area options to the selected district and clears an old area", () => {
    render(<DiscoverPageContent facilities={[FACILITY]} markers={MARKERS} locale="en" />);
    const division = screen.getByLabelText("Division", { exact: true });
    const district = screen.getByLabelText("District", { exact: true });
    const area = screen.getByLabelText("Area", { exact: true });
    fireEvent.change(division, { target: { value: "Dhaka" } });
    expect(area).toBeDisabled();
    expect(screen.queryByRole("option", { name: "Sylhet" })).toBeInTheDocument();
    expect(Array.from((district as HTMLSelectElement).options).some((option) => option.value === "Sylhet")).toBe(false);
    fireEvent.change(district, { target: { value: "Dhaka" } });
    fireEvent.change(area, { target: { value: "Dhanmondi" } });
    expect(area).toHaveValue("Dhanmondi");
    fireEvent.change(district, { target: { value: "Narayanganj" } });
    expect(area).toHaveValue("");
    expect(screen.queryByRole("option", { name: "Dhanmondi" })).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Tarabo" })).toBeInTheDocument();
  });

  it("accepts both range formats against the existing 850 BDT demo turf", async () => {
    const result = await mockFacilityService.discoverFacilities({});
    const turf = result.facilities.find((facility) => facility.priceFrom === 85000)!;
    expect(turf).toBeDefined();
    render(<DiscoverPageContent facilities={[turf]} markers={[]} locale="en" />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Only show facilities matching every selected preference" }));
    const input = screen.getByLabelText("Price range (BDT)");
    for (const value of ["600 - 1000", "600 to 1000"]) {
      fireEvent.change(input, { target: { value } });
      expect(screen.getByText(turf.name)).toBeInTheDocument();
    }
    fireEvent.change(input, { target: { value: "400 - 600" } });
    expect(screen.queryByText(turf.name)).not.toBeInTheDocument();
    fireEvent.change(input, { target: { value: "400 -" } });
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText(/Enter both prices/)).toBeInTheDocument();
  });

  it("recognizes Bangla digits, compares in paisa and rejects malformed bounds", () => {
    expect(parseDiscoverPriceRange("৬০০.২৫ থেকে ১০০০")).toEqual({ kind: "valid", min: 60025, max: 100000 });
    expect(parseDiscoverPriceRange(" ")).toEqual({ kind: "empty" });
    for (const text of ["900 to 300", "-10 - 300", "600 to", "Infinity - 1000", "600.123 - 1000"]) {
      expect(parseDiscoverPriceRange(text)).toEqual({ kind: "invalid" });
    }
  });

  it("keeps eight divisions and 64 unique districts with district-specific area keys", () => {
    expect(BANGLADESH_DIVISIONS).toHaveLength(8);
    const districts = BANGLADESH_DIVISIONS.flatMap((division) => division.districts);
    expect(districts).toHaveLength(64);
    expect(new Set(districts.map((district) => district.slug))).toHaveLength(64);
    expect(Object.values(upazilasByDistrict).flat().length).toBe(495);
    for (const district of districts) {
      const slugs = getDistrictAreas(district).map((area) => area.slug);
      expect(slugs.length).toBeGreaterThan(0);
      expect(new Set(slugs).size).toBe(slugs.length);
    }
    expect(getDistrictAreas(findDistrictBySlugOrName("khulna")).map((area) => area.en)).toContain("Dumuria");
  });
});

