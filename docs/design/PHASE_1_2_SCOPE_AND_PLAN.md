# PlayFinder AI — Phase 1.2 Scope & Execution Plan (Final Architecture Refinement)

> **Status:** Architecture Refined — **ADR-016 Amendment Formally Approved by Project Owner (2026-11-27).** Awaiting explicit project-owner authorization to begin Phase 1.2 implementation.
> **Provenance:** Clearly distinguishes **Previously Approved Decisions**, **Owner-Approved Refinements**, and **Confirmed ADR-016 Amendment (Formally Approved 2026-11-27)**.

---

## 1. Preserved Phase 1 Sub-Phase Sequence

| Sub-Phase | Name | Scope Boundary | Status |
|---|---|---|---|
| **Phase 1.1** | Design System & Visual Direction | Color tokens, WCAG 2.2 AA contrast, Bangla/English typography, spacing, breakpoints, foundational component specs | **COMPLETED** |
| **Phase 1.2** | **Application Structure & Navigation** | Sitemap, route hierarchy, navigation architecture, role-based flows, page specifications, responsive layout specs, loading/empty/error states, SEO/indexing rules, Bangla/English i18n structure, locale formatting, mock-data interface contracts | **Next (Pending Authorization)** |
| **Phase 1.3** | **Core UI Development** | Next.js/TypeScript/Tailwind initialization, reusable component library implementation, actual i18n setup | Planned |
| **Phase 1.4** | **Responsive Design & UI Verification** | Complete interactive mock-data prototype and responsive/accessibility UI verification | Planned |

---

## 2. Final Revised Route Table

`/players`, `/matches`, and `/matches/create` are **Confirmed (ADR-016 Amendment — Formally Approved by Project Owner 2026-11-27)**, including all associated match privacy, access-control, and SEO indexing policies.

| Route | Purpose | Access / Auth Requirement | Status |
|---|---|---|---|
| `/` | Homepage | Public | Confirmed (ADR-016) |
| `/discover` | Facility discovery | Public | Confirmed (ADR-016) |
| `/discover/[division]/[district]/[area]` | Location-scoped discovery | Public | Confirmed (ADR-016) |
| `/facilities/[slug]` | Facility details (unique slug) | Public | Confirmed (ADR-016) |
| `/players` | Player Discovery (Module E) | **Public** (zero private PII exposure) | **Confirmed (ADR-016 Amendment — Approved 2026-11-27)** |
| `/players/[username]` | Public player profile | Public (zero private PII exposure) | Confirmed (ADR-016) |
| `/matches` | Match Discovery (Module F) | **Public** discovery (open & upcoming matches only) | **Confirmed (ADR-016 Amendment — Approved 2026-11-27)** |
| `/matches/create` | Match Creation (Module F) | **Protected** (authenticated players only) | **Confirmed (ADR-016 Amendment — Approved 2026-11-27)** |
| `/matches/[matchId]` | Match details | **Tiered access** based on authentication & participation status | Confirmed (ADR-016) |
| `/login` | Login | Public (redirects if authenticated) | Confirmed (ADR-016) |
| `/register` | Registration (Player / Turf Owner) | Public (redirects if authenticated) | Confirmed (ADR-016) |
| `/dashboard` | Player dashboard | Protected (Player) | Confirmed (ADR-016) |
| `/owner/dashboard` | Owner dashboard | Protected (Turf Owner) | Confirmed (ADR-016) |
| `/admin/dashboard` | Admin dashboard | Protected (Super Admin / Moderator) | Confirmed (ADR-016) |

---

## 3. Match Access & Exact Venue Privacy Policy (`/matches/[matchId]`)

Access is governed by **authentication**, **participation status**, and **match status**:

| Tier | Viewer | Visible Information |
|---|---|---|
| **Tier 1: Public** | Unauthenticated visitors & non-participating users | Sport & match type, date & time, general location (area/district or publicly known facility name), preferred skill level, available/required player slots, match lifecycle status, organizer's public profile summary (`name`, `@username`, public reputation) |
| **Tier 2: Authenticated Non-Participant** | Logged-in Player (not confirmed) | Tier 1 + eligibility/action to request or join when match status is `Open` |
| **Tier 3: Confirmed Participant OR Authorized Organizer** | Confirmed participants **OR** the authorized match organizer (organizer does not need to be a playing participant) | Tier 2 + full participant list (public profile links), team assignments, **exact venue details, meeting-point instructions, and private booking references**, plus organizer/participant management and post-match verification/review actions |
| **Never Exposed** | All public/non-authorized views & SEO metadata | Private participant contact details (email, phone), exact home addresses, private meeting-point instructions, private booking references, private misconduct reports, unverified allegations |

