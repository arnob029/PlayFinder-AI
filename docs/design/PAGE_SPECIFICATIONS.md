# PlayFinder AI — Page Specifications

> **Phase:** 1.2 — Application Structure & Navigation
> **Status:** Complete (Phase 1.2 Deliverable)
> **Authority:** ADR-016 (Confirmed, including 2026-11-27 Amendment), PRODUCT_REQUIREMENTS.md, DESIGN_SYSTEM.md
> **Depends on:** `SITEMAP_AND_NAVIGATION.md`, `PHASE_1_2_SCOPE_AND_PLAN.md`

---

## How to Read This Document

Each page specification follows this structure:

- **Purpose** — What this route does for the user.
- **Access Rule** — Who can reach it and how protected routes behave.
- **Layout Zones** — The named regions of the page and their content.
- **Responsive Behavior** — How layout adapts across breakpoints (`base → 2xl`).
- **States** — Loading, empty, error, and success states.
- **SEO** — Metadata, indexing, and canonical requirements.
- **Privacy** — Data exposure rules (critical for match pages).
- **Mock-Data Interface Contract** — The shape of data this page needs from the backend (for Phase 1.4 prototype).

---

## Route 1 — `/` (Homepage)

### Purpose
Entry point and brand showcase. Communicates PlayFinder's value proposition, directs guests toward facility discovery, player discovery, and match finding. Surfaces promotional content.

### Access Rule
Public. No authentication required.

### Layout Zones

| Zone | Content |
|------|---------|
| **Hero** | Full-width editorial section — headline, subheadline, and primary CTA ("Find a Facility" → `/discover`). Background: sports photography or illustrated field. Text: `#FFFFFF` on dark overlay. |
| **Quick Search** | Location-aware search bar embedded in or below hero — select division/district/area or use GPS. Submits to `/discover/[div]/[dist]/[area]`. |
| **Featured Facilities** | Horizontal scrollable row of featured/verified facility cards (max 6). Each card: facility name, sport categories, area, rating, price snippet. Links to `/facilities/[slug]`. |
| **How It Works** | 3-step editorial block: Discover → Book → Play. Icon + short text per step. |
| **Player Community CTA** | Secondary CTA block — "Find teammates" → `/players`, "Join a match" → `/matches`. |
| **Promotions / Events Strip** | Scrollable row of active promotions from owners (Module J). Clearly labeled as promoted. |
| **Footer** | Site-wide footer — logo, nav links, language switcher, copyright, terms/privacy links. |

### Responsive Behavior

| Breakpoint | Behavior |
|---|---|
| `base` | Stacked single-column. Hero occupies full viewport height. Quick search below hero. Featured facilities: horizontal scroll. |
| `md` | 2-column facility card grid option. How-It-Works in a row. |
| `lg+` | Hero with max-width container. Featured facilities: 3-column grid. Full editorial layout. |

### States

| State | Behavior |
|---|---|
| **Loading** | Skeleton loaders for Featured Facilities and Promotions rows. Hero and static content render immediately (SSR). |
| **Empty (no promotions)** | Promotions strip hidden — not shown as empty. |
| **Error (failed facility fetch)** | Featured Facilities section displays: "Could not load facilities right now. [Browse all →]" |

### SEO
- Indexed. Canonical: `/`.
- `<title>`: `PlayFinder — Find Sports Facilities & Matches in Bangladesh`
- `<meta description>`: `Discover sports facilities, book turf slots, and find players for matches in Bangladesh.`
- OpenGraph image: Brand hero image.

### Mock-Data Interface Contract

```typescript
interface HomepageData {
  featuredFacilities: FacilitySummary[]; // max 6
  activePromotions: PromotionSummary[];  // max 8
}

interface FacilitySummary {
  slug: string;
  name: string;
  area: string;
  district: string;
  sports: string[];
  verifiedType: 'commercial_turf' | 'public_playground' | 'other';
  ratingAvg: number | null;
  priceFrom: number | null; // smallest currency unit (BDT paisa)
  currency: 'BDT';
  imageUrl: string | null;
}

interface PromotionSummary {
  id: string;
  facilityName: string;
  facilitySlug: string;
  title: string;
  description: string;
  endsAt: string; // ISO 8601
  isSponsored: boolean;
}
```

---

## Route 2 — `/discover` (Facility Discovery)

### Purpose
Primary facility browsing interface. Players filter, search, and compare facilities. Supports map-based and list-based views.

### Access Rule
Public. No authentication required.

### Layout Zones

