import type { BookingMode, FacilityType, FacilityVerificationStatus, GroundType } from "./enums";

export interface OwnerFacilityFields {
  name: string;
  description: string;
  facility_type: FacilityType;
  ground_type: GroundType | null;
  booking_mode: BookingMode;
  division: string;
  district: string;
  area: string;
  display_address: string;
  business_phone: string | null;
  business_email: string | null;
  latitude: number | null;
  longitude: number | null;
  sports: string[];
  amenities: string[];
}

export interface OwnerFacility extends OwnerFacilityFields {
  id: string;
  slug: string;
  verification_status: FacilityVerificationStatus;
}

export interface FacilityTaxonomyOption {
  slug: string;
  name_en: string;
  name_bn: string;
}

export interface OwnerFacilityData {
  facilities: OwnerFacility[];
  sports: FacilityTaxonomyOption[];
  amenities: FacilityTaxonomyOption[];
}
