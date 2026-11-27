# PlayFinder AI — Sitemap & Navigation Architecture

> **Phase:** 1.2 — Application Structure & Navigation
> **Status:** Complete (Phase 1.2 Deliverable)
> **Authority:** ADR-016 (Confirmed, including 2026-11-27 Amendment)
> **Depends on:** `PHASE_1_2_SCOPE_AND_PLAN.md`, `PRODUCT_REQUIREMENTS.md`, `DESIGN_SYSTEM.md`

---

## 1. Complete Sitemap & Route Hierarchy

### 1.1 Route Table (All 14 Confirmed Routes)

| # | Route | Purpose | Module(s) | Access | SEO |
|---|-------|---------|-----------|--------|-----|
| 1 | `/` | Homepage | A, B, J | Public | Indexed |
| 2 | `/discover` | Facility discovery | B | Public | Indexed |
| 3 | `/discover/[division]/[district]/[area]` | Location-scoped discovery | B | Public | Indexed (canonicalized) |
| 4 | `/facilities/[slug]` | Facility detail | B, C, D, J | Public | Indexed |
| 5 | `/players` | Player discovery | E | Public (zero PII) | Indexed |
| 6 | `/players/[username]` | Public player profile | E, G, H | Public (zero PII) | Indexed |
| 7 | `/matches` | Match discovery | F | Public (Open/upcoming only) | Indexed |
| 8 | `/matches/create` | Create a match | F | Protected — Player | noindex |
| 9 | `/matches/[matchId]` | Match detail | F, H | Tiered (Public/Auth/Participant) | See §3.3 |
| 10 | `/login` | Login | A | Public (redirect if authed) | noindex |
| 11 | `/register` | Register (Player / Owner) | A | Public (redirect if authed) | noindex |
| 12 | `/dashboard` | Player dashboard | D, F, L, M | Protected — Player | noindex |
| 13 | `/owner/dashboard` | Owner dashboard | C, D, J, M | Protected — Turf Owner | noindex |
| 14 | `/admin/dashboard` | Admin dashboard | I, M | Protected — Super Admin / Moderator | noindex |

### 1.2 Route Hierarchy (Parent → Child)

```
/ (Homepage)
├── /discover
│   └── /discover/[division]/[district]/[area]
├── /facilities/[slug]
├── /players
│   └── /players/[username]
├── /matches
│   ├── /matches/create
│   └── /matches/[matchId]
├── /login
├── /register
├── /dashboard
├── /owner/dashboard
└── /admin/dashboard
```

### 1.3 Module-to-Route Mapping

| Module | Primary Route(s) | Secondary Route(s) |
|--------|------------------|--------------------|
| A — Auth & User Management | `/login`, `/register` | `/dashboard`, `/owner/dashboard`, `/admin/dashboard` |
| B — Sports Facility Discovery | `/discover`, `/discover/[division]/[district]/[area]` | `/` |
| C — Facility Details & Saved | `/facilities/[slug]` | `/dashboard` (saved facilities) |
| D — Booking & Availability | `/facilities/[slug]` (calendar) | `/dashboard` (booking history) |
| E — Player Discovery & Matching | `/players` | `/players/[username]` |
| F — Match & Team Management | `/matches`, `/matches/create`, `/matches/[matchId]` | `/dashboard` |
| G — Player Profiles & Reputation | `/players/[username]` | `/players` |
| H — Player Rating & Review | `/players/[username]`, `/matches/[matchId]` | `/dashboard` |
| I — Misconduct & Moderation | `/admin/dashboard` | — |
| J — Promotions, Offers & Events | `/facilities/[slug]`, `/` | `/owner/dashboard` |
| K — Upcoming & Under-Construction | `/discover`, `/facilities/[slug]` | — |
| L — Notifications | `/dashboard` | All authenticated routes |
| M — Analytics & Administration | `/dashboard`, `/owner/dashboard`, `/admin/dashboard` | — |

---

## 2. Navigation Architecture

### 2.1 Global Top Navigation Bar

**Visible on all public and authenticated routes.**

| Element | Guest (Unauthenticated) | Player | Turf Owner | Admin |
|---------|------------------------|--------|------------|-------|
| Brand logo / wordmark (links to `/`) | ✅ | ✅ | ✅ | ✅ |
| "Discover" (→ `/discover`) | ✅ | ✅ | ✅ | — |
| "Players" (→ `/players`) | ✅ | ✅ | ✅ | — |
| "Matches" (→ `/matches`) | ✅ | ✅ | ✅ | — |
| Language switcher (EN / বাং) | ✅ | ✅ | ✅ | ✅ |
| "Log In" button (→ `/login`) | ✅ | — | — | — |
| "Sign Up" button (→ `/register`) | ✅ | — | — | — |
| Notification bell (→ `/dashboard#notifications`) | — | ✅ | ✅ | ✅ |
| User avatar menu | — | ✅ | ✅ | ✅ |