| Zone | Content |
|------|---------|
| **Filter Sidebar / Top Filter Bar** | Location (division → district → area), sport category, facility type (commercial turf / public playground / other), price range, distance (when GPS available), availability filter. |
| **Results Area** | Toggle between list view (facility cards) and map view (Leaflet map with facility pins). Active view preference stored in URL param or state. |
| **Facility Card (List View)** | Facility name, type badge (Verified / Playground / Other), sport categories, area & district, price range, rating snippet, thumbnail image, "View Details" link. |
| **Compare Facilities** | Select up to three public listings from the results. Compare location, type, status, sports, amenities, starting price and rating. Selections stay on the page when filtering or switching views, with controls to remove or clear them. The cards stack on narrow screens. Fixture mode labels synthetic data. |
| **Map View** | Leaflet map centered on selected area or user GPS. Facility pins color-coded by type. Click pin → map popover with facility summary + "View Details" link. |
| **Empty / No Results** | "No facilities found in this area yet. [Adjust your filters] or [browse all]." |
| **Breadcrumb** | Home → Discover |

### Responsive Behavior

| Breakpoint | Behavior |
|---|---|
| `base` | Filter bar collapses to a "Filter" button that opens a bottom sheet. Single-column list. Map takes full screen when map view active. |
| `md` | 2-column facility grid in list view. Filter bar inline at top. |
| `lg+` | Split view: filter sidebar (`240px`) left + main content. Map/list toggle in header. Map and list visible simultaneously (split-screen) at `xl+`. |

### States

| State | Behavior |
|---|---|
| **Loading** | Skeleton cards (3–6) while results fetch. Map renders with placeholder tiles. |
| **Empty** | No-results illustration with filter-adjustment guidance. |
| **Error** | "Couldn't load facilities. Try again." with retry button. |
| **GPS Permission Denied** | Fall back to manual location selector — no error shown for GPS denial. |

### SEO
- Indexed. Canonical: `/discover`.
- `<title>`: `Discover Sports Facilities — PlayFinder`

### Mock-Data Interface Contract

```typescript
interface DiscoverFilters {
  division?: string;
  district?: string;
  area?: string;
  sport?: string;
  facilityType?: 'commercial_turf' | 'public_playground' | 'other';
  priceMax?: number;
  lat?: number;   // GPS
  lng?: number;
  radiusKm?: number;
}

interface FacilitySummary { /* same as homepage */ }
interface DiscoverPageData {
  facilities: FacilitySummary[];
  totalCount: number;
  appliedFilters: DiscoverFilters;
}
```

---

## Route 3 — `/discover/[division]/[district]/[area]` (Location-Scoped Discovery)

### Purpose
SEO-optimized location-scoped facility listing. Same interface as `/discover` but pre-filtered to the specified geographic scope.

### Access Rule
Public. Same as `/discover` with canonical location filtering.

### Layout Zones
Same as `/discover`. Breadcrumb: Home → Discover → [Division] → [District] → [Area].

### Responsive Behavior
Identical to `/discover`.

### States
Identical to `/discover`.

### SEO
- Indexed. Canonical: `/discover/[division]/[district]/[area]` (lowercase, hyphenated slugs).
- `<title>`: `Sports Facilities in [Area], [District] — PlayFinder`
- **No duplicate indexable pages:** Location filter combinations must resolve to a single canonical URL. Equivalent filter combos redirect to the canonical form.

### Mock-Data Interface Contract
Same shape as `/discover` with `division`, `district`, `area` pre-populated from route params.

---

## Route 4 — `/facilities/[slug]` (Facility Detail)

### Purpose
Full facility profile. Showcases facility information, booking calendar, promotions, and reviews. Primary conversion point for bookings.

### Access Rule
Public read. Booking actions require authentication (Player role).

### Layout Zones

| Zone | Content |
|------|---------|
| **Image Gallery** | Facility images in a gallery/carousel. Full-width on mobile. |
| **Facility Header** | Name, verification badge, sport categories, facility type, aggregate rating. |
| **Location Block** | Area/district/division text, embedded Leaflet map (non-interactive teaser at mobile, fully interactive at `lg+`). OSM attribution required. |
| **Info Tabs or Sections** | About, Amenities, Pricing, Opening Hours, Contact Details. |
| **Booking Calendar** | Interactive date picker + available time slots (Module D). Slots color-coded: Available (white), Selected (`#B7D86A` tint), Booked/Unavailable (grey, `#F3F4F6`). "Book This Slot" CTA requires login. |
| **Promotions / Events** | Active promotions for this facility (Module J). |
| **Reviews Section** | Aggregate rating breakdown + individual facility reviews. (Facility reviews are distinct from player match reviews.) |
| **Upcoming Under-Construction Notice** | If status is `Under Construction`, show expected opening date and owner updates (Module K). |
| **Breadcrumb** | Home → Discover → [Facility Name] |

### Responsive Behavior

| Breakpoint | Behavior |
|---|---|
| `base` | Single column: gallery → header → info tabs (scrollable) → booking below content. |
| `md` | Two-column: main content left, booking calendar sticky right sidebar. |
| `lg+` | Wider layout. Map fully interactive. Info and booking side-by-side. |

### States

| State | Behavior |
|---|---|
| **Loading** | Skeleton for image gallery, header, tabs. Calendar shows loading placeholder. |
| **Empty (no slots configured)** | "No booking slots available for this facility yet." |
| **Error (facility not found)** | 404 page: "This facility could not be found." with link back to `/discover`. |
| **Booking: Login Required** | Clicking "Book This Slot" shows tooltip/modal: "Log in to book this slot" with "Log In" CTA. |
| **Booking: Submitted** | Success banner: "Booking request submitted!" (Request mode) or "Booking confirmed!" (Instant mode). |

