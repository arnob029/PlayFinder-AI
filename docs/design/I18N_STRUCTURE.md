# PlayFinder AI — Internationalization (i18n) Structure

> **Phase:** 1.2 — Application Structure & Navigation
> **Status:** Complete (Phase 1.2 Deliverable — Architecture only; actual implementation in Phase 1.3)
> **Authority:** `UI_UX_DESIGN_GUIDELINES.md §10`, `DESIGN_SYSTEM.md §3`, `SYSTEM_ARCHITECTURE.md §2`
> **Depends on:** `PHASE_1_2_SCOPE_AND_PLAN.md`, `SITEMAP_AND_NAVIGATION.md`

---

## 1. Localization Overview

PlayFinder AI supports **two languages from Phase 1**:

| Locale Code | Language | Script | Direction |
|---|---|---|---|
| `en` | English | Latin | LTR |
| `bn` | Bangla (Bengali) | Bengali script | LTR |

> [!IMPORTANT]
> The i18n architecture defined here is a **documentation and structural specification**. Actual library setup (e.g., `next-intl`, `react-i18next`), file generation, and integration with Next.js are Phase 1.3 tasks. This document defines the namespace structure, key naming conventions, locale formatting rules, and behavioral requirements that Phase 1.3 must implement.

---

## 2. Technology Direction

### Recommended Library: `next-intl`

Compatible with Next.js App Router, supports server and client components, works with both SSR and SSG, and handles locale routing natively.

**Key capabilities required:**
- Per-route locale detection and switching.
- Server Component-safe translation loading.
- ICU message format support (plurals, gender, interpolation).
- Locale-aware number, date, and currency formatting.

> [!NOTE]
> Final library selection is confirmed during Phase 1.3 initialization. This document is library-agnostic where possible — the namespace and key structure below can be implemented with any standards-compliant i18n library for Next.js.

### Locale Routing Strategy

| Strategy | Description |
|---|---|
| **Path prefix** | Provisional examples: `playfinder.app/en/...` and `playfinder.app/bn/...` (`https://playfinder.app` is a provisional domain; production domain configured in Phase 8). |
| **Default locale** | `bn` (Bangla — primary market is Bangladesh) |
| **Default locale path** | **Pending final confirmation in Phase 1.3** (whether default locale `bn` omits the path prefix or uses `/bn/`). Do not assume unprefixed URLs represent Bangla or English until finalized. |
| **Locale detection** | Priority: (1) server-readable cookie (`playfinder_locale`), (2) browser `Accept-Language` header on first visit, (3) fallback to Bangla (`bn`). Optional `localStorage` convenience must not conflict with the cookie. |
| **Language switcher** | Explicit user toggle in top navigation bar and mobile drawer — switches locale and persists preference. |

---

## 3. Translation File Structure

Translation files are stored as JSON (or compatible format) organized by **namespace** per route/feature area.

### 3.1 Directory Layout

```
/messages/
  en/
    common.json          ← Shared UI elements (nav, footer, buttons, status labels)
    auth.json            ← /login, /register
    discover.json        ← /discover, /discover/[division]/[district]/[area]
    facility.json        ← /facilities/[slug]
    players.json         ← /players, /players/[username]
    matches.json         ← /matches, /matches/create, /matches/[matchId]
    dashboard.json       ← /dashboard (player)
    owner.json           ← /owner/dashboard
    admin.json           ← /admin/dashboard
    errors.json          ← 404, 500, general error messages
    seo.json             ← <title>, <meta description> templates
  bn/
    common.json
    auth.json
    discover.json
    facility.json
    players.json
    matches.json
    dashboard.json
    owner.json
    admin.json
    errors.json
    seo.json
```

### 3.2 Namespace Loading Rules

- Each route/page loads **only its required namespaces** — `common` (always) + the page-specific namespace.
- Do NOT load all namespaces on every page (performance).
- Server Components load translations server-side. Client Components receive translations as props or via context.

---

## 4. Key Naming Conventions

### 4.1 Key Format

