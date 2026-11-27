# PlayFinder AI — Database Planning

> **Status:** Planning stage. This document describes database requirements and relationships. Actual schema creation, migrations, and table definitions will occur in Phase 2.

---

## 1. Core Entities

### 1.1 Users

| Field Category | Description |
|---------------|-------------|
| Identity | User ID (UUID — references Supabase Auth `auth.users(id)`), email, username |
| Role | Player, Turf Owner, Super Admin, Moderator |
| Profile | Display name, profile image, bio |
| Account Status | Active, Suspended, Banned |
| Timestamps | Created at, updated at, last login (`timestamptz`) |

**Notes:**
- **Authentication credentials (password hashes, tokens, MFA) are managed by Supabase Auth (`auth.users`)** — do NOT store duplicate password hashes in application tables.
- Application `users` / `profiles` tables link 1:1 to `auth.users(id)`.
- Admin accounts are not created through public registration.

### 1.2 Player Profiles

| Field Category | Description |
|---------------|-------------|
| Identity | Linked user ID, username |
| Sports Preferences | Preferred sports (many), playing position, skill level |
| Experience | Playing experience, preferred playing time |
| Location | Preferred location (division, district, area) |
| Reputation | Aggregate ratings (computed), total reviews, community score |
| Privacy | Public profiles never expose email, phone, or exact address |

### 1.3 Owners

| Field Category | Description |
|---------------|-------------|
| Identity | Linked user ID |
| Business Info | Contact information, business name |
| Facilities | One-to-many relationship with facilities |

### 1.4 Facilities

| Field Category | Description |
|---------------|-------------|
| Identity | Facility ID, unique slug, name |
| Owner | **Nullable** foreign key to owner (`owner_id` — many facilities per owner; `NULL` for public playgrounds or admin-curated/unclaimed facilities) |
| Location | Address, division, district, city, area, latitude, longitude (PostGIS point), local IANA timezone (e.g., `Asia/Dhaka`) |
| Details | Description, facility type (`commercial_turf` / `public_playground` / `other`) |
| Relations | Normalized links to sports categories (`facility_sports`) and amenities (`facility_amenities`) |
| Pricing | Base pricing information (smallest currency unit) |
| Operating Hours | Opening/closing times per day |
| Booking Config | Booking mode (Request / Instant), slot duration, cancellation policy (applicable to bookable facilities) |
| Status | Active, Pending Verification, Suspended, Under Construction |
| Media | Images (references to storage) |
| Timestamps | Created at, updated at (`timestamptz`) |

**Relational Structure Trade-offs (Sports Categories & Amenities):**
- **Recommended:** Normalized lookup tables (`sports`, `amenities`) with junction tables (`facility_sports`, `facility_amenities`, `player_sports`). Supports indexed filtering, i18n localization (Bangla/English labels), and referential integrity.
- **Alternative:** PostgreSQL `text[]` or `jsonb` arrays. Simpler initially, but harder to localize, validate, and query efficiently at scale. Final choice to be confirmed in Phase 2.

### 1.5 Booking Slots (Availability Configuration)

| Field Category | Description |
|---------------|-------------|
| Identity | Slot config ID, facility ID |
| Time | Day of week, start time, end time, duration |
| Pricing | Price per slot |
| Status | Available, Blocked |

### 1.6 Bookings

| Field Category | Description |
|---------------|-------------|
| Identity | Booking ID, facility ID, player ID |
| Time | Date, start time, end time (`timestamptz` or facility-local date + time with `timestamptz` range) |
| Status | Pending, Confirmed, Rejected, Cancelled, Expired, Completed |
| Mode | Request Booking or Instant Booking (inherited from facility config at booking time) |
| Pricing Snapshot | **Non-nullable** `booked_price` (integer, smallest currency unit) and `currency` captured at reservation time — future facility price changes must NOT alter historical bookings |
| Payment (Extensible) | Payment-ready nullable fields (deferred from MVP): payment status, payment method, payment reference |
| Timestamps | Created at, updated at, confirmed at, cancelled at, expires at (`timestamptz`) |

**Critical Constraint:** Database-level concurrency protection to prevent double bookings.

### 1.7 Matches

| Field Category | Description |
|---------------|-------------|
| Identity | Match ID, organizer (player ID) |
| Sport | Foreign key to `sports` |
| Location | Venue description, latitude/longitude, or optional facility reference |
| Booking Link | **Nullable** foreign key to a booking (optional linkage) |
| Time | Date, start time, end time (`timestamptz`) |
| Config | Required number of players, preferred skill level, description |
| Status | `Open`, `Full`, `In Progress`, `Completed`, `Verified`, `Cancelled`, `Disputed` |
| Completion | Organizer confirmed, participant confirmations, admin resolution |
| Timestamps | Created at, updated at (`timestamptz`) |