### SEO
- Indexed. Canonical: `/facilities/[slug]`.
- `<title>`: `[Facility Name] — PlayFinder`
- Structured data: `SportsActivityLocation` / `LocalBusiness` (Phase 1.4+).
- **Privacy:** Contact details visible per facility config. No owner personal home address exposed.

### Privacy
- Public facility contact details (business phone, address) are acceptable.
- Do NOT expose facility owner's personal home address or personal email.

### Mock-Data Interface Contract

```typescript
interface FacilityDetailData {
  slug: string;
  name: string;
  verifiedType: 'commercial_turf' | 'public_playground' | 'other';
  verificationStatus: 'active' | 'pending_verification' | 'suspended' | 'under_construction';
  sports: string[];
  amenities: string[];
  description: string;
  location: {
    area: string; district: string; division: string;
    lat: number; lng: number; // for map pin
    displayAddress: string;   // business address (not owner home)
  };
  priceInfo: { slotDurationMin: number; pricePerSlot: number; currency: 'BDT' }[];
  openingHours: { day: string; open: string; close: string; closed: boolean }[];
  contact: { phone?: string; email?: string }; // business contact only
  images: string[];
  ratingAvg: number | null;
  reviewCount: number;
  promotions: PromotionSummary[];
  bookingMode: 'request' | 'instant';
  // Slots fetched separately by selected date
}

interface BookingSlot {
  slotId: string;
  date: string;      // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string;
  status: 'available' | 'booked' | 'blocked' | 'expired';
  pricePerSlot: number;
  currency: 'BDT';
}
```

---

## Route 5 — `/players` (Player Discovery)

### Purpose
Discovery interface for finding other players — filterable by sport, skill level, playing position, and location. Zero private PII exposure.

### Access Rule
Public. No authentication required. Zero private PII exposure.

### Layout Zones

| Zone | Content |
|------|---------|
| **Filter Bar** | Sport category, skill level, playing position, preferred location (area/district). |
| **Player Cards Grid** | Cards showing: avatar, display name, `@username`, preferred sport(s), skill level, playing position, area, aggregate rating snippet. Click → `/players/[username]`. |
| **Breadcrumb** | Home → Players |

### Responsive Behavior

| Breakpoint | Behavior |
|---|---|
| `base` | Single-column player cards. Filter bar: horizontal scroll chips. |
| `md` | 2-column card grid. |
| `lg+` | 3-column card grid. Filter sidebar left. |

### States

| State | Behavior |
|---|---|
| **Loading** | Skeleton player cards. |
| **Empty** | "No players found with these filters. [Clear filters]." |
| **Error** | "Couldn't load players. Try again." |

### SEO
- Indexed. Canonical: `/players`.
- `<title>`: `Find Players — PlayFinder`

### Privacy
- **ZERO private PII.** Only public profile fields: display name, `@username`, sport, skill, position, area, public rating.
- Email, phone, full address MUST NEVER appear.

### Mock-Data Interface Contract

```typescript
interface PlayerSummary {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  preferredSports: string[];
  skillLevel: 'beginner' | 'intermediate' | 'advanced' | 'professional';
  playingPosition: string | null;
  preferredArea: string | null;
  preferredDistrict: string | null;
  ratingAvg: number | null;
  reviewCount: number;
}

interface PlayerDiscoveryData {
  players: PlayerSummary[];
  totalCount: number;
}
```

---

## Route 6 — `/players/[username]` (Public Player Profile)

### Purpose
Full public profile for a player. Shows sports identity, match history, aggregate ratings, and verified reviews. Zero private PII.

### Access Rule
Public. No authentication required. Zero private PII exposure.

### Layout Zones

| Zone | Content |
|------|---------|
| **Profile Header** | Avatar, display name, `@username`, preferred sport(s), skill level, playing position, preferred location (area only). |
| **Stats Bar** | Matches played, aggregate rating (per dimension), review count. |
| **Match History** | List of past matches (Verified only) — sport, date, general area. No exact venue. No other participants' private info. |
| **Verified Reviews** | Reviews written by other confirmed match participants. Each review: reviewer's display name + avatar, rating dimensions, optional comment. Reviewer identity: public display name only. |
| **Community Indicators** | Reputation badges (future — Phase 4+). |
| **Breadcrumb** | Home → Players → [Display Name] |

### Responsive Behavior

| Breakpoint | Behavior |
|---|---|
| `base` | Stacked: header → stats → match history → reviews. |
| `lg+` | 2-column: profile summary left, activity and reviews right. |

### States

| State | Behavior |
|---|---|
| **Loading** | Skeleton header + skeleton review list. |
| **Empty (no reviews)** | "No reviews yet." in reviews section. |
| **Profile not found** | 404: "Player not found." with link to `/players`. |

