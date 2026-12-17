import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { DiscoverPageContent } from "../DiscoverPageContent";
import { facilityLocationHref } from "@/lib/data/facility-location";
import type { FacilitySummary } from "@/lib/data/contracts";
import en from "../../../../messages/en/discover.json";
import bn from "../../../../messages/bn/discover.json";

vi.mock("@/lib/data/PlatformStoreContext", () => ({ useOptionalPlatformStore: () => null }));

const facility: FacilitySummary = {
  facilityId: "synthetic-1", slug: "synthetic-1", name: "Synthetic turf", ownerId: null,
  area: "Tejgaon", district: "Dhaka", division: "Dhaka", sports: ["football"], amenities: [],
  verifiedType: "commercial_turf", verificationStatus: "active", ratingAvg: null, priceFrom: null,
  currency: "BDT", imageUrl: null, displayAddress: "Synthetic Road", verifiedCoordinates: { lat: 23.7, lng: 90.4 },
};
const query = (href: string) => new URL(href).searchParams.get("query");

describe("Google Maps location links", () => {
  it("uses verified coordinates, with no API key", () => {
    const url = new URL(facilityLocationHref(facility));
    expect(url.origin + url.pathname).toBe("https://www.google.com/maps/search/");
    expect(Object.fromEntries(url.searchParams)).toEqual({ api: "1", query: "23.7,90.4" });
  });
  it("prefers a verified map pin", () => {
    expect(query(facilityLocationHref(facility, { lat: 24.1, lng: 91.2 }))).toBe("24.1,91.2");
  });
  it("falls back to the stored name and address, without inventing coordinates", () => {
    expect(query(facilityLocationHref({ ...facility, verifiedCoordinates: undefined }))).toBe("Synthetic turf, Synthetic Road, Bangladesh");
  });
  it("uses area and district when no street address is stored", () => {
    expect(query(facilityLocationHref({ ...facility, verifiedCoordinates: undefined, displayAddress: "" }))).toBe("Synthetic turf, Tejgaon, Dhaka, Bangladesh");
  });
  it("ignores invalid coordinates", () => {
    expect(query(facilityLocationHref({ ...facility, verifiedCoordinates: { lat: 999, lng: 999 } }))).toContain("Synthetic Road");
  });
});

describe.each(["en", "bn"] as const)("Discover actions (%s)", (locale) => {
  const messages = locale === "en" ? en : bn;

  it("shows Location as a link that opens Google Maps in a new tab", () => {
    render(<DiscoverPageContent locale={locale} facilities={[facility]} markers={[]} useFixtureStore={false} />);
    const link = screen.getByRole("link", { name: messages.results.show_on_map });
    expect(link).toHaveAttribute("href", facilityLocationHref(facility));
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByRole("link", { name: facility.name })).toHaveAttribute("href", `/${locale}/facilities/${facility.slug}`);
  });

  it("offers Location for a pending facility with only an address", () => {
    const pending = { ...facility, verificationStatus: "pending_verification" as const, verifiedCoordinates: undefined };
    render(<DiscoverPageContent locale={locale} facilities={[]} pendingFacilities={[pending]} markers={[]} useFixtureStore={false} />);
    expect(screen.getByRole("link", { name: messages.results.show_on_map })).toHaveAttribute("href", facilityLocationHref(pending));
  });

  it("has no Map View, Compare or Directions", () => {
    const { container } = render(<DiscoverPageContent locale={locale} facilities={[facility]} markers={[]} useFixtureStore={false} />);
    for (const name of [messages.results.view_map, messages.results.view_list, messages.results.directions, messages.results.calculate_route]) {
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name })).not.toBeInTheDocument();
    }
    expect(screen.queryByRole("checkbox", { name: new RegExp(messages.comparison.select) })).not.toBeInTheDocument();
    expect(screen.queryByText(messages.comparison.title)).not.toBeInTheDocument();
    expect(container.querySelector('a[href*="/maps/dir/"]')).toBeNull();
    expect(container.querySelector(".leaflet-container")).toBeNull();
  });
});
