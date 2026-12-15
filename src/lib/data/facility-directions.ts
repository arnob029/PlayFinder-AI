import type { FacilitySummary } from "./contracts";
import { isValidCoordinates } from "@/components/map/types";

export function facilityDirectionsHref(facility: Pick<FacilitySummary, "displayAddress" | "verifiedCoordinates">) {
  const point = facility.verifiedCoordinates;
  const destination = isValidCoordinates(point) ? `${point.lat},${point.lng}` : null;
  return destination ? `https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", destination })}` : null;
}