### SEO
- Indexed. Canonical: `/players/[username]`.
- `<title>`: `[Display Name] (@[username]) — PlayFinder`
- OpenGraph: public avatar, display name, sport.

### Privacy
- ZERO private PII. Email, phone, home address, misconduct reports MUST NEVER appear.
- Match history shows only Verified matches at a general location level.
- Reviews show reviewer's public name only.

### Mock-Data Interface Contract

```typescript
interface PlayerProfileData {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  preferredSports: string[];
  skillLevel: string;
  playingPosition: string | null;
  experience: string | null;
  preferredArea: string | null;
  preferredDistrict: string | null;
  matchesPlayed: number;
  ratings: {
    teamwork: number | null; punctuality: number | null;
    sportsmanship: number | null; communication: number | null; reliability: number | null;
    overall: number | null; reviewCount: number;
  };
  recentMatchHistory: {
    matchId: string; sport: string; date: string;
    generalLocation: string; // area/district only — NOT exact venue
  }[];
  reviews: {
    reviewId: string;
    reviewerDisplayName: string; reviewerUsername: string; reviewerAvatarUrl: string | null;
    ratings: { teamwork: number; punctuality: number; sportsmanship: number; communication: number; reliability: number; };
    comment: string | null; createdAt: string;
  }[];
}
```

---

## Route 7 — `/matches` (Match Discovery)

### Purpose
Browse and filter open and upcoming matches to join. Surfaces `Open` matches and upcoming `Full` matches (no join action). `In Progress`, `Completed`, `Verified`, `Cancelled`, `Disputed`, and non-upcoming `Full` matches are excluded.

### Access Rule
Public. No authentication required. `In Progress`, `Completed`, `Verified`, `Cancelled`, `Disputed`, and non-upcoming `Full` matches excluded.

### Layout Zones

| Zone | Content |
|------|---------|
| **Filter Bar** | Sport, skill level, location (area/district), date range. |
| **Match Cards List** | Each card: sport, match status badge, date & time, general area, available slots remaining, organizer's display name + avatar. CTA: "View Match" → `/matches/[matchId]`. |
| **Status Badges** | `Open` (Success green), `Full` (Warning amber — upcoming only). |
| **Breadcrumb** | Home → Matches |

### Responsive Behavior

| Breakpoint | Behavior |
|---|---|
| `base` | Single-column card list. Filter: horizontal scroll chips. |
| `md` | 2-column match card grid. |
| `lg+` | 3-column grid or single wide-column list with filter sidebar. |

### States

| State | Behavior |
|---|---|
| **Loading** | Skeleton match cards. |
| **Empty** | "No open matches right now. [Create one →]" with CTA to `/matches/create` (shown for authenticated players) or "Log in to create a match" (guests). |
| **Error** | "Couldn't load matches. Try again." |

### SEO
- Indexed. Canonical: `/matches`.
- `<title>`: `Open Matches — PlayFinder`
- **Only `Open` and upcoming `Full` matches surfaced.** `In Progress`, `Completed`, `Verified`, `Cancelled`, `Disputed`, and non-upcoming `Full` matches must not appear in this listing.

### Mock-Data Interface Contract

```typescript
interface MatchSummary {
  matchId: string;
  sport: string;
  status: 'Open' | 'Full'; // only Open and upcoming Full appear on /matches
  date: string;        // YYYY-MM-DD
  time: string;        // HH:MM (local time)
  generalLocation: string; // area + district only
  skillLevel: string;
  requiredPlayers: number;
  confirmedPlayers: number;
  slotsRemaining: number;
  organizer: { displayName: string; username: string; avatarUrl: string | null; };
}

interface MatchDiscoveryData {
  matches: MatchSummary[];
  totalCount: number;
}
```

---

## Route 8 — `/matches/create` (Create Match)

### Purpose
Authenticated players create a new sports match — specifying sport, location, date/time, required players, and skill level.

### Access Rule
**Protected — Player role only.** Unauthenticated users redirected to `/login?next=/matches/create`. Turf Owners and Admins: redirect to their dashboard.

### Layout Zones

| Zone | Content |
|------|---------|
| **Page Header** | "Create a Match" title, brief instruction. |
| **Form** | Sport category selector, location selector (area/district), optional facility link (nullable booking reference), date picker, start/end time, required number of players, preferred skill level, description (optional). |
| **Submit CTA** | "Create Match" primary button. Cancel link → `/matches`. |
| **Breadcrumb** | Home → Matches → Create Match |

### Responsive Behavior

| Breakpoint | Behavior |
|---|---|
| `base` | Single-column stacked form. Date picker: full-screen modal on mobile. |
| `lg+` | Centered form with max-width (`640px`). |

### States

| State | Behavior |
|---|---|
| **Loading (submitting)** | Submit button shows spinner + disabled. Form fields disabled during submission. |
| **Validation Error** | Inline error messages per field. Form does not submit. |
| **Success** | Redirect to `/matches/[newMatchId]` with success toast: "Match created!" |
| **Server Error** | Error banner above form: "Something went wrong. Please try again." |

