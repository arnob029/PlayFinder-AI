# PlayFinder AI — Product Requirements

## 1. User Roles & Permissions

### 1.1 Player

Players are the primary users of the platform.

**Capabilities:**

- Create an account and manage their profile.
- Discover nearby sports facilities via location-aware search.
- Search by location (division, district, city, area), sports category, facility type, price range, and distance.
- View detailed facility information (images, amenities, pricing, map, reviews, availability).
- Check available booking dates and time slots via interactive calendar.
- Submit booking requests (Request mode) or instantly book available slots (Instant mode).
- View booking status and history.
- Cancel bookings according to applicable cancellation rules.
- Save favourite facilities.
- Receive in-app notifications.
- Create sports matches (select sport, location, date/time, required players, skill level).
- Join available matches.
- Find suitable teammates through player discovery.
- View other players' public profiles.
- Give ratings and reviews to verified match participants (one review per player per match).
- Report misconduct through the dedicated reporting process.
- Manage personal match and community activities.
- Access a personal player dashboard.

### 1.2 Turf Owner

Turf owners manage and promote their sports facilities.

**Capabilities:**

- Register as a facility owner.
- Create and manage multiple facility listings (one-to-many relationship).
- Add facility images and descriptions.
- Add location and contact information.
- Configure sports categories per facility.
- Set prices and operating hours per facility.
- Configure booking slots (owner-configurable durations: 30, 60, 90 min, or custom).
- Choose booking mode per facility: Request Booking or Instant Booking.
- Configure cancellation policy within platform-defined minimum rules.
- View booking requests.
- Accept, reject, or manage bookings.
- Block unavailable slots.
- Publish promotions and special offers.
- Publish events and announcements.
- View basic business analytics per facility.
- Manage facility information independently for each facility.
- Access an owner-specific dashboard.

### 1.3 Administrator

Administrators manage the overall platform.

**Hierarchy:** Super Admin and Moderator roles (ADR-013).

**Capabilities:**

- Manage user accounts (players and owners).
- Manage player and owner permissions.
- Verify facility listings.
- Manage reported facilities.
- Review misconduct reports.
- Moderate inappropriate reviews and comments.
- Manage user appeals.
- Manage promotional content.
- Monitor platform activity.
- View system-level analytics.
- Maintain platform safety and integrity.
- Access an admin-specific dashboard.

**Proposed Admin Permission Matrix (Pending Project-Owner Approval):**

| Capability | Super Admin | Moderator |
|---|---|---|
| Review misconduct reports & flag content | Yes | Yes |
| Moderate inappropriate reviews/comments | Yes | Yes |
| Resolve match completion disputes | Yes | Proposed (with escalation) |
| Verify or reject facility listings | Yes | Proposed (or Super Admin only) |
| Temporary user suspension | Yes | Proposed (limited duration) |
| Permanent user ban / account deletion | Yes | No (escalate to Super Admin) |
| Manage user appeals (final decision) | Yes | Escalated / No for own decisions |
| Manage Moderator & Admin roles/permissions | Yes | No |
| Access system-level analytics & audit logs | Yes | Limited (moderation metrics only) |

> **Note:** Exact permission boundaries between Super Admin and Moderator require project-owner approval before Phase 2 RBAC and RLS implementation.

---

## 2. Module Requirements

### Module A — Authentication & User Management

**Functional Requirements:**

- User registration with email (minimum).
- User login with secure authentication.
- Role-based account access (Player, Turf Owner, Admin).
- Player and Owner profile creation and editing.
- Profile image upload.
- Account settings management.
- Password recovery.
- Account status management (active, suspended, banned).

**Important Notes:**

- Registration must clearly distinguish between Player and Turf Owner account types.
- Admin accounts are created through administrative processes, not public registration.

---

### Module B — Sports Facility Discovery

**This is one of the most important modules.**

**Functional Requirements:**

Players discover facilities through:

- Current GPS location (when permission is granted).
- Manually selected location.
- Hierarchical location selection: Division → District → City → Local Area.
- Sports category filter.
- Facility type filter (commercial turf, public playground, other).
- Price range filter.
- Distance filter.
- Availability filter.

**Discovery Interface Requirements:**

- Easy comparison of multiple facilities.
- Map-based and list-based views.
- Clear visual distinction between verified commercial turfs, public playgrounds, and other facilities.
- SEO-friendly location-based discovery pages (`/discover/[division]/[district]/[area]`).
- No duplicate indexable pages for equivalent location filters.

---

### Module C — Facility Details & Saved Facilities

**Functional Requirements:**

Facility detail pages include:

- Facility name and slug-based URL (`/facilities/[slug]`).
- Location with map display (OpenStreetMap + Leaflet).
- Facility images.
- Sports categories offered.
- Pricing information.
- Amenities.
- Opening hours.
- Contact details.
- Available booking slots (interactive calendar).
- Owner information.
- Ratings and aggregate reviews.

**Additional Features:**

- Save facilities to favourites.
- Compare relevant facilities.
- SEO-friendly metadata (title, description, canonical URL).

---

### Module D — Booking & Availability Management

**Player Booking Workflow:**

1. Select a facility.
2. Open the interactive booking calendar.
3. Select a preferred date.
4. View available time slots.
5. Select an available slot.
6. Submit a booking request (Request mode) or confirm instantly (Instant mode).
7. View booking status and history.
8. Cancel bookings according to applicable rules.

**Owner Configuration:**

- Configure operating days per facility.
- Configure opening and closing times per facility.
- Create time slots with owner-configurable durations (30, 60, 90 min, or custom).
- Set slot pricing.
- Choose booking mode: Request Booking or Instant Booking.
- Configure cancellation policy within platform-defined minimum rules.
- Block unavailable slots.
- View and manage booking requests.