- **Public Facility Profiles:** Publicly known commercial/public facility information remains accessible via `/facilities/[slug]`.
- **Metadata Protection:** Private meeting instructions and booking references must **never** appear in `<meta>` tags, OpenGraph tags, structured data, or public match pages.

---

## 4. Match Lifecycle Status vs. Participant Status

To prevent ambiguity between match-level state and player-level participation state:

### 4.1 Match Lifecycle Status (`Matches` — `DATABASE_PLANNING.md` Sec. 1.7)
- **`Open`** — Accepting players.
- **`Full`** — Required player count reached.
- **`In Progress`** — Match currently underway.
- **`Completed`** — Match has been played and is awaiting verification.
- **`Verified`** — Match completion has been explicitly verified (per ADR-007); unlocks peer reviews. **`Verified` is strictly a match-level verification state and does NOT mean a participant has been confirmed.**
- **`Cancelled`** — Match cancelled.
- **`Disputed`** — Match completion under administrative dispute review.

### 4.2 Participant Status (`Match Participants` — `DATABASE_PLANNING.md` Sec. 1.8)
- Documented participant states: `Invited`, `Joined`, `Confirmed`, `Left`, `Removed` (alongside join-request states `Pending`, `Rejected`, `Cancelled` where approval-based joining applies; exact state transitions to be finalized in Phase 2/4 without unapproved assumptions).

---

## 5. SEO & Indexing Policy

- **Indexable Public Pages:** `/`, `/discover`, `/discover/[division]/[district]/[area]` (canonicalized to avoid duplicate indexable filter combinations), `/facilities/[slug]`, `/players`, `/players/[username]`, `/matches`, and **`Open` / upcoming** `/matches/[matchId]` pages.
- **Excluded from Discovery & `noindex`:**
  - **`Completed` and `Cancelled` matches** must be excluded from `/matches` public discovery and serve `noindex` on `/matches/[matchId]`.
  - **Authenticated-only pages & private dashboards** (`/matches/create`, `/dashboard`, `/owner/dashboard`, `/admin/dashboard`) must use `noindex` and server-side authorization.
- **Canonical URLs:** Preserve canonical URL rules across all public routes.

---

## 6. Phase 1.2 Detailed Tasks & Deliverables

### Tasks
1. **Sitemap & Route Hierarchy** (`SITEMAP_AND_NAVIGATION.md`) — 14 routes, parent/child hierarchy, module-to-route mapping for all 13 modules.
2. **Navigation Architecture & Role Flows** (`SITEMAP_AND_NAVIGATION.md`) — Top bar, mobile drawer, Owner sidebar + multi-facility switcher, Admin sidebar, breadcrumbs, redirect flows.
3. **SEO & Indexing Rules** (`SITEMAP_AND_NAVIGATION.md`) — Metadata templates, canonical rules, `noindex` rules for completed/cancelled matches and protected routes.
4. **Route-by-Route Page & State Specifications** (`PAGE_SPECIFICATIONS.md`) — Layout zones, responsive behaviour (`base` → `2xl`), loading/empty/error states, tiered match privacy, match vs. participant status UI, and mock-data interface contracts.
5. **Bangla/English i18n Structure & Locale Formatting** (`I18N_STRUCTURE.md`) — Translation namespaces, key conventions, `Asia/Dhaka` & `BDT (৳)` formatting (actual i18n setup in Phase 1.3).

### Deliverables
- `docs/design/SITEMAP_AND_NAVIGATION.md`
- `docs/design/PAGE_SPECIFICATIONS.md`
- `docs/design/I18N_STRUCTURE.md`
- Updated `docs/CURRENT_PROJECT_STATUS.md` and `docs/CHANGELOG.md`.

### Unresolved Decisions Remaining
- **Match Join/Participant Status Transitions:** Exact join-request flow (`Pending` / `Confirmed` / `Rejected` / `Cancelled` vs. direct `Joined` / `Confirmed`) to be finalized in Phase 2/4.

> [!NOTE]
> The ADR-016 Amendment (3 new routes + match privacy, access-control, and SEO indexing policies) was **formally approved by the project owner on 2026-11-27** and is now Confirmed.