### SEO
- **noindex, nofollow.** Not discoverable by search engines.
- `<title>`: `Create a Match — PlayFinder`

### Privacy
- Exact venue/meeting instructions entered during match creation are stored but NOT surfaced publicly. See match detail privacy rules.

### Mock-Data Interface Contract

```typescript
interface CreateMatchPayload {
  sport: string;
  area: string;
  district: string;
  division: string;
  bookingId: string | null;    // nullable — optional facility booking link
  date: string;                // YYYY-MM-DD
  startTime: string;           // HH:MM
  endTime: string;
  requiredPlayers: number;
  skillLevel: 'beginner' | 'intermediate' | 'advanced' | 'any';
  description: string | null;
  meetingInstructions: string | null; // PRIVATE — Tier 3 only
  exactVenueDetails: string | null;   // PRIVATE — Tier 3 only
}
```

---

## Route 9 — `/matches/[matchId]` (Match Detail)

### Purpose
Full match details page. Implements 3-tier privacy access model. Access level determines what information is shown.

### Access Rule
**Tiered — see §3.3 of `PHASE_1_2_SCOPE_AND_PLAN.md`.**
- Tier 1: Public (unauthenticated or non-participant).
- Tier 2: Authenticated non-participant.
- Tier 3: Confirmed participant OR authorized match organizer.

### Layout Zones by Tier

#### Tier 1 — Public View (always visible)

| Zone | Content |
|------|---------|
| **Match Header** | Sport, match status badge, date & time, general location (area/district), skill level, slots (confirmed/required). |
| **Organizer Card** | Organizer's display name, `@username`, public avatar, public reputation. Links to `/players/[username]`. |
| **Match Description** | Optional organizer-provided public description. |
| **Login CTA (if Open)** | "Log in to request to join" / "Log in to join this match." |
| **Status-specific message** | `Full`: "This match is full." `In Progress`: "Match is currently underway." |

#### Tier 2 — Authenticated Non-Participant additions

| Zone | Content |
|------|---------|
| **Join / Request Action** | When status = `Open`: "Join this Match" or "Request to Join" button. Participant status join-request vs. direct join flow to be finalized in Phase 2/4. |

#### Tier 3 — Confirmed Participant OR Authorized Organizer additions

| Zone | Content |
|------|---------|
| **Exact Venue Details** | Full venue address, meeting-point instructions, private booking reference (if linked). |
| **Participant List** | Full list of **Confirmed** participants only: avatar, display name, `@username`, team assignment. Links to `/players/[username]`. Unconfirmed (`Invited` / `Joined`) participant details are never exposed to ordinary participants. |
| **Team Assignments** | Team display (if organizer has assigned teams). |
| **Organizer Management Panel** (organizer only) | Manage confirmed participants and separate organizer-only unconfirmed (`Invited` / `Joined`) participant list, cancel match, post-match verification trigger. |
| **Post-Match Actions** | When match status is `Completed`: show "Match finished — awaiting verification" (reviews locked). When match status is `Verified`: confirmed participants see "Write a Review" for eligible confirmed co-participants (Module H). |

### Responsive Behavior

| Breakpoint | Behavior |
|---|---|
| `base` | Single column: header → public info → participant list (Tier 3) → actions. |
| `lg+` | 2-column: match info left, action panel + participant list right sidebar. |

### States

| State | Behavior |
|---|---|
| **Loading** | Skeleton header and body. Tiered content loads after auth check. |
| **Match not found** | 404: "Match not found." with link to `/matches`. |
| **Match Completed / Verified (Tier 1/2)** | Minimal public view. Status badge: Completed / Verified. No join action. No exact venue. |
| **Match Cancelled (Tier 1/2)** | "This match has been cancelled." Status badge. No join action. |
| **Match Disputed (Tier 1/2)** | "This match is under review." No sensitive details. |
| **Join: Success** | Toast: "Join action submitted." Page updates to Tier 3 view once participation status is `Confirmed`. |
| **Join: Error** | Toast: "Could not join. The match may be full or closed." |
| **Review Submitted** | Toast: "Review submitted." Review input disabled. |

### SEO

| Match Status | Indexing | `<meta robots>` | `<title>` |
|---|---|---|---|
| `Open`, upcoming `Full` | Indexed | `index, follow` | `[Sport] Match on [Date] — PlayFinder` |
| `In Progress`, `Completed`, `Verified`, `Cancelled`, `Disputed` (and non-upcoming `Full`) | noindex | `noindex, nofollow` | *(served but not indexed)* |

> [!CAUTION]
> Private venue details, meeting instructions, booking references, and participant contact information must NEVER appear in `<title>`, `<meta description>`, OpenGraph tags, structured data, or server-rendered HTML visible to Tier 1/2 viewers.

### Mock-Data Interface Contract