- **Dot-notation hierarchy:** `section.subsection.element`
- **Lowercase snake_case** for key segments: `booking_status.pending`, not `bookingStatus.Pending`.
- **Avoid deeply nested keys** (max 3 levels).
- **Keep keys descriptive** — a future translator must understand context from the key name alone.

### 4.2 Convention Examples

```jsonc
// common.json
{
  "nav": {
    "discover": "Discover",
    "players": "Players",
    "matches": "Matches",
    "login": "Log In",
    "signup": "Sign Up",
    "logout": "Log Out",
    "dashboard": "My Dashboard",
    "language_switcher_label": "Language"
  },
  "button": {
    "view_details": "View Details",
    "book_now": "Book Now",
    "join_match": "Join Match",
    "create_match": "Create Match",
    "submit": "Submit",
    "cancel": "Cancel",
    "save": "Save",
    "back": "Back",
    "try_again": "Try Again",
    "load_more": "Load More"
  },
  "status": {
    "match_open": "Open",
    "match_full": "Full",
    "match_in_progress": "In Progress",
    "match_completed": "Completed",
    "match_verified": "Verified",
    "match_cancelled": "Cancelled",
    "match_disputed": "Disputed",
    "booking_pending": "Pending",
    "booking_confirmed": "Confirmed",
    "booking_rejected": "Rejected",
    "booking_cancelled": "Cancelled",
    "booking_expired": "Expired",
    "booking_completed": "Completed"
  },
  "aria": {
    "close_menu": "Close navigation menu",
    "open_menu": "Open navigation menu",
    "user_avatar_menu": "User account menu",
    "notification_bell": "Notifications",
    "language_switcher": "Switch language"
  },
  "loading": "Loading…",
  "error_generic": "Something went wrong. Please try again.",
  "empty_generic": "No results found."
}
```

```jsonc
// matches.json — examples
{
  "discovery": {
    "page_title": "Open Matches",
    "filter_sport": "Sport",
    "filter_skill": "Skill Level",
    "filter_location": "Location",
    "filter_date": "Date",
    "empty": "No open matches right now.",
    "empty_cta": "Create a match",
    "card_slots_remaining": "{count} spot remaining",
    "card_slots_remaining_plural": "{count} spots remaining"
  },
  "detail": {
    "organizer_label": "Organizer",
    "participants_label": "Participants",
    "venue_label": "Venue",
    "meeting_instructions_label": "Meeting Point",
    "join_cta": "Join this Match",
    "request_cta": "Request to Join",
    "login_to_join": "Log in to join this match",
    "match_full_message": "This match is full.",
    "match_in_progress_message": "This match is currently underway.",
    "match_completed_message": "This match has been played and is awaiting verification.",
    "match_verified_message": "This match has been verified.",
    "match_cancelled_message": "This match has been cancelled.",
    "match_disputed_message": "This match is currently under review.",
    "review_cta": "Write a Review",
    "tier3_private_notice": "Only confirmed participants can see venue details."
  },
  "create": {
    "page_title": "Create a Match",
    "field_sport": "Sport",
    "field_location": "Location",
    "field_date": "Date",
    "field_start_time": "Start Time",
    "field_end_time": "End Time",
    "field_players_required": "Players Needed",
    "field_skill_level": "Skill Level",
    "field_description": "Description (optional)",
    "field_meeting_instructions": "Meeting Instructions (optional, private)",
    "submit_button": "Create Match",
    "success_toast": "Match created successfully!"
  }
}
```

### 4.3 Pluralization

Use ICU MessageFormat for plural forms:

```jsonc
// en/matches.json
{
  "discovery": {
    "card_slots": "{count, plural, one {# spot remaining} other {# spots remaining}}"
  }
}
```

```jsonc
// bn/matches.json
{
  "discovery": {
    "card_slots": "{count, plural, one {# টি আসন বাকি} other {# টি আসন বাকি}}"
  }
}
```

### 4.4 Variable Interpolation

```jsonc
// en/seo.json
{
  "facility_title": "{facilityName} — PlayFinder",
  "player_title": "{displayName} (@{username}) — PlayFinder",
  "match_title": "{sport} Match on {date} — PlayFinder",
  "location_discovery_title": "Sports Facilities in {area}, {district} — PlayFinder"
}
```