**User avatar menu items (dropdown):**

- **Player:** "My Dashboard" → `/dashboard`, "My Profile" → `/players/[username]`, "Settings" → `/dashboard#settings`, "Log Out"
- **Owner:** "Owner Dashboard" → `/owner/dashboard`, "Settings" → `/owner/dashboard#settings`, "Log Out"
- **Admin:** "Admin Dashboard" → `/admin/dashboard`, "Log Out"

### 2.2 Mobile Navigation Drawer

**Triggered by hamburger button in top bar at `< lg` breakpoint.**

Drawer slides in from the left side. Overlay background dims the page content.

**Contents (in order):**
1. Brand logo.
2. Navigation links: Discover, Players, Matches.
3. If authenticated: role-specific dashboard link, "My Profile" (Player only), Notifications summary.
4. Language switcher.
5. If unauthenticated: "Log In" and "Sign Up" buttons.
6. If authenticated: "Log Out" at bottom.

**Touch interactions:**
- Swipe left to dismiss drawer.
- Drawer closes on overlay tap.
- Drawer closes on navigation link activation.

### 2.3 Player Dashboard Sidebar (`/dashboard`)

**Visible on `/dashboard` at `>= lg` breakpoint as a persistent left sidebar. At `< lg`: collapsible top tab strip.**

| Sidebar Item | Destination / Anchor | Icon Concept |
|---|---|---|
| Overview | `/dashboard` | Home |
| My Matches | `/dashboard#matches` | Ball / Sport |
| My Bookings | `/dashboard#bookings` | Calendar |
| Favourite Facilities | `/dashboard#favourites` | Bookmark |
| Notifications | `/dashboard#notifications` | Bell |
| My Profile | `/players/[username]` | Person |
| Settings | `/dashboard#settings` | Gear |

### 2.4 Owner Dashboard Sidebar + Multi-Facility Switcher (`/owner/dashboard`)

**Visible on `/owner/dashboard` at `>= lg` breakpoint.**

**Multi-facility switcher** appears at the top of the sidebar — a dropdown that lets owners switch context between facilities they manage. All dashboard content below reflects the selected facility.

| Sidebar Item | Destination / Anchor | Icon Concept |
|---|---|---|
| Facility Switcher (dropdown) | Context selector | Building |
| Overview | `/owner/dashboard` | Home |
| Bookings | `/owner/dashboard#bookings` | Calendar |
| Availability | `/owner/dashboard#availability` | Clock |
| Promotions | `/owner/dashboard#promotions` | Tag |
| Analytics | `/owner/dashboard#analytics` | Chart |
| Settings | `/owner/dashboard#settings` | Gear |

**Note:** Owners managing more than one facility see all facilities in the switcher dropdown. Facility-specific data always reflects the active selection.

### 2.5 Admin Dashboard Sidebar (`/admin/dashboard`)

**Visible on `/admin/dashboard` at `>= lg` breakpoint.**

| Sidebar Item | Destination / Anchor |
|---|---|
| Overview | `/admin/dashboard` |
| Facility Verification Queue | `/admin/dashboard#facilities` |
| Misconduct Reports | `/admin/dashboard#reports` |
| User Management | `/admin/dashboard#users` |
| Appeals | `/admin/dashboard#appeals` |
| Moderation Log | `/admin/dashboard#moderation-log` |
| Platform Analytics | `/admin/dashboard#analytics` |

**Super Admin vs. Moderator access:** Per the proposed permission matrix in `PRODUCT_REQUIREMENTS.md` §1.3 — exact permission boundaries require owner approval before Phase 2 RBAC implementation. Sidebar items may be conditionally hidden based on role.

### 2.6 Breadcrumbs

Breadcrumbs appear below the top navigation bar on detail and nested pages.

| Page | Breadcrumb |
|------|------------|
| `/discover` | Home → Discover |
| `/discover/[division]/[district]/[area]` | Home → Discover → [Division] → [District] → [Area] |
| `/facilities/[slug]` | Home → Discover → [Facility Name] |
| `/players` | Home → Players |
| `/players/[username]` | Home → Players → [Display Name] |
| `/matches` | Home → Matches |
| `/matches/create` | Home → Matches → Create Match |
| `/matches/[matchId]` | Home → Matches → [Match Sport] on [Date] |

