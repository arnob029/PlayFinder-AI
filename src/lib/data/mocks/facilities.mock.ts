import type {
  BookingSlot,
  FacilityDetailData,
  FacilitySummary,
  PromotionSummary,
} from "@/lib/data/contracts";

export const MOCK_FACILITY_DATA_ORIGIN = "SYNTHETIC_MOCK_DATA_ONLY" as const;

export const MOCK_PROMOTIONS: PromotionSummary[] = [
  {
    id: "mock-promo-1",
    facilityId: "mock-fac-1",
    facilityName: "Mock Turf Arena Alpha",
    facilitySlug: "mock-turf-arena-alpha",
    title: "Mock Morning Slot Discount (20% Off)",
    description: "Synthetic promotional offer for Phase 1.3 UI demonstration.",
    endsAt: "2026-12-31T17:59:59.000Z",
    isSponsored: true,
  },
];

export const MOCK_FACILITY_DETAILS: FacilityDetailData[] = [
  {
    facilityId: "mock-fac-1",
    slug: "mock-turf-arena-alpha",
    name: "Mock Turf Arena Alpha",
    ownerId: "mock-user-owner-1",
    verifiedType: "commercial_turf",
    verificationStatus: "active",
    sports: ["football", "cricket"],
    amenities: ["Floodlights", "Parking", "Drinking Water", "Changing Room"],
    description:
      "Synthetic commercial turf facility fixture for Phase 1.3 frontend demonstration.",
    location: {
      area: "Dhanmondi",
      district: "Dhaka",
      division: "Dhaka",
      lat: 23.7461,
      lng: 90.3742,
      displayAddress: "Mock Road 10, Dhanmondi, Dhaka",
      timeZone: "Asia/Dhaka",
    },
    priceInfo: [
      { slotDurationMin: 60, pricePerSlot: 150000, currency: "BDT" },
      { slotDurationMin: 90, pricePerSlot: 210000, currency: "BDT" },
    ],
    openingHours: [
      { day: "Friday", open: "06:00", close: "23:00", closed: false },
      { day: "Saturday", open: "06:00", close: "23:00", closed: false },
    ],
    contact: { phone: "+880-1700-000001" },
    images: [],
    ratingAvg: 4.7,
    reviewCount: 24,
    promotions: [MOCK_PROMOTIONS[0]],
    bookingMode: "request",
  },
  {
    facilityId: "mock-fac-2",
    slug: "mock-public-ground-beta",
    name: "Mock Public Ground Beta",
    ownerId: null, // Public playground with nullable owner_id (DATABASE_PLANNING.md §1.4)
    verifiedType: "public_playground",
    verificationStatus: "active",
    sports: ["football", "badminton"],
    amenities: ["Open Access"],
    description:
      "Synthetic public playground fixture with nullable ownerId for Phase 1.3 demonstration.",
    location: {
      area: "Mirpur",
      district: "Dhaka",
      division: "Dhaka",
      lat: 23.8041,
      lng: 90.3665,
      displayAddress: "Mock Sector 10, Mirpur, Dhaka",
      timeZone: "Asia/Dhaka",
    },
    priceInfo: [],
    openingHours: [
      { day: "Friday", open: "05:30", close: "20:00", closed: false },
    ],
    contact: {},
    images: [],
    ratingAvg: 4.2,
    reviewCount: 11,
    promotions: [],
    bookingMode: "instant",
  },
  {
    facilityId: "mock-fac-3",
    slug: "mock-upcoming-complex-gamma",
    name: "Mock Upcoming Complex Gamma",
    ownerId: "mock-user-owner-1",
    verifiedType: "commercial_turf",
    verificationStatus: "under_construction",
    sports: ["cricket", "badminton"],
    amenities: ["Parking"],
    description:
      "Synthetic under-construction facility fixture (Module K) for Phase 1.3 demonstration.",
    location: {
      area: "Uttara",
      district: "Dhaka",
      division: "Dhaka",
      lat: 23.8759,
      lng: 90.3795,
      displayAddress: "Mock Sector 7, Uttara, Dhaka",
      timeZone: "Asia/Dhaka",
    },
    priceInfo: [{ slotDurationMin: 60, pricePerSlot: 180000, currency: "BDT" }],
    openingHours: [],
    contact: { phone: "+880-1700-000003" },
    images: [],
    ratingAvg: null,
    reviewCount: 0,
    promotions: [],
    bookingMode: "instant",
    expectedOpeningDate: "2027-02-01",
  },
];

export const MOCK_FACILITIES: FacilitySummary[] = MOCK_FACILITY_DETAILS.map(
  (f) => ({
    facilityId: f.facilityId,
    slug: f.slug,
    name: f.name,
    ownerId: f.ownerId,
    area: f.location.area,
    district: f.location.district,
    division: f.location.division,
    sports: f.sports,
    verifiedType: f.verifiedType,
    verificationStatus: f.verificationStatus,
    ratingAvg: f.ratingAvg,
    priceFrom: f.priceInfo[0]?.pricePerSlot ?? null,
    currency: "BDT",
    imageUrl: f.images[0] ?? null,
  }),
);

export const MOCK_BOOKING_SLOTS: Record<string, BookingSlot[]> = {
  "mock-turf-arena-alpha": [
    {
      slotId: "mock-slot-1",
      date: "2026-12-15",
      startTime: "17:00",
      endTime: "18:00",
      status: "available",
      pricePerSlot: 150000,
      currency: "BDT",
    },
    {
      slotId: "mock-slot-2",
      date: "2026-12-15",
      startTime: "18:00",
      endTime: "19:00",
      status: "booked",
      pricePerSlot: 150000,
      currency: "BDT",
    },
    {
      slotId: "mock-slot-3",
      date: "2026-12-15",
      startTime: "19:00",
      endTime: "20:00",
      status: "blocked",
      pricePerSlot: 150000,
      currency: "BDT",
    },
  ],
};