```jsonc
// bn/seo.json
{
  "facility_title": "{facilityName} — PlayFinder",
  "player_title": "{displayName} (@{username}) — PlayFinder",
  "match_title": "{date} তারিখে {sport} ম্যাচ — PlayFinder",
  "location_discovery_title": "{area}, {district}-এ খেলার মাঠ — PlayFinder"
}
```

---

## 5. Locale-Aware Formatting

### 5.1 Date & Time

| Format Type | English (`en-BD`) | Bangla (`bn-BD`) | Notes |
|---|---|---|---|
| Short date | `27 Nov 2026` | `২৭ নভেম্বর ২০২৬` | Use Bangla numerals for `bn` locale |
| Long date | `Friday, 27 November 2026` | `শুক্রবার, ২৭ নভেম্বর ২০২৬` | — |
| Time (12h) | `2:30 PM` | `দুপুর ২:৩০` | Bangla uses period-of-day prefix; do not hardcode period-of-day assumptions in underlying storage |
| Datetime | `27 Nov 2026, 2:30 PM` | `২৭ নভেম্বর ২০২৬, দুপুর ২:৩০` | — |
| Relative time | `in 2 days` / `3 hours ago` | `২ দিন পরে` / `৩ ঘণ্টা আগে` | Use ICU relative format |

**Timezone & Storage Rules:**
- **Default timezone:** `Asia/Dhaka` for Bangladesh-based users and facilities.
- **Facility-specific times:** Facility operating hours and booking times must use the relevant facility's IANA timezone.
- **Storage:** Store all timestamps in UTC using PostgreSQL `timestamptz`.
- **Display conversion:** Convert stored UTC timestamps to the appropriate IANA timezone for display. **Never hardcode UTC offsets.**
- **Implementation note (Phase 1.3):** Use `Intl.DateTimeFormat` with the target IANA `timeZone` (defaulting to `'Asia/Dhaka'`) or the i18n library's built-in timezone-aware date formatting.

### 5.2 Currency & Numbers

| Format Type | English (`en-BD`) | Bangla (`bn-BD`) | Notes |
|---|---|---|---|
| Currency (illustrative) | `৳1,500` | `১,৫০০ ৳` | BDT symbol `৳` (U+09F3); validate exact `en-BD` / `bn-BD` output in Phase 1.3 |
| Large numbers | `12,500` | `১২,৫০০` | Use `Intl.NumberFormat` |
| Decimal | `4.5` | `৪.৫` | Decimal point: same in both |
| Percentage | `85%` | `৮৫%` | — |
| Slot duration | `60 min` | `৬০ মিনিট` | — |

**BDT display rules:**
- Format currency using locale-aware `Intl.NumberFormat` (e.g., `en-BD` / `bn-BD` with `style: 'currency'`, `currency: 'BDT'`) or an equivalent supported formatting mechanism. Do not assume manual `৳` string concatenation is equivalent to locale-aware currency formatting.
- Validate actual `en-BD` and `bn-BD` `Intl.NumberFormat` output in target runtimes during Phase 1.3 before finalizing the displayed `৳` symbol position and spacing.
- Preserve BDT and the currency symbol `৳` (U+09F3).
- Prices are stored in the smallest currency unit (paisa); divide by 100 before formatting (e.g., `150000` paisa → `1500` BDT).
- Use `tabular-nums` (`font-variant-numeric: tabular-nums`) for all price, stats, and countdown displays (defined in `DESIGN_SYSTEM.md §3.1`).

### 5.3 Bangla Numeral Rendering

Bangla digits (`০১২৩৪৫৬৭৮৯`) must be used in Bangla locale for:
- Dates and times.
- Prices and counts.
- Slot numbers, ratings, and statistics.
- Match participant counts.

**Implementation:** `Intl.NumberFormat('bn-BD').format(number)` produces Bangla-Eastern Arabic digits natively in modern browsers and Node.js.

### 5.4 Skill Level Labels

Skill levels must be translated (not left as English enum values):