```typescript
// Tier 1 — always returned
interface MatchDetailPublic {
  matchId: string;
  sport: string;
  status: 'Open' | 'Full' | 'In Progress' | 'Completed' | 'Verified' | 'Cancelled' | 'Disputed';
  date: string; time: string;
  generalLocation: string; // area + district
  skillLevel: string;
  requiredPlayers: number;
  confirmedPlayers: number;
  description: string | null;        // public organizer description
  organizer: { displayName: string; username: string; avatarUrl: string | null; };
}

// Tier 2 additions — authenticated non-participant (or not yet Confirmed)
interface MatchDetailAuthenticated extends MatchDetailPublic {
  viewerParticipantStatus: 'none' | 'Invited' | 'Joined'; // not yet Confirmed
  canJoin: boolean;
}

// Tier 3 additions — Confirmed participant OR authorized match organizer
interface MatchDetailParticipant extends MatchDetailPublic {
  viewerParticipantStatus: 'Confirmed' | null; // 'Confirmed' participant, or null if non-playing organizer
  viewerIsOrganizer: boolean; // true if authorized match organizer
  exactVenueDetails: string;         // PRIVATE
  meetingInstructions: string | null; // PRIVATE
  bookingReference: string | null;   // PRIVATE
  participants: {
    participantId: string;
    displayName: string; username: string; avatarUrl: string | null;
    status: 'Confirmed'; // Confirmed participants only
    teamLabel: string | null;
  }[];
  organizerManagedParticipants?: { // Organizer-only (never exposed to ordinary participants)
    participantId: string;
    displayName: string; username: string; avatarUrl: string | null;
    status: 'Invited' | 'Joined';
  }[];
  canWriteReview: boolean; // true only when match status is Verified and viewer is a Confirmed participant
}
```

---

## Route 10 — `/login` (Login)

### Purpose
Secure authentication entry. Players and owners log in with email/password.

### Access Rule
Public. Authenticated users redirected to their role-appropriate dashboard.

### Layout Zones

| Zone | Content |
|------|---------|
| **Centered Form Card** | Email input, password input, "Forgot password?" link, "Log In" button. |
| **Register Link** | "Don't have an account? Sign up →" `/register`. |
| **Role Note** | "Admin accounts are not created through public registration." |

### Responsive Behavior
Single-column centered form on all breakpoints. Max-width `400px`. Vertically centered on page.

### States

| State | Behavior |
|---|---|
| **Loading** | Button spinner + disabled. Fields disabled. |
| **Validation Error** | Inline field errors. |
| **Auth Error** | "Invalid email or password." banner below form. |
| **Success** | Redirect to `?next` parameter or role dashboard. |
| **Network Error** | "Something went wrong. Please try again." |

### SEO
noindex. `<title>`: `Log In — PlayFinder`

### Mock-Data Interface Contract

```typescript
interface LoginPayload { email: string; password: string; }
interface LoginResponse { role: 'player' | 'owner' | 'super_admin'; redirectTo: string; }
```

---

## Route 11 — `/register` (Registration)

### Purpose
Account creation for Players and Turf Owners. Role selection is explicit.

### Access Rule
Public. Authenticated users redirected to their role-appropriate dashboard.

### Layout Zones

| Zone | Content |
|------|---------|
| **Role Selector** | Prominent toggle or step: "I'm a Player" / "I'm a Turf Owner." Visually distinct. |
| **Player Form** | Display name, username, email, password, confirm password. |
| **Owner Form** | Business name, contact name, email, password, confirm password. |
| **Submit CTA** | "Create Account" button. |
| **Login Link** | "Already have an account? Log in →" `/login`. |

### Responsive Behavior
Single-column centered form. Max-width `480px`. Vertically centered.

### States

| State | Behavior |
|---|---|
| **Loading** | Spinner + disabled. |
| **Validation Error** | Inline errors per field. |
| **Username taken** | Real-time inline check: "This username is already taken." |
| **Email taken** | "An account with this email already exists." |
| **Success** | Redirect to role-appropriate dashboard with welcome toast. |

### SEO
noindex. `<title>`: `Sign Up — PlayFinder`

### Mock-Data Interface Contract

```typescript
interface RegisterPlayerPayload {
  role: 'player';
  displayName: string; username: string; email: string; password: string;
}
interface RegisterOwnerPayload {
  role: 'owner';
  businessName: string; contactName: string; email: string; password: string;
}
```

---

## Route 12 — `/dashboard` (Player Dashboard)

### Purpose
Personal activity hub for authenticated players. Upcoming matches, booking history, favourites, notifications, recommendations.

### Access Rule
**Protected — Player role.** Unauthenticated → `/login?next=/dashboard`. Non-player roles → their dashboard.

### Layout Zones

| Zone | Content |
|------|---------|
| **Dashboard Sidebar** | Navigation: Overview, My Matches, My Bookings, Favourites, Notifications, My Profile, Settings. See `SITEMAP_AND_NAVIGATION.md §2.3`. |
| **Overview Panel** | Welcome card, quick stats (matches played, upcoming matches, active bookings), player recommendations strip. |
| **My Matches Section** | Upcoming matches list (with join/manage CTAs), past matches (Verified — with review CTA), cancelled matches. |
| **My Bookings Section** | Booking history table: facility, date, time, status badge, price. Cancel action where eligible. |
| **Favourite Facilities Section** | Saved facility cards. |
| **Notifications Section** | Chronological notification list: booking status, match invitations, review reminders, platform notices. Mark as read. |
| **Settings Section** | Profile image upload, display name, username (edit rules TBD), preferred sport/location, privacy settings placeholder. |

