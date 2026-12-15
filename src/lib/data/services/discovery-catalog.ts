import { getAccountSession } from "@/lib/auth/account-session";
import { getPublicFacilityCatalog } from "./public-facilities";
import { getPlayerFacilityListings } from "./pending-facility-previews";

export async function getDiscoveryFacilityCatalog() {
  const catalog = await getPublicFacilityCatalog();
  if (catalog.useFixtureStore) return { ...catalog, pendingFacilities: [], pendingPreviewsUnavailable: false };
  const session = await getAccountSession();
  if (!session.isAuthenticated || session.role !== "player" || session.isMockSession) return { ...catalog, pendingFacilities: [], pendingPreviewsUnavailable: false };
  const pending = await getPlayerFacilityListings();
  return { ...catalog, pendingFacilities: pending ?? [], pendingPreviewsUnavailable: pending === null };
}