**Match Status Distinction (`Completed` vs. `Verified`):**
- **`Completed`:** The match has finished / been marked as played, and is awaiting verification.
- **`Verified`:** Match completion has been explicitly verified (organizer confirmation, participant confirmation, or admin dispute resolution). **Only `Verified` matches unlock peer reviews.** Time-based auto-completion alone is NOT sufficient.

### 1.8 Match Participants & Teams

| Field Category | Description |
|---------------|-------------|
| Identity | Participant ID, match ID, player ID |
| Status | Invited, Joined, Confirmed, Left, Removed |
| Team | Optional `team_id` (referencing a `match_teams` table) or `team_label` — trade-off between dedicated `match_teams` table (supports team names, captains, scores) vs. lightweight label on participant to be finalized in Phase 2 |
| Timestamps | Joined at (`timestamptz`) |

### 1.9 Reviews

| Field Category | Description |
|---------------|-------------|
| Identity | Review ID, match ID, reviewer (player ID), reviewed player (player ID) |
| Ratings | Teamwork (1–5), Punctuality (1–5), Sportsmanship (1–5), Communication (1–5), Reliability (1–5) |
| Comment | Optional written comment |
| Status | Published, Reported, Under Review, Removed |
| Timestamps | Created at |

**Constraints:**
- One review per reviewer per player per match (unique constraint on reviewer + reviewed + match).
- Reviews can only be created when the match status is `Verified` (NOT merely `Completed`).
- Both reviewer and reviewed must be verified participants.

### 1.10 Misconduct Reports

| Field Category | Description |
|---------------|-------------|
| Identity | Report ID, reporter (player ID), reported user (player ID) |
| Details | Report category, description, evidence references |
| Status | Submitted, Under Review, Resolved, Dismissed, Appealed |
| Moderation | Assigned moderator, decision, action taken, decision notes |
| Appeal | Appeal status, appeal text, appeal decision |
| Timestamps | Created at, reviewed at, resolved at |

### 1.11 Promotions & Events

| Field Category | Description |
|---------------|-------------|
| Identity | Promotion ID, facility ID, owner ID |
| Content | Title, description, images, promotion type (offer / event / announcement) |
| Validity | Start date, end date |
| Status | Active, Expired, Draft, Removed |
| Sponsored | Is sponsored content flag |
| Timestamps | Created at |

### 1.12 Notifications

| Field Category | Description |
|---------------|-------------|
| Identity | Notification ID, recipient user ID |
| Content | Type, title, message, reference entity (booking, match, review, etc.) |
| Status | Unread, Read, Dismissed |
| Channel | In-app (MVP); extensible for email, push |
| Timestamps | Created at, read at |

### 1.13 Favourite Facilities

| Field Category | Description |
|---------------|-------------|
| Identity | User ID, facility ID |
| Timestamps | Created at |

### 1.14 Geographic Data

| Field Category | Description |
|---------------|-------------|
| Administrative | Divisions, districts, cities, areas of Bangladesh |
| Geometry | PostGIS geometries for administrative boundaries |
| Facility Locations | PostGIS points for facility coordinates |

### 1.15 Audit Logs (Admin & Moderation)

| Field Category | Description |
|---------------|-------------|
| Identity | Audit Log ID (UUID) |
| Actor | Actor user ID, actor role (Super Admin, Moderator, System) |
| Action | Action type (e.g., `facility_verified`, `user_suspended`, `report_resolved`, `appeal_decided`, `match_dispute_resolved`) |
| Target | Target entity type and target entity ID |
| Context | Reason/notes, previous state and new state metadata (JSONB) |
| Timestamp | Created at (`timestamptz`, immutable/append-only) |

---

## 2. Key Relationships

```
Auth.Users (1) ──── (1) Users/Profiles
Users (1) ──── (0..1) Player Profile
Users (1) ──── (0..1) Owner Profile
Owner (0..1) ──── (N) Facilities  [nullable owner_id for public playgrounds]
Facility (1) ──── (N) Booking Slot Configs
Facility (1) ──── (N) Bookings
Facility (1) ──── (N) Promotions
Facility (N) ──── (M) Sports Categories  [via facility_sports]
Facility (N) ──── (M) Amenities          [via facility_amenities]
Player (1) ──── (N) Bookings
Player (1) ──── (N) Match Participations
Player (1) ──── (N) Reviews Given
Player (1) ──── (N) Reviews Received
Player (1) ──── (N) Misconduct Reports Filed
Player (1) ──── (N) Misconduct Reports Received
Match (1) ──── (N) Match Participants
Match (1) ──── (N) Reviews
Match (N) ──── (0..1) Booking  [nullable FK]
User (1) ──── (N) Notifications
User (1) ──── (N) Favourite Facilities
Actor (1) ──── (N) Audit Logs
```