### Responsive Behavior

| Breakpoint | Behavior |
|---|---|
| `base` | Sidebar collapses to top tab strip. Sections stacked full-width. |
| `lg+` | Persistent sidebar left, main content right. |

### States

| State | Behavior |
|---|---|
| **Loading** | Skeleton per section. |
| **Empty (no bookings)** | "No bookings yet. [Discover facilities →]" |
| **Empty (no matches)** | "No matches yet. [Browse matches →]" or "[Create a match →]" |
| **Empty (no notifications)** | "You're all caught up." |

### SEO
noindex. `<title>`: `My Dashboard — PlayFinder`

### Mock-Data Interface Contract

```typescript
interface PlayerDashboardData {
  player: { displayName: string; username: string; avatarUrl: string | null; };
  upcomingMatches: MatchSummaryWithStatus[];
  recentBookings: BookingSummary[];
  favouriteFacilities: FacilitySummary[];
  unreadNotificationCount: number;
  notifications: NotificationItem[];
}

interface BookingSummary {
  bookingId: string; facilityName: string; facilitySlug: string;
  date: string; startTime: string; endTime: string;
  status: 'Pending' | 'Confirmed' | 'Rejected' | 'Cancelled' | 'Expired' | 'Completed';
  price: number; currency: 'BDT';
}

interface NotificationItem {
  id: string; type: string; message: string;
  relatedEntityType: 'match' | 'booking' | 'review' | 'account' | 'platform';
  relatedEntityId: string | null; isRead: boolean; createdAt: string;
}
```

---

## Route 13 — `/owner/dashboard` (Owner Dashboard)

### Purpose
Facility management hub for authenticated Turf Owners. Manage bookings, availability, promotions, and view analytics per facility.

### Access Rule
**Protected — Turf Owner role.** Unauthenticated → `/login?next=/owner/dashboard`. Non-owner roles → their dashboard.

### Layout Zones

| Zone | Content |
|------|---------|
| **Sidebar + Facility Switcher** | Multi-facility dropdown at top. Navigation: Overview, Bookings, Availability, Promotions, Analytics, Settings. See `SITEMAP_AND_NAVIGATION.md §2.4`. |
| **Overview Panel** | Active facility stats: today's bookings count, upcoming bookings, revenue-related metrics (placeholder for MVP), active promotions count. |
| **Bookings Section** | Table: player display name, slot date/time, booking mode, status, action (Confirm / Reject / Cancel). |
| **Availability Section** | Calendar-based slot block management. Owner can mark slots as unavailable, configure operating hours. |
| **Promotions Section** | Active promotions list. Create/edit/end promotions. |
| **Analytics Section** | Charts: booking volume by date, popular time slots, facility performance metrics. |
| **Settings Section** | Facility info management (name, description, images, sports, amenities, pricing, hours, booking mode). |

### Responsive Behavior

| Breakpoint | Behavior |
|---|---|
| `base` | Sidebar → top tab strip. Tables become card-based stacked lists. |
| `xl+` | Full sidebar + data-dense table layouts. |

### States

| State | Behavior |
|---|---|
| **Loading** | Skeleton tables and stats. |
| **Empty (no bookings)** | "No bookings yet for this facility." |
| **No facilities yet** | "You haven't added any facilities. [Add your first facility →]" (future — facility creation flow, Phase 2+). |

### SEO
noindex. `<title>`: `Owner Dashboard — PlayFinder`

### Mock-Data Interface Contract

```typescript
interface OwnerDashboardData {
  owner: { displayName: string; email: string; };
  facilities: FacilitySummary[];        // all owned facilities (for switcher)
  activeFacilityId: string;
  stats: { todayBookings: number; upcomingBookings: number; activePromotions: number; };
  recentBookings: OwnerBookingSummary[];
  activePromotions: PromotionSummary[];
}

interface OwnerBookingSummary {
  bookingId: string;
  playerDisplayName: string;    // public display name only — no private PII
  date: string; startTime: string; endTime: string;
  bookingMode: 'request' | 'instant';
  status: 'Pending' | 'Confirmed' | 'Rejected' | 'Cancelled' | 'Expired' | 'Completed';
  price: number; currency: 'BDT';
}
```

---

## Route 14 — `/admin/dashboard` (Admin Dashboard)

### Purpose
Platform administration and moderation interface for Super Admin.

### Access Rule
**Protected — Super Admin.** Signed-out users can reach the login page.

> [!NOTE]
Account roles and authorization follow ADR-017.

### Layout Zones

