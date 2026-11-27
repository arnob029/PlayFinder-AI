import type {
  BookingMode,
  BookingSlotStatus,
  FacilityType,
  FacilityVerificationStatus,
} from "./enums";

export interface FacilitySummary {
  facilityId: string;
  slug: string;
  name: string;
  /** Nullable for public playgrounds or unclaimed facilities (DATABASE_PLANNING.md §1.4) */
  ownerId: string | null;
  area: string;
  district: string;
  division: string;
  sports: string[];
  verifiedType: FacilityType;
  verificationStatus: FacilityVerificationStatus;
  ratingAvg: number | null;
  /** Integer in smallest currency unit (paisa) */
  priceFrom: number | null;
  currency: "BDT";
  imageUrl: string | null;
}

export interface PromotionSummary {
  id: string;
  facilityId: string;
  facilityName: string;
  facilitySlug: string;
  title: string;
  description: string;
  endsAt: string; // ISO 8601 UTC
  isSponsored: boolean;
}

export interface HomepageData {
  featuredFacilities: FacilitySummary[];
  activePromotions: PromotionSummary[];
}

export interface DiscoverFilters {
  division?: string;
  district?: string;
  area?: string;
  sport?: string;
  facilityType?: FacilityType;
  /** Integer in smallest currency unit (paisa) */
  priceMax?: number;
  lat?: number;
  lng?: number;
  radiusKm?: number;
}

export interface DiscoverPageData {
  facilities: FacilitySummary[];
  totalCount: number;
  appliedFilters: DiscoverFilters;
}

export interface FacilityDetailData {
  facilityId: string;
  slug: string;
  name: string;
  ownerId: string | null;
  verifiedType: FacilityType;
  verificationStatus: FacilityVerificationStatus;
  sports: string[];
  amenities: string[];
  description: string;
  location: {
    area: string;
    district: string;
    division: string;
    lat: number;
    lng: number;
    /** Business display address (never owner's personal home address) */
    displayAddress: string;
    /** Facility IANA timezone (default Asia/Dhaka) */
    timeZone: string;
  };
  priceInfo: {
    slotDurationMin: number;
    pricePerSlot: number; // integer paisa
    currency: "BDT";
  }[];
  openingHours: {
    day: string;
    open: string;
    close: string;
    closed: boolean;
  }[];
  /** Public business contact only */
  contact: {
    phone?: string;
    email?: string;
  };
  images: string[];
  ratingAvg: number | null;
  reviewCount: number;
  promotions: PromotionSummary[];
  bookingMode: BookingMode;
  expectedOpeningDate?: string | null;
}

export interface BookingSlot {
  slotId: string;
  date: string; // YYYY-MM-DD in facility timezone
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  status: BookingSlotStatus;
  pricePerSlot: number; // integer paisa
  currency: "BDT";
}
