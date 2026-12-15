import * as React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
  act,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import bnDiscover from "../../../../messages/bn/discover.json";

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

vi.mock("@/components/map/FacilityMap", () => ({
  FacilityMap: () =>
    React.createElement("div", {
      "data-testid": "facility-map",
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

const OSRM_RESPONSE = {
  code: "Ok",
  routes: [
    {
      distance: 1000,
      duration: 300,
      geometry: {
        coordinates: [
          [90.3742, 23.7461],
          [90.375, 23.747],
        ],
      },
    },
  ],
};

describe("Discover facility comparison", () => {
  const court: FacilitySummary = {
    ...FACILITY,
    facilityId: "mock-court",
    slug: "mock-court",
    name: "Mock Court",
    verificationStatus: "under_construction",
    priceFrom: null,
    ratingAvg: null,
    amenities: [],
  };
  const field = { ...FACILITY, facilityId: "mock-field", name: "Mock Field" };
  const playground = { ...FACILITY, facilityId: "mock-park", name: "Mock Playground" };

  it("compares up to three facilities and keeps them available across filters and map view", async () => {
    const user = userEvent.setup();
    render(<DiscoverPageContent facilities={[FACILITY, court, field, playground]} markers={[]} locale="en" />);
    const comparison = within(screen.getByRole("region", { name: "Compare facilities" }));
    const first = screen.getByRole("checkbox", { name: "Compare Mock Turf Arena" });
    first.focus();
    await user.keyboard("[Space]");
    expect(first).toBeChecked();
    await user.click(screen.getByRole("checkbox", { name: "Compare Mock Court" }));
    await user.click(screen.getByRole("checkbox", { name: "Compare Mock Field" }));

    const fourth = screen.getByRole("checkbox", { name: "Compare Mock Playground" });
    expect(fourth).toBeDisabled();
    expect(comparison.getByRole("status")).toHaveTextContent("Three facilities selected");
    expect(comparison.getByText("Demo comparison using synthetic facility data.")).toBeInTheDocument();
    expect(comparison.getByText("Under construction")).toBeInTheDocument();
    const courtCard = comparison.getByRole("link", { name: "Mock Court" }).closest("li")!;
    expect(within(courtCard).getAllByText("Not listed")).toHaveLength(2);
    expect(within(courtCard).getByText("Not rated")).toBeInTheDocument();

    await user.click(comparison.getByRole("button", { name: "Remove Mock Turf Arena" }));
    expect(comparison.getByRole("heading", { name: "Compare facilities" })).toHaveFocus();
    expect(first).not.toBeChecked();
    expect(fourth).toBeEnabled();
    await user.click(fourth);

    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Mock Turf Arena" } });
    expect(screen.queryByRole("checkbox", { name: "Compare Mock Court" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Map View" }));
    expect(comparison.getByRole("link", { name: "Mock Court" })).toHaveAttribute("href", "/en/facilities/mock-court");
    await user.click(comparison.getByRole("button", { name: "Clear comparison" }));
    expect(comparison.queryByRole("list")).not.toBeInTheDocument();
    expect(comparison.getByRole("heading", { name: "Compare facilities" })).toHaveFocus();
  });

  it("localizes the comparison and drops listings that leave the public catalog", () => {
    const { rerender } = render(
      <DiscoverPageContent facilities={[FACILITY, court]} markers={[]} locale="bn" useFixtureStore={false} />,
    );
    const labels = bnDiscover.comparison;
    const comparison = within(screen.getByRole("region", { name: labels.title }));
    fireEvent.click(screen.getByRole("checkbox", { name: `${labels.select} Mock Turf Arena` }));
    expect(comparison.getByText(bnDiscover.sports.football)).toBeInTheDocument();
    expect(comparison.getByText("৪.৫")).toBeInTheDocument();
    expect(comparison.getByRole("link", { name: FACILITY.name })).toHaveAttribute("href", "/bn/facilities/mock-turf");
    expect(comparison.queryByText(labels.demo)).not.toBeInTheDocument();

    rerender(
      <DiscoverPageContent
        facilities={[{ ...FACILITY, verificationStatus: "pending_verification" }, court]}
        markers={[]}
        locale="bn"
        useFixtureStore={false}
      />,
    );
    expect(comparison.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: `${labels.select} Mock Turf Arena` })).not.toBeInTheDocument();
  });
});

describe("Discover public filters", () => {
  it("shows the matching count after a search and excludes results outside the price range", () => {
    render(<DiscoverPageContent facilities={[FACILITY]} markers={MARKERS} locale="en" />);
    expect(screen.queryByText(/facilit(?:y|ies) found/)).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Mock Turf" } });
    expect(screen.getByText("1 facility found")).toBeInTheDocument();

    const link = screen.getByRole("link", { name: "Directions" });
    expect(new URL(link.getAttribute("href")!).searchParams.get("destination")).toBe("23.747,90.375");
    fireEvent.change(screen.getByLabelText("Price range (BDT)"), { target: { value: "1100 - 1500" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Only show facilities matching every selected preference" }));
    expect(screen.getByText("0 facilities found")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Directions" })).not.toBeInTheDocument();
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

// --------------------------------------------------
// GPS Mock Helpers
// --------------------------------------------------

let gpsCallback: PositionCallback | undefined;

const mockGetCurrentPosition = vi.fn();
const mockWatchPosition = vi.fn();
const mockClearWatch = vi.fn();

function createPosition(
  latitude: number,
  longitude: number,
  accuracy = 10,
): GeolocationPosition {
  return {
    coords: {
      latitude,
      longitude,
      accuracy,
      altitude: null,
      altitudeAccuracy: null,
      heading: null,
      speed: null,
    },
    timestamp: Date.now(),
  } as GeolocationPosition;
}

function emitGpsPosition(
  latitude: number,
  longitude: number,
  accuracy = 10,
) {
  if (!gpsCallback) {
    throw new Error("GPS watcher has not been registered.");
  }

  act(() => {
    gpsCallback?.(createPosition(latitude, longitude, accuracy));
  });
}

// --------------------------------------------------
// Setup
// --------------------------------------------------

beforeEach(() => {
  gpsCallback = undefined;

  mockGetCurrentPosition.mockReset();
  mockWatchPosition.mockReset();
  mockClearWatch.mockReset();

  mockGetCurrentPosition.mockImplementation(
    (success: PositionCallback) => {
      success(createPosition(23.7461, 90.3742));
    },
  );

  mockWatchPosition.mockImplementation(
    (success: PositionCallback) => {
      gpsCallback = success;
      return 42;
    },
  );

  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: {
      getCurrentPosition: mockGetCurrentPosition,
      watchPosition: mockWatchPosition,
      clearWatch: mockClearWatch,
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// --------------------------------------------------
// Tests
// --------------------------------------------------

describe("DiscoverPageContent — Live Navigation", () => {
  it("detects consecutive off-route GPS readings and resets the warning", async () => {
    // The first fetch resolves normally to create the initial route.
    // The second fetch remains pending to prevent rerouting from
    // replacing the route while this test checks off-route detection.
    let resolveReroute:
      | ((value: {
          ok: boolean;
          json: () => Promise<typeof OSRM_RESPONSE>;
        }) => void)
      | undefined;

    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => OSRM_RESPONSE,
      })
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveReroute = resolve;
          }),
      );

    vi.stubGlobal("fetch", mockFetch);

    render(
      <DiscoverPageContent
        facilities={[FACILITY]}
        markers={MARKERS}
        locale="en"
      />,
    );

    // Search to make the facility visible.
    fireEvent.change(screen.getByLabelText("Search facilities"), {
      target: { value: "Mock Turf" },
    });

    expect(await screen.findByText("Mock Turf Arena")).toBeTruthy();

    // Request directions.
    expect(screen.queryByRole("button", { name: "Preview route" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Location" }));
    fireEvent.click(screen.getByRole("button", { name: "Calculate route" }));

    // Wait until the initial route has been created.
    expect(
      await screen.findByRole("button", { name: "Start Live Route" }),
    ).toBeTruthy();

    expect(mockGetCurrentPosition).toHaveBeenCalledTimes(1);

    // Start GPS tracking.
    fireEvent.click(screen.getByRole("button", { name: "Start Live Route" }));

    expect(mockWatchPosition).toHaveBeenCalledTimes(1);
    expect(gpsCallback).toBeDefined();

    // Route is approximately between:
    // (23.7461, 90.3742) and (23.747, 90.375)

    // First accurate off-route reading.
    emitGpsPosition(23.748, 90.3742, 10);

    expect(screen.queryByRole("alert")).toBeNull();

    // Second consecutive accurate off-route reading.
    emitGpsPosition(23.748, 90.3742, 10);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You are off route.",
    );

    // Inaccurate GPS readings must not change the off-route decision.
    emitGpsPosition(23.748, 90.3742, 100);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "You are off route.",
    );

    // A valid GPS reading near the route resets the warning.
    emitGpsPosition(23.7465, 90.3746, 10);

    expect(screen.queryByRole("alert")).toBeNull();

    // Two new consecutive off-route readings should trigger it again.
    emitGpsPosition(23.748, 90.3742, 10);
    expect(screen.queryByRole("alert")).toBeNull();

    emitGpsPosition(23.748, 90.3742, 10);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You are off route.",
    );

    // Stop navigation.
    fireEvent.click(
    screen.getAllByRole("button", { name: "Stop Live Navigation" })[0],
    );

    expect(mockClearWatch).toHaveBeenCalledWith(42);
    expect(screen.queryByRole("alert")).toBeNull();

    // Resolve the pending reroute request to avoid leaving
    // an unresolved asynchronous operation.
    await act(async () => {
      resolveReroute?.({
        ok: true,
        json: async () => OSRM_RESPONSE,
      });
    });

    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: "Stop Live Navigation" }),
      ).toBeNull();
    });
  });
});