| Value | English | Bangla |
|---|---|---|
| `beginner` | Beginner | শিক্ষানবিশ |
| `intermediate` | Intermediate | মধ্যবর্তী |
| `advanced` | Advanced | উন্নত |
| `professional` | Professional | পেশাদার |
| `any` | Any Skill Level | যেকোনো দক্ষতা |

---

## 6. Bangla Typography Compatibility

Defined fully in `DESIGN_SYSTEM.md §3.1`. Summary of requirements for i18n implementation:

| Rule | Requirement |
|---|---|
| **Font family** | `Noto Sans Bengali` (primary), fallbacks: `Hind Siliguri`, `Kalpurush`, `SolaimanLipi`, `Vrinda` |
| **Font weights loaded** | `400`, `500`, `600`, `700` with `font-display: swap` |
| **Letter spacing** | `letter-spacing: 0em` for all Bangla text (`lang="bn"`) — NEVER negative |
| **Line height** | `+0.15` over English values (body: `1.65`–`1.75`) to prevent vowel-sign clipping |
| **Font synthesis** | `font-synthesis: none` to prevent distorted faux-bold/italic Bengali glyphs |
| **Conjunct rendering** | `Noto Sans Bengali` handles যুক্তাক্ষর (conjuncts) and কার/ফলা (vowel signs) correctly |

**HTML lang attribute:** `<html lang="en">` for English, `<html lang="bn">` for Bangla. Must switch dynamically when user changes locale.

**Mixed-language content:** When a page contains both English and Bangla content (e.g., a facility name in English within a Bangla UI), wrap the English segment in `<span lang="en">` and the Bangla segment in `<span lang="bn">` where relevant for screen reader accuracy.

---

## 7. Language Switching Behavior

### 7.1 Switcher UI Specification

- **Location:** Top navigation bar (desktop) and mobile drawer.
- **Appearance:** Compact inline toggle — `EN | বাং` — or a minimal dropdown.
- **Active locale:** Visually highlighted (bold or underline, using `#174C3C` color and active indicator).
- **Accessibility:** Labeled with `aria-label="Switch language"` / `aria-label="ভাষা পরিবর্তন করুন"`. Keyboard navigable.

### 7.2 Switching Mechanics

1. User clicks language switcher.
2. Locale preference is saved to the primary server-readable cookie (`playfinder_locale`). Optional client-side `localStorage` may mirror this preference for convenience, but must not conflict with the server-readable cookie.
3. Page reloads (or navigates) to the same route under the new locale.
4. `<html lang>` attribute updates to `"en"` or `"bn"`.
5. All navigation labels, breadcrumbs, button text, status badges, form labels, and error messages render in the new locale.
6. Date, time, number, and currency formats switch to locale-appropriate formatting.

### 7.3 First-Visit Locale Detection

Priority order:
1. Persisted locale preference in the server-readable cookie (`playfinder_locale`) — primary source.
2. Browser `Accept-Language` header on first visit without a saved preference — if `bn` or `bn-BD` detected, select Bangla; if `en` detected, select English.
3. Fallback: Bangla (`bn`) — primary market.

> [!NOTE]
> `localStorage` may be used as an optional client-side convenience, but it must not conflict with `playfinder_locale` or introduce duplicate competing preference-management mechanisms.

### 7.4 SEO Locale Considerations

- **Provisional Domain:** `https://playfinder.app` is a provisional example domain (production domain to be configured in Phase 8 per `SYSTEM_ARCHITECTURE.md §10`).
- **Pending Locale Path-Prefix Decision:** The default locale path-prefix strategy (whether unprefixed URLs are used for `bn`, `en`, or neither) is pending final confirmation in Phase 1.3. **Do not assume that unprefixed URLs represent Bangla or English until that decision is finalized.**
- **Canonical & `hreflang` Generation:** Canonical URLs and `hreflang` alternate links (`en`, `bn`, and `x-default`) must be generated consistently according to the final approved locale-routing strategy in Phase 1.3, without altering ADR-016 or the 14 approved routes.

Illustrative `hreflang` structure for publicly indexed pages (using provisional domain and illustrative prefixing):