**Booking Statuses:**

| Status | Description |
|--------|-------------|
| Pending | Booking request submitted, awaiting owner approval (Request mode only) |
| Confirmed | Booking approved by owner or auto-confirmed (Instant mode) |
| Rejected | Booking request rejected by owner |
| Cancelled | Booking cancelled by player or owner |
| Expired | Booking request not actioned within allowed time |
| Completed | Booking time has passed and booking is finalized |

**Critical Constraints:**

- Database-level concurrency protection is mandatory to prevent double bookings.
- Booked and unavailable slots must not be selectable.
- The calendar must clearly communicate availability.
- **Historical price preservation:** The booking price must be preserved at reservation time so future facility price edits do not alter existing or past bookings.
- Online payment is deferred from MVP, but the architecture must be payment-ready.
- **Unresolved Rules (Pending Project-Owner Approval):**
  - Pending booking slot-hold behaviour in Request mode (exclusive hold vs. multiple pending requests).
  - Booking expiration window for unactioned `Pending` requests.
  - Platform-defined minimum cancellation policy rules.

---

### Module E — Player Discovery & Matching

**Discovery Criteria:**

- Preferred sport.
- Playing position.
- Skill level.
- Location.
- Preferred playing time.
- Playing experience.
- Match preferences.

**Long-Term Objective:** Intelligent player recommendations (rule-based initially, ML when data permits).

---

### Module F — Match & Team Management

**Functional Requirements:**

- Create a match: select sport category, choose location, specify date/time, define required number of players, set preferred skill level.
- Join available matches.
- Manage match participation.
- View match participants.
- Organize teams.
- Structured match participation workflow.

**Match–Booking Relationship:**

- Matches and bookings are **separate entities**.
- A match may optionally be linked to a facility booking through a **nullable booking reference**.
- Matches can take place at booked facilities or independent playgrounds.

**Match Completion:**

- Distinguish between **`Completed`** (match played, awaiting verification) and **`Verified`** (explicitly confirmed via organizer confirmation, participant confirmation, or administrative dispute handling).
- Time-based auto-completion is NOT sufficient.
- Only **`Verified`** matches enable participant reviews.
- **Unresolved Rules (Pending Project-Owner Approval):** Participant confirmation quorum, confirmation time window, dispute escalation triggers, and administrative resolution rules (see ADR-007).

---

### Module G — Player Profiles & Reputation

**Public Profile Information (`/players/[username]`):**

- Profile image.
- Name and username.
- Preferred sports.
- Playing position.
- Skill level.
- Playing experience.
- Preferred location.
- Match history (participation records).
- Team participation.
- Aggregate ratings.
- Verified reviews.
- Community reputation indicators.

**Privacy Requirement:** Public profiles must NEVER expose private user information (email, phone, exact address).

---

### Module H — Player Rating & Review

**Eligibility:** Only verified participants of a completed and verified match can review each other.

**Review Dimensions:**

1. Teamwork.
2. Punctuality.
3. Sportsmanship.
4. Communication and behaviour.
5. Reliability.

**Rules:**

- One review per reviewer per player per match.
- Optional written comments.
- Review reporting and appeals supported.
- Public aggregate ratings use a transparent methodology with a minimum review-count policy.
- Negative reviews do NOT automatically create misconduct violations.

---

### Module I — Player Misconduct & Moderation

**This is a separate system from reviews.**

**Workflow:**

1. A player submits a misconduct report.
2. The report is recorded with evidence and context.
3. Moderators review the report.
4. A decision is made.
5. Appropriate action is taken.
6. The affected user is notified.
7. An appeal mechanism is available.

**Critical Principles:**

- Unverified allegations or automated AI scores must NOT independently cause permanent bans or severe penalties.
- The system must prioritize fairness, privacy, transparency, and human moderation.
- No public shaming or unverified public blacklists.
- AI may assist in identifying suspicious reports or abusive content (future enhancement).

---

### Module J — Promotions, Offers & Events

**Owner Capabilities:**

- Publish special offers, discounts, and promotional campaigns.
- Publish upcoming sports events, tournaments, and announcements.
- Set promotion duration (temporary promotions).

**Player Experience:**

- See relevant promotions based on selected or current location.
- Explore promotions in other locations.
- Sponsored content is clearly distinguishable from organic recommendations.

---

### Module K — Upcoming & Under-Construction Facilities

**Displayable Information:**

- Facility name.
- Location.
- Facility type.
- Construction status.
- Expected opening date.
- Owner-provided updates.

**Rules:**

- Initially owner-submitted and verified where possible.
- AI-based completion-date prediction is a future feature, only when sufficient reliable historical data exists.

---

### Module L — Notifications

**Notification Types:**

- Booking requests and status updates.
- Match invitations and participation updates.
- Review reminders.
- Promotions and events.
- Account notifications.
- Moderation decisions.

**Architecture:**

- In-app notifications for MVP.
- Architecture must be extensible for future email and push notifications.
- Notifications must be relevant and manageable by users.

---

### Module M — Analytics & Administration

**Player Dashboard (`/dashboard`):**

- Personal activity overview.
- Upcoming matches.
- Booking history.
- Favourite facilities.
- Player recommendations (rule-based initially).

**Owner Dashboard (`/owner/dashboard`):**

- Facility overview (per facility).
- Booking statistics.
- Revenue-related information where available.
- Popular time slots.
- Active promotions.
- Facility performance metrics.

**Admin Dashboard (`/admin/dashboard`):**

- User statistics.
- Facility verification queue.
- Misconduct reports and appeals.
- Moderation activities.
- Platform analytics.
- System health indicators.