---

## 3. Critical Database Constraints

### 3.1 Double Booking Prevention & Booking Integrity

- Must be enforced at the **database level**, not just application level.
- **Recommended Strategy (PostgreSQL Exclusion Constraint + Transactions):**
  - Use a PostgreSQL `EXCLUDE USING gist (facility_id WITH =, tstzrange(start_at, end_at) WITH &&)` constraint (requires `btree_gist`) filtered to active/blocking booking statuses (`WHERE status IN (...)`). This prevents overlapping reservations even with custom slot durations (30, 60, 90 min, or custom).
  - *Trade-off vs. Partial Unique Index:* A partial unique index on `(facility_id, booking_date, start_time)` is simpler but cannot prevent overlapping variable-length intervals. Final constraint design to be confirmed in Phase 2.
  - Pair with atomic transactions (`SERIALIZABLE` or row-level `SELECT ... FOR UPDATE` / advisory lock on facility+date) for Instant Booking and slot-reservation checks.
- **Unresolved Booking Rules (Pending Project-Owner Approval):**
  - **Pending slot-hold behaviour (Request Mode):** Whether a `Pending` request blocks the slot exclusively until resolved, or multiple `Pending` requests are allowed with the first confirmation winning.
  - **Booking expiration rules:** Exact timeout/expiration window for unactioned `Pending` requests.
  - **Cancellation policy:** Exact platform-defined minimum cancellation rules.
- **Historical Price Preservation:** Booking price must be snapshotted at reservation time so future facility price edits do not alter past bookings.

### 3.2 Review Integrity

- Unique constraint: one review per `(reviewer_id, reviewed_player_id, match_id)`.
- Foreign key to match — match must be in `Verified` status (NOT merely `Completed` or past scheduled time).
- Both reviewer and reviewed player must be verified participants in `match_participants`.

### 3.3 Match Completion Verification

- Match cannot transition to `Verified` without explicit verification (organizer confirmation, participant confirmation, or admin dispute resolution).
- Time-based auto-completion is NOT sufficient.
- **Unresolved Rules (Pending Project-Owner Approval):** Participant confirmation quorum, confirmation time window, dispute escalation triggers, and administrative resolution rules must NOT be assumed and require owner approval before Phase 4.

### 3.4 Payment Readiness

- Payment-related columns in bookings table are **nullable** and unused in MVP.
- Schema should accommodate a future `payments` table without breaking changes.
- Do not implement payment logic in MVP.

### 3.5 Row Level Security

- All tables must have RLS policies in Phase 2.
- Policies enforce role-based access: Player, Owner, Super Admin, Moderator.
- Server-side authorization provides additional protection for sensitive operations.

### 3.6 Slug Uniqueness

- Facility slugs must be globally unique.
- Usernames must be globally unique.

---

## 4. Geographic Database Requirements

### PostGIS Setup

- Enable PostGIS extension in PostgreSQL.
- Store facility locations as `geography(Point, 4326)` for accurate distance calculations.
- Index geographic columns with GiST indexes.
- Support queries: nearest facilities, facilities within radius, facilities within administrative boundary.

### Administrative Boundaries

- Store Bangladesh divisions, districts, cities, and areas.
- Support hierarchical location selection in the frontend.
- Source from verified Bangladesh geographic datasets + OpenStreetMap.

---

## 5. Indexes (Planning)

Key indexes to plan:

- Facility: slug (unique), owner_id, location (GiST spatial), status, sport categories.
- Booking: facility_id + date + start_time (composite for availability checks), player_id, status.
- Match: sport, location (spatial), date, status, organizer_id.
- Match Participants: match_id + player_id (unique), status.
- Reviews: reviewer + reviewed + match (unique constraint), reviewed player (for aggregation).
- Notifications: recipient_id + status, created_at.
- Users: email (unique), username (unique), role.

---

## 6. Data Integrity, Deletion & Timezone Rules

- **Deletion Policies (`ON DELETE`):**
  - `RESTRICT` or soft-delete (`deleted_at`) for audit-sensitive and historical records (bookings, reviews, misconduct reports, audit logs).
  - `SET NULL` for optional references (`matches.booking_id`, nullable `facilities.owner_id`).
  - `CASCADE` only for user-owned convenience/mapping records where cascade is safe (`favourite_facilities`, `facility_sports`, `facility_amenities`).
  - User account deletion must respect approved data retention and PII anonymization policies (see `DATASET_COLLECTION_PLAN.md` Section 10).
- **Timezone Handling:**
  - Store all event timestamps and booking instants in `timestamptz` (UTC).
  - Store facility local IANA timezone (default `Asia/Dhaka` for Bangladesh) to interpret recurring operating hours and slot templates accurately.
- Currency amounts stored as integers (smallest unit, e.g., poisha) to avoid floating-point issues.