```html
<link rel="alternate" hreflang="en" href="https://playfinder.app/en/facilities/[slug]" />
<link rel="alternate" hreflang="bn" href="https://playfinder.app/bn/facilities/[slug]" />
<link rel="alternate" hreflang="x-default" href="https://playfinder.app/facilities/[slug]" />
```

This signals to search engines that alternate language versions exist and prevents duplicate content issues.

---

## 8. Translation Namespace Contents Reference

### 8.1 `common.json` — Shared across all pages

| Key Group | Contents |
|---|---|
| `nav.*` | All top navigation link labels, mobile drawer items |
| `button.*` | Reusable button labels (submit, cancel, save, back, try again, etc.) |
| `status.*` | Canonical shared match and booking status labels (single source of truth across pages; do not duplicate identically in feature namespaces) |
| `aria.*` | All ARIA labels for interactive UI elements |
| `breadcrumb.*` | Generic breadcrumb labels (Home) |
| `footer.*` | Footer links, copyright |
| `loading` | Generic loading text |
| `error_generic` | Generic error message |
| `empty_generic` | Generic empty state message |
| `language.*` | Language switcher labels |
| `skill_level.*` | Skill level enum translations |
| `sport.*` | Sport category name translations |

### 8.2 `auth.json`

| Key Group | Contents |
|---|---|
| `login.*` | Login page title, field labels, error messages, success redirect notice |
| `register.*` | Registration page title, role selector, field labels, validation errors |
| `password.*` | Forgot password, reset labels |

### 8.3 `discover.json`

| Key Group | Contents |
|---|---|
| `page_title` | "Discover" heading |
| `filter.*` | All filter labels (location, sport, type, price, distance) |
| `facility_card.*` | Card labels (rating, price from, view details) |
| `map.*` | Map view toggle, map attribution notice |
| `empty.*` | No-results message and CTA |
| `location_breadcrumb.*` | Division / District / Area labels |

### 8.4 `facility.json`

| Key Group | Contents |
|---|---|
| `tabs.*` | About, Amenities, Pricing, Hours, Contact tab labels |
| `booking.*` | Calendar labels, slot states (Available, Booked, Blocked), book CTA, login-to-book prompt, booking mode labels (Request / Instant) |
| `booking_status_context.*` (optional) | Contextual facility-booking phrasing only when wording genuinely differs from canonical `common.status.*` labels (avoid duplicating identical status translations) |
| `review.*` | Review section heading, aggregate label, no-reviews message |
| `save.*` | Save to favourites CTA, saved confirmation |
| `under_construction.*` | Construction status message, expected opening label |

### 8.5 `players.json`

| Key Group | Contents |
|---|---|
| `discovery.*` | Filter labels (sport, skill, position, location), card labels, empty state |
| `profile.*` | Profile header fields (sport, skill, position, area), stats labels (matches played, reviews), match history section heading |
| `review.*` | Review dimensions (Teamwork, Punctuality, Sportsmanship, Communication, Reliability), review form labels, no-reviews message |
| `privacy_notice` | "Public profile — no private information is displayed." |

### 8.6 `matches.json`

| Key Group | Contents |
|---|---|
| `discovery.*` | Filter labels, card labels (slots remaining, skill level), empty state, create match CTA |
| `detail.*` | All match detail labels — per tier (Tier 1 public, Tier 2 auth, Tier 3 participant), status messages, join CTAs, venue/meeting labels (Tier 3 only) |
| `create.*` | Form field labels, validation errors, success message |
| `participant_status.*` | English & Bangla translations for `Invited`, `Joined`, `Confirmed`, `Left`, `Removed` |
| `join_request_status.*` | English & Bangla translations for `Pending`, `Rejected`, `Cancelled` |

> [!NOTE]
> Translation coverage for participant and join-request statuses does not authorize changing database enums, workflows, or status transitions. Join-request states remain subject to their previously documented Phase 2/4 scope.

### 8.7 `dashboard.json` (Player)

| Key Group | Contents |
|---|---|
| `sidebar.*` | Sidebar navigation item labels |
| `overview.*` | Welcome message, quick-stats labels |
| `matches.*` | Upcoming/past match section labels, review CTA |
| `bookings.*` | Booking history table headers and status labels |
| `favourites.*` | Saved facilities section heading and empty state |
| `notifications.*` | Notification type labels, mark-read CTA |
| `settings.*` | Settings section labels |