**Rules:**
- Not displayed on `/`, `/login`, `/register`, or any dashboard route.
- Each crumb is a navigable link except the last (current page).
- Bangla and English crumbs switch with the active locale.

---

## 3. Role-Based Navigation Flows

### 3.1 Unauthenticated Guest Flow

```
Landing (/)
  → Browse Discover (/discover)
       → Filter by location (/discover/[division]/[district]/[area])
       → Facility Detail (/facilities/[slug])
            → Booking CTA → redirect to /login
  → Browse Players (/players)
       → Player Profile (/players/[username])  [public read-only]
  → Browse Matches (/matches)
       → Match Detail (/matches/[matchId])  [Tier 1 public view]
            → "Join this match" CTA → redirect to /login
  → Log In (/login)
  → Sign Up (/register)
```

### 3.2 Player Post-Login Flow

```
Post-login → redirect to /dashboard
  → Discover facilities → Book a slot
  → Browse Matches (/matches)
       → View match detail → Join (Tier 2 authenticated view)
  → Create a Match (/matches/create)
  → Confirmed match participation (or organized match) → /matches/[matchId] (Tier 3: exact venue visible)
  → Player Discovery (/players)
  → View own profile (/players/[username])
  → Notifications (bell icon or /dashboard#notifications)
```

### 3.3 Turf Owner Post-Login Flow

```
Post-login → redirect to /owner/dashboard
  → Select facility (multi-facility switcher)
  → Manage bookings, availability, promotions
  → View public-facing facility listing (/facilities/[slug])
```

### 3.4 Admin Post-Login Flow

```
Post-login → redirect to /admin/dashboard
  → Review facility verification queue
  → Review misconduct reports / manage appeals
  → Manage user accounts
  → View platform analytics
```

### 3.5 Authentication Redirect Rules

| Situation | Behavior |
|-----------|----------|
| Unauthenticated user accesses protected route | Redirect to `/login` with `?next=<intended-route>` |
| Authenticated user accesses `/login` or `/register` | Redirect to role-appropriate dashboard |
| Authenticated Player accesses `/owner/dashboard` | Redirect to `/dashboard` |
| Authenticated Owner accesses `/dashboard` | Redirect to `/owner/dashboard` |
| Authenticated non-admin accesses `/admin/dashboard` | Redirect to role-appropriate dashboard |
| Player accesses `/matches/create` without login | Redirect to `/login?next=/matches/create` |
| Successful login with `?next=` parameter | Redirect to `?next` destination if valid; else default dashboard |

### 3.6 Match Detail Tiered Access Flow

```
/matches/[matchId]
  │
  ├─ Unauthenticated → Tier 1 view (public info only)
  │    └─ "Log in to join" CTA → /login?next=/matches/[matchId]
  │
  ├─ Authenticated, NOT a confirmed participant
  │    └─ Tier 2 view (+ join/request action when status = Open)
  │
  └─ Confirmed participant OR authorized match organizer
       └─ Tier 3 view (+ exact venue, meeting instructions, participant management)
```

**Match status effects on navigation/display:**

| Match Status | `/matches` list | `/matches/[matchId]` | Indexing |
|---|---|---|---|
| `Open` | ✅ Shown | Full tiered access | Indexed |
| `Full` | ✅ Shown only if upcoming (no join action) | Full tiered access | Indexed while upcoming |
| `In Progress` | ❌ Excluded | Accessible via direct URL (full tiered access) | noindex |
| `Completed` | ❌ Excluded | Accessible via direct URL (Tier 3 for participants) | noindex |
| `Verified` | ❌ Excluded | Accessible via direct URL + review actions (Tier 3) | noindex |
| `Cancelled` | ❌ Excluded | Accessible via direct URL (read-only) | noindex |
| `Disputed` | ❌ Excluded | Accessible via direct URL (admin-visible dispute info) | noindex |

---

## 4. Responsive Navigation Structure

### 4.1 Breakpoint Behavior Summary

| Breakpoint | Top Bar | Sidebar/Drawer | Navigation Style |
|---|---|---|---|
| `base` (< 640px) | Compact — logo + hamburger only | Mobile drawer | Left slide-in drawer (80% width, max 320px) |
| `sm` (640px) | Logo + hamburger | Mobile drawer | Left slide-in drawer (80% width, max 320px) |
| `md` (768px) | Logo + hamburger | Mobile drawer | Left slide-in drawer (80% width, max 320px) |
| `lg` (1024px) | Full nav links visible | Persistent sidebar (dashboards) | Inline top nav + sidebar |
| `xl` (1280px) | Full nav links visible | Persistent expanded sidebar | Inline top nav + sidebar |
| `2xl` (1440px) | Full nav links visible | Persistent expanded sidebar | Inline top nav + sidebar |

