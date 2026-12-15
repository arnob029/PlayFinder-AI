import type {
  BookingMode,
  BookingSlotStatus,
  BookingStatus,
  FacilityType,
  FacilityVerificationStatus,
  GroundType,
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
  amenities: string[];
  verifiedType: FacilityType;
  groundType?: GroundType;
  verificationStatus: FacilityVerificationStatus;
  ratingAvg: number | null;
  /** Integer in smallest currency unit (paisa) */
  priceFrom: number | null;
  currency: "BDT";
  imageUrl: string | null;
  displayAddress?: string;
  businessPhone?: string | null;
  verifiedCoordinates?: { lat: number; lng: number };
}

export interface PromotionSummary {
  id: string;
  facilityId: string;
  facilityName: string;
  facilitySlug: string;
  title: string;
  description: string;
  endsAt: string;
  isSponsored: boolean;
  promoType?: "offer" | "event" | "announcement";
  status?: "Active" | "Pending" | "Expired" | "Draft" | "Removed";
}

export interface FacilityReview {
  reviewId: string;
  reviewerDisplayName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface HomepageData {
  featuredFacilities: FacilitySummary[];
  activePromotions: PromotionSummary[];
}

export interface DiscoverFilters {
  search?: string;
  division?: string;
  district?: string;
  area?: string;
  sport?: string;
  facilityType?: FacilityType;
  groundType?: GroundType;
  /** Integer in smallest currency unit (paisa) */
  priceMin?: number;
  priceMax?: number;
  /** Minimum average rating. Facilities without ratings are excluded. */
  ratingMin?: number;
  /** All selected amenities must be present. */
  amenities?: string[];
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
  groundType?: GroundType;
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
    pricePerSlot: number;
    currency: "BDT";
  }[];
  mapPinUnavailable?: boolean;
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
  reviews?: FacilityReview[];
  bookingMode: BookingMode;
  cancellationPolicySummary?: string;
  expectedOpeningDate?: string | null;
}

export interface BookingSlot {
  slotId: string;
  date: string;
  startTime: string;
  endTime: string;
  durationMin?: number;
  status: BookingSlotStatus;
  pricePerSlot: number;
  currency: "BDT";
}

export interface CreateBookingPayload {
  facilityId: string;
  facilitySlug: string;
  facilityName: string;
  date: string;
  startTime: string;
  endTime: string;
  durationMin: number;
  slotId?: string;
  bookedPrice: number;
  bookingMode: BookingMode;
  notes?: string;
}

export interface BookingRecord {
  bookingId: string;
  facilityId: string;
  facilitySlug: string;
  facilityName: string;
  facilityArea: string;
  facilityDistrict: string;
  playerUserId: string;
  playerDisplayName: string;
  startsAt: string;
  endsAt: string;
  durationMin: number;
  bookingMode: BookingMode;
  status: BookingStatus;
  /** Historical price snapshot in paisa */
  bookedPrice: number;
  currency: "BDT";
  /** Payment boundary — deferred (SSLCommerz paused) */
  paymentStatus: "not_required_mvp";
  createdAt: string;
  notes?: string;
}

export const FACILITY_DISCOVERY_SPORTS = ["cricket", "football", "basketball", "badminton"] as const;