### 8.8 `owner.json`

| Key Group | Contents |
|---|---|
| `sidebar.*` | Sidebar navigation item labels, facility switcher label |
| `overview.*` | Stat card labels |
| `bookings.*` | Table headers, action labels (Confirm, Reject, Cancel) |
| `availability.*` | Slot management labels, block/unblock CTAs |
| `promotions.*` | Promotion form labels, active/expired status |
| `analytics.*` | Chart titles and axis labels |
| `settings.*` | Facility settings form labels |

### 8.9 `admin.json`

| Key Group | Contents |
|---|---|
| `sidebar.*` | Sidebar navigation labels |
| `overview.*` | Stat card labels |
| `verification.*` | Queue table headers, Verify/Reject action labels |
| `reports.*` | Report table headers, review/resolve actions |
| `users.*` | User management table headers, suspend/unsuspend labels |
| `appeals.*` | Appeals table headers and action labels |
| `audit_log.*` | Moderation log column headers |
| `analytics.*` | Chart titles |

### 8.10 `errors.json`

| Key | Contents |
|---|---|
| `not_found_title` | "Page Not Found" |
| `not_found_message` | "The page you are looking for does not exist." |
| `not_found_cta` | "Go to Home" |
| `server_error_title` | "Something Went Wrong" |
| `server_error_message` | "An unexpected error occurred. Please try again." |
| `unauthorized_title` | "Access Denied" |
| `unauthorized_message` | "You do not have permission to view this page." |
| `facility_not_found` | "This facility could not be found." |
| `player_not_found` | "This player profile could not be found." |
| `match_not_found` | "This match could not be found." |

### 8.11 `seo.json`

| Key | English Value | Bangla Value |
|---|---|---|
| `home_title` | `PlayFinder — Find Sports Facilities & Matches in Bangladesh` | `PlayFinder — বাংলাদেশে খেলার মাঠ খুঁজুন ও ম্যাচ খেলুন` |
| `home_description` | `Discover sports facilities, book turf slots, and find players for matches in Bangladesh.` | `বাংলাদেশে খেলার মাঠ খুঁজুন, টার্ফ স্লট বুক করুন এবং ম্যাচের জন্য খেলোয়াড় খুঁজুন।` |
| `discover_title` | `Discover Sports Facilities — PlayFinder` | `খেলার মাঠ খুঁজুন — PlayFinder` |
| `discover_description` | `Browse and filter sports facilities near you in Bangladesh.` | `বাংলাদেশে আপনার কাছাকাছি খেলার মাঠ খুঁজুন ও ফিল্টার করুন।` |
| `location_discovery_title` | `Sports Facilities in {area}, {district} — PlayFinder` | `{area}, {district}-এ খেলার মাঠ — PlayFinder` |
| `location_discovery_description` | `Find sports facilities in {area}, {district}, {division}, Bangladesh.` | `{area}, {district}, {division}, বাংলাদেশে খেলার মাঠ খুঁজুন।` |
| `facility_title` | `{facilityName} — PlayFinder` | `{facilityName} — PlayFinder` |
| `facility_description` | `{facilityName}: {sports}, {area}, {district}. Book a slot today.` | `{facilityName}: {sports}, {area}, {district}। আজই স্লট বুক করুন।` |
| `players_title` | `Find Players — PlayFinder` | `খেলোয়াড় খুঁজুন — PlayFinder` |
| `players_description` | `Discover players to join your sports matches in Bangladesh.` | `বাংলাদেশে আপনার খেলার ম্যাচের জন্য খেলোয়াড় খুঁজুন।` |
| `player_profile_title` | `{displayName} (@{username}) — PlayFinder` | `{displayName} (@{username}) — PlayFinder` |
| `player_profile_description` | `View {displayName}'s sports profile, match history, and ratings on PlayFinder.` | `PlayFinder-এ {displayName}-এর ক্রীড়া প্রোফাইল, ম্যাচের ইতিহাস এবং রেটিং দেখুন।` |
| `matches_title` | `Open Matches — PlayFinder` | `উন্মুক্ত ম্যাচ — PlayFinder` |
| `matches_description` | `Find open sports matches to join in Bangladesh.` | `বাংলাদেশে যোগ দেওয়ার জন্য উন্মুক্ত খেলার ম্যাচ খুঁজুন।` |
| `match_detail_title` | `{sport} Match on {date} — PlayFinder` | `{date} তারিখে {sport} ম্যাচ — PlayFinder` |
| `match_detail_description` | `Join this {sport} match on {date} in {area}. {count} spots remaining.` | `{area}-এ {date} তারিখের এই {sport} ম্যাচে যোগ দিন। {count}টি আসন বাকি।` |
| `login_title` | `Log In — PlayFinder` | `লগ ইন — PlayFinder` |
| `register_title` | `Sign Up — PlayFinder` | `সাইন আপ — PlayFinder` |
| `create_match_title` | `Create a Match — PlayFinder` | `নতুন ম্যাচ তৈরি করুন — PlayFinder` |
| `dashboard_title` | `My Dashboard — PlayFinder` | `আমার ড্যাশবোর্ড — PlayFinder` |
| `owner_dashboard_title` | `Owner Dashboard — PlayFinder` | `মালিক ড্যাশবোর্ড — PlayFinder` |
| `admin_dashboard_title` | `Admin Dashboard — PlayFinder` | `অ্যাডমিন ড্যাশবোর্ড — PlayFinder` |