### 4.2 Top Navigation Bar Responsive Behavior

- **`< lg`:** Show only brand logo and hamburger menu icon. All navigation links move into the mobile drawer.
- **`>= lg`:** Show brand logo + primary links (Discover, Players, Matches) inline. Show language switcher, notification bell (if authed), user avatar.
- **Active link indicator:** Bottom border highlight (`#174C3C`, 2px) on the active primary link.
- **Sticky:** Top navigation bar is `position: sticky; top: 0` with `z-index` above page content. Background: `#F7F8F5` (canvas) with light bottom border (`#DCE1DA`).

### 4.3 Dashboard Sidebar Responsive Behavior

- **`< lg`:** Sidebar collapses into a horizontal tab strip at the top of the content area. Tabs scroll horizontally if overflow.
- **`>= lg`:** Fixed-width left sidebar (`240px`) persistent alongside main content area.
- **`>= xl`:** Sidebar may show both icon and label text; at `lg` may show icon-only with tooltip.

### 4.4 Mobile Drawer Specifications

- **Width:** 80% of viewport width, max `320px`.
- **Animation:** Slide in from left (`translateX(-100%) → translateX(0)`), duration `200ms`, `ease-out`. Respects `prefers-reduced-motion`.
- **Overlay:** `rgba(32, 40, 36, 0.4)` dimming overlay covering the remaining viewport area behind the drawer.
- **Close triggers:** Overlay tap, swipe left, `Escape` key, navigation link activation.
- **z-index:** Above all page content and sticky top bar.

---

## 5. SEO & Metadata Architecture

### 5.1 Metadata Templates

> [!NOTE]
> `https://playfinder.app` is used below as a **provisional example domain** (the production domain will be formally configured in Phase 8 per `SYSTEM_ARCHITECTURE.md` §10).

| Route | `<title>` Template | `<meta name="description">` | Canonical |
|-------|--------------------|-----------------------------|-----------|
| `/` | `PlayFinder — Find Sports Facilities & Matches in Bangladesh` | `Discover sports facilities, book turf slots, and find matches in Bangladesh.` | `https://playfinder.app/` |
| `/discover` | `Discover Sports Facilities — PlayFinder` | `Browse and filter sports facilities near you in Bangladesh.` | `https://playfinder.app/discover` |
| `/discover/[div]/[dist]/[area]` | `Sports Facilities in [Area], [District] — PlayFinder` | `Find sports facilities in [Area], [District], [Division], Bangladesh.` | `https://playfinder.app/discover/[div]/[dist]/[area]` |
| `/facilities/[slug]` | `[Facility Name] — PlayFinder` | `[Facility Name]: [Sport categories], [Area], [District]. Book a slot today.` | `https://playfinder.app/facilities/[slug]` |
| `/players` | `Find Players — PlayFinder` | `Discover players to join your sports matches in Bangladesh.` | `https://playfinder.app/players` |
| `/players/[username]` | `[Display Name] (@[username]) — PlayFinder` | `View [Display Name]'s sports profile, match history, and ratings on PlayFinder.` | `https://playfinder.app/players/[username]` |
| `/matches` | `Open Matches — PlayFinder` | `Find open sports matches to join in Bangladesh.` | `https://playfinder.app/matches` |
| `/matches/[matchId]` (Open / upcoming Full) | `[Sport] Match on [Date] — PlayFinder` | `Join this [sport] match on [date] in [general area]. [N] spots remaining.` | `https://playfinder.app/matches/[matchId]` |
| `/matches/[matchId]` (In Progress / Completed / Cancelled / Verified / Disputed) | *(served but noindex)* | *(no public description needed)* | *(noindex, nofollow)* |
| `/login` | `Log In — PlayFinder` | — | *(noindex)* |
| `/register` | `Sign Up — PlayFinder` | — | *(noindex)* |
| `/matches/create` | `Create a Match — PlayFinder` | — | *(noindex)* |
| `/dashboard` | `My Dashboard — PlayFinder` | — | *(noindex)* |
| `/owner/dashboard` | `Owner Dashboard — PlayFinder` | — | *(noindex)* |
| `/admin/dashboard` | `Admin Dashboard — PlayFinder` | — | *(noindex)* |