| Zone | Content |
|------|---------|
| **Admin Sidebar** | Overview, Facility Verification Queue, Misconduct Reports, User Management, Appeals, Moderation Log, Platform Analytics. |
| **Overview Panel** | Key metrics: pending verification count, open misconduct reports, open appeals, active users (today). |
| **Facility Verification Queue** | Table: facility name, owner, submission date, status, "Verify" / "Reject" actions. |
| **Misconduct Reports Section** | Table: reporter, reported player, match reference, report type, status, review action. |
| **User Management Section** | Search users by name/email. View account status. Actions: suspend, unsuspend (Super Admin). |
| **Appeals Section** | Table: appellant, appeal type, status, action. |
| **Moderation Log** | Chronological audit log: actor, action type, target entity, reason, timestamp. Read-only. |
| **Platform Analytics Section** | Charts: user registrations, active bookings, match activity, moderation activity. |

### Responsive Behavior

| Breakpoint | Behavior |
|---|---|
| `base` | Sidebar → top tab strip. Tables → stacked card lists. |
| `xl+` | Full sidebar + data-dense table layouts. Moderation log fixed height with scroll. |

### States

| State | Behavior |
|---|---|
| **Loading** | Skeleton tables and stat counters. |
| **Empty queues** | "No items pending." per section. |
| **Action: Confirm** | Facility verified — table row status updates inline or with page refresh. |
| **Action: Error** | Inline error toast per action. |

### SEO
noindex. `<title>`: `Admin Dashboard — PlayFinder`

### Privacy
- User management must display only necessary identity info (display name, username, email) to admins.
- Moderation log must be admin-only and not leaked to any public interface.
- Misconduct report details are strictly admin-visible.

### Mock-Data Interface Contract

```typescript
interface AdminDashboardData {
  stats: {
    pendingFacilityVerifications: number;
    openMisconductReports: number;
    openAppeals: number;
    activeUsersToday: number;
  };
  facilityQueue: {
    facilityId: string; name: string; ownerDisplayName: string;
    submittedAt: string; status: 'pending_verification';
  }[];
  misconductReports: {
    reportId: string; reporterUsername: string; reportedUsername: string;
    matchId: string | null; reportType: string;
    status: 'open' | 'under_review' | 'resolved';
    createdAt: string;
  }[];
  recentAuditLog: {
    logId: string; actor: string; action: string;
    targetEntityType: string; targetEntityId: string;
    reason: string | null; newState: string | null; timestamp: string;
  }[];
}
```

---

## Appendix A — Common UI States Reference

| State | Visual Treatment | Design Token |
|---|---|---|
| **Loading (skeleton)** | Pulsing `#EFF2EC` → `#DCE1DA` animated gradient | `--color-bg-surface-muted` |
| **Success / Confirmed** | `#14532D` text on `#ECFDF3` badge | Semantic Success tokens |
| **Warning / Pending** | `#854D0E` text on `#FEF9C3` badge | Semantic Warning tokens |
| **Error / Rejected** | `#991B1B` text on `#FEF2F2` banner | Semantic Error tokens |
| **Info / In Progress** | `#1E40AF` text on `#EFF6FF` badge | Semantic Info tokens |
| **Unavailable / Blocked** | `#4B5563` text on `#F3F4F6` chip | Semantic Unavailable tokens |
| **Empty state** | Centered icon + short message + optional CTA | `--color-text-secondary` (`#56605B`) |
| **404 not found** | Full-page centered message + navigation link | — |

> **Global Error Boundary & Fallback:** All 14 routes inherit a consistent global error boundary/fallback (localized message from `errors.json` + retry or home recovery CTA, styled with Semantic Error tokens `#991B1B` on `#FEF2F2`). Route-specific `Error` rows in individual page tables document only route-specific failure modes (e.g., 404 entity not found, inline fetch retry, or form/auth validation errors).

## Appendix B — Global Form Validation Rules

- All required fields: show asterisk (*) and inline error on submit or on blur if empty.
- Error text: `--color-semantic-error-text` (`#991B1B`), font `Inter 400 14px`.
- Focus ring: `2px solid #174C3C`, `outline-offset: 2px` on all interactive inputs.
- Disabled state: `#EFF2EC` background, `#747D78` text — not clickable.
- Minimum touch target: `44x44px` per WCAG and DESIGN_SYSTEM.md §6.

## Appendix C — Match Status → UI Badge Mapping

| Match Status | Badge Label | Color Tokens |
|---|---|---|
| `Open` | Open | Success: `#14532D` / `#ECFDF3` |
| `Full` | Full | Warning: `#854D0E` / `#FEF9C3` |
| `In Progress` | In Progress | Info: `#1E40AF` / `#EFF6FF` |
| `Completed` | Completed | Unavailable: `#4B5563` / `#F3F4F6` |
| `Verified` | Verified | Success: `#14532D` / `#ECFDF3` (distinct label) |
| `Cancelled` | Cancelled | Error: `#991B1B` / `#FEF2F2` |
| `Disputed` | Disputed | Error: `#991B1B` / `#FEF2F2` |
