import type { FacilitySummary } from "./contracts";
import { isValidCoordinates, type MapCoordinates } from "@/components/map/types";

type LocatableFacility = Pick<
  FacilitySummary,
  "name" | "displayAddress" | "area" | "district" | "verifiedCoordinates"
>;

/**
 * Google Maps URL for a facility. Needs no API key and opens the app on phones.
 * Uses verified coordinates when recorded, otherwise the stored name and address.
 */
export function facilityLocationHref(facility: LocatableFacility, verifiedPin?: MapCoordinates | null) {
  const point = [verifiedPin, facility.verifiedCoordinates].find(isValidCoordinates);
  const address = facility.displayAddress?.trim() ||
    [facility.area, facility.district].map((part) => part?.trim()).filter(Boolean).join(", ");
  const query = point
    ? `${point.lat},${point.lng}`
    : [facility.name.trim(), address, "Bangladesh"].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query })}`;
}
