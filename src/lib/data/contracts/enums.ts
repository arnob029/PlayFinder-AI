/**
 * PlayFinder AI — Domain Enums & Status Types (Phase 1.3, Milestone 4)
 * Aligned with DATABASE_PLANNING.md, PRODUCT_REQUIREMENTS.md, and PAGE_SPECIFICATIONS.md.
 */

export type UserRole = "player" | "owner" | "super_admin" | "moderator";
export type AuthSessionRole = "guest" | UserRole;

export type AccountStatus = "active" | "suspended" | "banned";

export type FacilityType = "commercial_turf" | "public_playground" | "other";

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

/** Match lifecycle status (DATABASE_PLANNING.md §1.7) */
export type MatchStatus =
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

/** Join-request states (Phase 2/4 scope; preserved without assuming transitions) */
export type JoinRequestStatus = "Pending" | "Rejected" | "Cancelled";

export type SkillLevel =
  | "beginner"
  | "intermediate"
  | "advanced"
  | "professional"
  | "any";

export type ReviewStatus = "Published" | "Reported" | "Under Review" | "Removed";

export type MisconductReportStatus =
  | "Submitted"
  | "Under Review"
  | "Resolved"
  | "Dismissed"
  | "Appealed";

export type PromotionStatus = "Active" | "Expired" | "Draft" | "Removed";

export type NotificationStatus = "Unread" | "Read" | "Dismissed";