**Bangla locale (`lang="bn"`):** All `<title>` and `<meta description>` values must have Bangla equivalents via the i18n system. See `I18N_STRUCTURE.md`.

### 5.2 Canonical URL Rules

- `/discover/[division]/[district]/[area]` pages must carry a canonical URL pointing to the canonical form (all lowercase, hyphenated slugs) to prevent duplicate indexing from URL variations.
- `/matches` only surfaces `Open` and upcoming `Full` matches — no duplicate filter-URL combinations are created.
- `/players` page must not expose paginated query parameters as separate canonical URLs in phase 1 (pagination canonicalization deferred to Phase 1.3/1.4).
- All public facility pages use `/facilities/[slug]` with the facility's unique slug as the canonical.

### 5.3 robots.txt Directives (Planned)

```
User-agent: *
Disallow: /dashboard
Disallow: /owner/dashboard
Disallow: /admin/dashboard
Disallow: /matches/create
Allow: /
```

### 5.4 Indexing Rules Summary

| Category | Indexable | robots.txt | `<meta robots>` |
|---|---|---|---|
| Public content pages | ✅ | Allow | `index, follow` |
| `Open` & upcoming `Full` matches | ✅ | Allow | `index, follow` |
| `In Progress`, `Completed`, `Cancelled`, `Verified`, `Disputed` matches (and non-upcoming `Full`) | ❌ | Allow (accessible via direct URL, but noindex) | `noindex, nofollow` |
| Auth pages (`/login`, `/register`) | ❌ | Allow | `noindex, nofollow` |
| Protected routes (dashboards, `/matches/create`) | ❌ | Disallow | `noindex, nofollow` |

### 5.5 Structured Data (JSON-LD) — Phase 1.4+

The following structured data types are planned but will be implemented in Phase 1.4 or later:
- **Facility pages:** `SportsActivityLocation` or `LocalBusiness`.
- **Player profiles:** `Person` (public fields only, no PII).
- **Match pages (Open/Full):** `SportsEvent` (general location only, no private venue details).

> [!NOTE]
> Private meeting instructions, exact venue coordinates, and booking references must NEVER appear in structured data, OpenGraph tags, or any public metadata — regardless of match status.

### 5.6 OpenGraph & Social Tags

For publicly indexed pages, include:
- `og:title` — matches `<title>`.
- `og:description` — matches `<meta description>`.
- `og:url` — canonical URL.
- `og:image` — facility image for facility pages; player avatar for profile pages (public only); generic PlayFinder brand image for discovery and match pages.
- `og:type` — `website` for discovery; `profile` for player profiles.

**Match pages:** `og:image` must NOT show private venue maps or any restricted participant information.

---

## 6. Navigation Design Specifications

### 6.1 Top Navigation Bar Visual Spec

| Property | Value |
|---|---|
| Height | `64px` desktop / `56px` mobile |
| Background | `#F7F8F5` (canvas) |
| Bottom border | `1px solid #DCE1DA` |
| Position | `sticky top-0`, `z-index: 50` |
| Logo font | `Manrope 700` (English) / `Noto Sans Bengali 700` (Bangla) |
| Primary nav link font | `Inter 500`, `15px`, `#202824` |
| Active link color | `#174C3C` with `2px #174C3C` bottom border |
| Hover link color | `#174C3C` |
| CTA buttons | Primary: `#174C3C` bg, `#FFFFFF` text; Secondary: outlined `#174C3C` |
| Focus ring | `2px solid #174C3C`, `outline-offset: 2px` |

### 6.2 Sidebar Visual Spec

| Property | Value |
|---|---|
| Width | `240px` (expanded) |
| Background | `#FFFFFF` (surface) |
| Right border | `1px solid #DCE1DA` |
| Item padding | `12px 16px` |
| Active item | `#EBF3F0` background, `#174C3C` text, `3px #174C3C` left border |
| Hover item | `#EFF2EC` background |
| Item font | `Inter 500`, `14px`, `#202824` |
| Icon size | `20x20px`, color matches text |

### 6.3 Language Switcher Behavior

- Displayed as a compact toggle/dropdown: **EN | বাং** in top navigation bar and mobile drawer.
- Switching locale reloads the current page with the new locale applied.
- Locale preference is persisted in a cookie / `localStorage` for subsequent visits.
- Selected locale is reflected in `<html lang="en">` or `<html lang="bn">` attribute.
- All navigation labels, breadcrumbs, and button text switch with the locale.
- Full i18n key structure is documented in `I18N_STRUCTURE.md`.
