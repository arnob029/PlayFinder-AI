/**
 * PlayFinder AI — Domain Enums & Status Types
 * Aligned with DATABASE_PLANNING.md, PRODUCT_REQUIREMENTS.md, and Master Prompt workflows.
 */

export const USER_ROLES = ["player", "owner", "super_admin"] as const;
export const PUBLIC_REGISTRATION_ROLES = ["player", "owner"] as const;
export type UserRole = (typeof USER_ROLES)[number];
export type PublicRegistrationRole = (typeof PUBLIC_REGISTRATION_ROLES)[number];

export function isUserRole(role: unknown): role is UserRole {
  return USER_ROLES.some((allowed) => allowed === role);
}

export function isPublicRegistrationRole(role: unknown): role is PublicRegistrationRole {
  return PUBLIC_REGISTRATION_ROLES.some((allowed) => allowed === role);
}
export type AuthSessionRole = "guest" | UserRole;

export type AccountStatus = "active" | "suspended" | "banned";

export type FacilityType = "commercial_turf" | "public_playground" | "other";
export type GroundType = "indoor_turf" | "outdoor_turf";

export type FacilityVerificationStatus =
  | "active"
  | "pending_verification"
  | "suspended"
  | "under_construction";

export type BookingMode = "request" | "instant";

export type BookingSlotStatus = "available" | "booked" | "blocked" | "expired";

export type BookingStatus =
  | "Pending"
  | "Confirmed"
  | "Rejected"
  | "Cancelled"
  | "Expired"
  | "Completed";

/**
 * Unified match lifecycle statuses:
 * Supports original discovery/verification states (Open, Full, In Progress, Verified, Disputed)
 * AND unified workflow states (Draft, Recruiting, Ready, Confirmed, Ongoing, Completed, Cancelled).
 */
export type MatchStatus =
  | "Draft"
  | "Recruiting"
  | "Ready"
  | "Confirmed"
  | "Ongoing"
  | "Open"
  | "Full"
  | "In Progress"
  | "Completed"
  | "Verified"
  | "Cancelled"
  | "Disputed";

/** Core participant status (DATABASE_PLANNING.md §1.8) */
export type ParticipantStatus =
  | "Invited"
  | "Joined"
  | "Confirmed"
  | "Left"
  | "Removed";

/** Join-request / invitation states */
export type JoinRequestStatus = "Pending" | "Rejected" | "Cancelled";

export type SkillLevel =
  | "beginner"
  | "intermediate"
  | "advanced"
  | "professional"
  | "any";

export type PlayingStyle =
  | "attacking"
  | "balanced"
  | "defensive"
  | "strategic"
  | "supportive";

export type ReviewStatus = "Published" | "Reported" | "Under Review" | "Removed";

export type MisconductReportStatus =
  | "Submitted"
  | "Under Review"
  | "Resolved"
  | "Dismissed"
  | "Appealed";

export type PromotionStatus = "Active" | "Pending" | "Expired" | "Draft" | "Removed";

export type NotificationStatus = "Unread" | "Read" | "Dismissed";
