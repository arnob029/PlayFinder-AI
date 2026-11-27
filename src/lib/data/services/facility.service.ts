import type {
  BookingSlot,
  DiscoverFilters,
  DiscoverPageData,
  FacilityDetailData,
  HomepageData,
} from "@/lib/data/contracts";
import {
  MOCK_BOOKING_SLOTS,
  MOCK_FACILITIES,
  MOCK_FACILITY_DETAILS,
  MOCK_PROMOTIONS,
} from "@/lib/data/mocks/facilities.mock";
import type { FacilityService } from "./types";

export const mockFacilityService: FacilityService = {
  async getHomepageData(): Promise<HomepageData> {
    return {
      featuredFacilities: MOCK_FACILITIES.slice(0, 6),
      activePromotions: MOCK_PROMOTIONS.slice(0, 8),
    };
  },

  async discoverFacilities(
    filters: DiscoverFilters = {},
  ): Promise<DiscoverPageData> {
    const filtered = MOCK_FACILITIES.filter((facility) => {
      if (
        filters.division &&
        facility.division.toLowerCase() !== filters.division.toLowerCase()
      ) {
        return false;
      }
      if (
        filters.district &&
        facility.district.toLowerCase() !== filters.district.toLowerCase()
      ) {
        return false;
      }
      if (
        filters.area &&
        facility.area.toLowerCase() !== filters.area.toLowerCase()
      ) {
        return false;
      }
      if (
        filters.sport &&
        !facility.sports.some(
          (s) => s.toLowerCase() === filters.sport?.toLowerCase(),
        )
      ) {
        return false;
      }
      if (
        filters.facilityType &&
        facility.verifiedType !== filters.facilityType
      ) {
        return false;
      }
      if (
        filters.priceMax !== undefined &&
        facility.priceFrom !== null &&
        facility.priceFrom > filters.priceMax
      ) {
        return false;
      }
      return true;
    });

    return {
      facilities: filtered,
      totalCount: filtered.length,
      appliedFilters: filters,
    };
  },

  async getFacilityBySlug(slug: string): Promise<FacilityDetailData | null> {
    return MOCK_FACILITY_DETAILS.find((f) => f.slug === slug) ?? null;
  },

  async getFacilitySlots(slug: string, date: string): Promise<BookingSlot[]> {
    const slots = MOCK_BOOKING_SLOTS[slug] ?? [];
    return slots.filter((slot) => slot.date === date);
  },
};