---

## 9. i18n Quality Rules

The following rules must be respected during Phase 1.3 implementation and all subsequent phases:

1. **Never hardcode user-facing strings** in component files. All visible text must reference a translation key.
2. **Never use string concatenation** to build translated phrases — always use interpolation with named variables: `t('matches.detail.slots_remaining', { count: 3 })`.
3. **Never assume text length** — Bangla text is frequently longer than English. All UI layouts must accommodate text expansion of up to 40% without breaking layout.
4. **Translate all ARIA labels** — accessibility labels (aria-label, title attributes) must be translated along with visible text.
5. **Translate all error messages** — form validation, toast notifications, and error banners must display in the active locale.
6. **Translate all SEO metadata** — `<title>`, `<meta description>`, and OpenGraph tags must be localized.
7. **Never expose untranslated keys** — if a key is missing in `bn`, fallback to `en` silently (not to the raw key string like `"matches.detail.join_cta"`).
8. **Document new keys** — any new user-facing string added in Phase 1.3+ must have entries in BOTH `en/` and `bn/` before the feature is considered complete.

---

## 10. Phase 1.3 Implementation Checklist

The following actions are required during Phase 1.3 (not Phase 1.2):

- [ ] Install and configure `next-intl` (or approved alternative) in the Next.js project.
- [ ] Configure locale routing (path prefix strategy, default locale).
- [ ] Create all translation JSON files per the namespace structure in §3.1.
- [ ] Populate all `en/` namespace files with English strings.
- [ ] Populate all `bn/` namespace files with Bangla equivalents.
- [ ] Configure `Intl.DateTimeFormat` with `timeZone: 'Asia/Dhaka'` for all date/time displays.
- [ ] Validate and configure `Intl.NumberFormat` (`en-BD` / `bn-BD`) for BDT currency formatting and Bangla numeral rendering.
- [ ] Load `Noto Sans Bengali` webfont with `font-display: swap` and Bengali fallback stack.
- [ ] Apply `letter-spacing: 0em` and `font-synthesis: none` globally for `lang="bn"`.
- [ ] Apply `line-height` adjustments for Bangla (`1.65`–`1.75` for body text).
- [ ] Implement language switcher UI in top navigation bar and mobile drawer.
- [ ] Persist locale preference in the primary server-readable cookie (`playfinder_locale`), with optional non-conflicting `localStorage` convenience.
- [ ] Implement `hreflang` alternate link tags on all public indexed pages.
- [ ] Switch `<html lang>` attribute dynamically on locale change.
- [ ] Verify all ARIA labels are localized.
- [ ] Verify all error messages are localized.
- [ ] Verify all SEO metadata (`<title>`, `<meta description>`) is localized.
