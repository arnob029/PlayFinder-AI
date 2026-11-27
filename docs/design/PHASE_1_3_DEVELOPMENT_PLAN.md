# PlayFinder AI — Phase 1.3 Development Plan (Core UI Development)

> **Phase:** 1.3 — Core UI Development  
> **Status:** Planning Only — **Awaiting Explicit Project-Owner Approval & Authorization**  
> **Date:** 2026-11-27  
> **Prerequisites (Completed & Approved):** Phase 1.1 (Design System & Visual Direction), Phase 1.2 (Application Structure & Navigation)  
> **Authority:** `DESIGN_SYSTEM.md`, `COMPONENT_SPECS.md`, `SITEMAP_AND_NAVIGATION.md`, `PAGE_SPECIFICATIONS.md`, `I18N_STRUCTURE.md`, `ARCHITECTURE_DECISIONS.md`

---

## 1. Phase Objectives

Phase 1.3 translates the approved Phase 1.1 design system and Phase 1.2 application/navigation/i18n specifications into a modular, accessible, bilingual Next.js UI codebase powered by clearly labeled mock-data interfaces.

Specifically, Phase 1.3 will:
1. Initialize the Next.js App Router + TypeScript + Tailwind CSS project with confirmed tooling.
2. Implement the Phase 1.1 design tokens, semantic status colors, and Bangla/English typography system (`Manrope`, `Inter`, `Noto Sans Bengali`).
3. Implement the Phase 1.2 i18n architecture (`en` and `bn` namespaces, `playfinder_locale` cookie priority, `Asia/Dhaka` / IANA timezone formatting, `Intl.NumberFormat` BDT currency formatting).
4. Build the reusable component library (`COMPONENT_SPECS.md`) and modular map abstraction (`ADR-005`).
5. Implement global navigation, role-based dashboard shells, and all 14 approved routes (`ADR-016`) with tiered match privacy, SEO metadata/`noindex` rules, and loading/empty/error/success states.
6. Establish typed mock-data service boundaries so Phase 2/4 backend APIs can replace mock adapters without refactoring UI components.

---

## 2. Scope & Exclusions

### In Scope (Phase 1.3)
- Project initialization, configuration, linting, and component/unit test setup.
- Global CSS tokens, Tailwind theme mapping, and font loading (`Manrope`, `Inter`, `Noto Sans Bengali`).
- Explicit locale-prefixed i18n routing (`/bn/...` and `/en/...`, with `/` locale-detection redirect), locale switcher (`EN | বাং`), `playfinder_locale` cookie priority, and `messages/en/*.json` + `messages/bn/*.json` namespaces.
- Reusable UI components, global error boundary, mock-only Booking Calendar & Image Upload UIs, and a modular map wrapper abstraction (Leaflet recommended, subject to validation/approval).
- All 14 approved logical routes with mock-data adapters, role-based layout shells, and Phase 1.3 static, unit/component, and basic accessibility/privacy/i18n/SEO verification.

### Explicitly Excluded (Deferred to Phase 1.4 or Later)
- **Phase 1.4:** Comprehensive Playwright end-to-end testing, cross-breakpoint responsive verification, browser-based interaction walkthroughs, and comprehensive accessibility verification (including automated `axe` checks where appropriate).
- **Phase 2:** PostgreSQL + PostGIS schema, Supabase Auth, database-level Row Level Security (RLS), real backend authorization, actual file upload/Supabase Storage limits, and real booking creation/concurrency control.
- **Phase 3:** Real-world facility/geographic dataset collection.
- **Phase 4:** Live booking, match verification (`ADR-007`), and moderation workflows.
- **Phase 5/6:** ML models and FastAPI inference services.
- **Phase 8:** Production domain configuration (`https://playfinder.app` remains provisional) and production map tile provider selection (`ADR-005`).

---

## 3. Technology Decisions & Pending Owner Approvals

### 3.1 Existing Approved / Directional Stack (`SYSTEM_ARCHITECTURE.md`, `ARCHITECTURE_DECISIONS.md`)

| Technology | Current Status | Notes |
|---|---|---|
| **Next.js (App Router)** | Directional preference (`SYSTEM_ARCHITECTURE.md §2`) | Requires formal confirmation for Phase 1.3 initialization |
| **React** | Directional preference (`SYSTEM_ARCHITECTURE.md §2`) | Paired with Next.js |
| **TypeScript** | Directional preference (`SYSTEM_ARCHITECTURE.md §2`) | Strict mode recommended for mock-data & API contract safety |
| **Tailwind CSS** | Directional preference (`SYSTEM_ARCHITECTURE.md §2`) | Mapped directly to `DESIGN_SYSTEM.md` tokens; version & config format validated for Next.js compatibility in M1 |
| **OSM Attribution, Tile Policy & Modular Map Abstraction** | **Confirmed (`ADR-005`)** | Requires modular map abstraction and `© OpenStreetMap contributors` attribution; production tile provider deferred to Phase 8. *Note: `ADR-005` does not formally approve Leaflet as the map library.* |

### 3.2 Unresolved Choices Requiring Owner Confirmation Before Phase 1.3 Start

| Decision Item | Recommendation | Technical Justification | Status |
|---|---|---|---|
| **Core Frontend Stack Confirmation** | Confirm **Next.js (App Router) + React + TypeScript + Tailwind CSS** | Matches `SYSTEM_ARCHITECTURE.md §2`, supports SSR/SSG for SEO routes, and isolates server/client boundaries. Tailwind version (v3 vs. v4 config structure) to be verified for Next.js compatibility during M1 | **Pending Owner Confirmation** |
| **Component Primitives (`shadcn/ui`)** | Use **`shadcn/ui` selectively** for accessible primitives (Dialog, Drawer, Dropdown, Select, Tabs, Toast) styled with `DESIGN_SYSTEM.md` tokens | Avoids reinventing complex ARIA/keyboard primitives while preventing generic template look (`UI_UX_DESIGN_GUIDELINES.md §3`) | **Pending Owner Confirmation** |
| **Map Library** | **Leaflet** (recommended implementation option behind modular `MapProvider` abstraction) | Fits `ADR-005` OSM ecosystem; subject to technical validation and owner confirmation (not yet formally approved by `ADR-005`) | **Pending Owner Confirmation** |
| **i18n Library** | **`next-intl`** | Recommended in `I18N_STRUCTURE.md §2`; native App Router Server/Client Component support, ICU pluralization, and `Intl` date/number/currency formatting | **Pending Owner Confirmation** |
| **Locale Path-Prefix Strategy** | **Recommended / Final Proposed Choice:** Explicit locale prefixes for both languages (**`/bn/...`** and **`/en/...`**, e.g., `/bn`, `/bn/discover`, `/en`, `/en/discover`), with `/` redirecting to the detected locale | Eliminates unprefixed ambiguity; preserves `playfinder_locale` cookie → first-visit `Accept-Language` → `bn` fallback, canonical/`hreflang` clarity, and all 14 logical `ADR-016` routes (locale prefixes are routing prefixes, not new routes) | **Pending Owner Confirmation** |
| **Package Manager** | **`pnpm`** (over `npm`) | Faster installs, strict dependency isolation, and lower disk overhead on Windows; `npm` is a viable fallback if preferred | **Pending Owner Confirmation** |
| **Frontend Testing & Quality Tools** | **`ESLint` + `tsc --noEmit` + `Vitest` + `React Testing Library`** | Covers Phase 1.3 static checks, component/unit tests, and basic accessibility/privacy/i18n/SEO assertions; comprehensive `Playwright` E2E, responsive, and `axe` verification belong to Phase 1.4 | **Pending Owner Confirmation** |

> [!IMPORTANT]
> **Runtime Validation Task (Phase 1.3):** Validate actual `Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT' })` and `Intl.NumberFormat('bn-BD', ...)` output in Node.js and target browsers during Milestone 3 before finalizing `৳` symbol placement and spacing (`I18N_STRUCTURE.md §5.2`).

---

## 4. Proposed Project Folder Structure (Next.js App Router)

```text
playfinder-ai/
├── public/
│   ├── images/                     # Brand assets & clearly labeled mock placeholders
│   └── robots.txt                  # Allow crawling so crawlers can read `noindex, nofollow` directives (do NOT Disallow `noindex` routes)
├── messages/
│   ├── en/                         # 11 namespaces per I18N_STRUCTURE.md §3.1
│   │   ├── common.json
│   │   ├── auth.json
│   │   ├── discover.json
│   │   ├── facility.json
│   │   ├── players.json
│   │   ├── matches.json
│   │   ├── dashboard.json
│   │   ├── owner.json
│   │   ├── admin.json
│   │   ├── errors.json
│   │   └── seo.json
│   └── bn/                         # Exact key-parity Bangla translations
│       └── ... (same 11 namespaces)
├── src/
│   ├── app/
│   │   ├── page.tsx                # Root `/` locale-detection entry point → redirects to `/bn` or `/en`
│   │   └── [locale]/               # Explicit `/bn/...` and `/en/...` routing prefixes for the 14 logical ADR-016 routes
│   │   │   ├── layout.tsx          # Dynamic <html lang>, fonts, GlobalErrorBoundary, TopNav, Footer
│   │   │   ├── error.tsx           # Global error boundary fallback
│   │   │   ├── not-found.tsx       # Localized 404 page
│   │   │   ├── page.tsx            # Route 1: /
│   │   │   ├── discover/
│   │   │   │   ├── page.tsx        # Route 2: /discover
│   │   │   │   └── [division]/[district]/[area]/page.tsx  # Route 3
│   │   │   ├── facilities/[slug]/page.tsx                 # Route 4
│   │   │   ├── players/
│   │   │   │   ├── page.tsx        # Route 5: /players
│   │   │   │   └── [username]/page.tsx                    # Route 6
│   │   │   ├── matches/
│   │   │   │   ├── page.tsx        # Route 7: /matches (Open & upcoming Full only)
│   │   │   │   ├── create/page.tsx # Route 8: /matches/create (Protected, noindex)
│   │   │   │   └── [matchId]/page.tsx                     # Route 9 (Tiered access)
│   │   │   ├── (auth)/
│   │   │   │   ├── login/page.tsx  # Route 10 (noindex)
│   │   │   │   └── register/page.tsx                      # Route 11 (noindex)
│   │   │   ├── dashboard/page.tsx          # Route 12: Player dashboard (noindex)
│   │   │   ├── owner/dashboard/page.tsx    # Route 13: Owner dashboard (noindex)
│   │   │   └── admin/dashboard/page.tsx    # Route 14: Admin dashboard (noindex)
│   ├── components/
│   │   ├── ui/                     # Foundational primitives (Button, Input, Badge, Table, Skeleton, Toast, Modal, Drawer)
│   │   ├── layout/                 # TopNav, MobileDrawer, Breadcrumbs, Footer, PlayerSidebar, OwnerSidebar, AdminSidebar
│   │   ├── map/                    # MapProvider interface + recommended LeafletMap adapter (subject to validation/approval; OSM attribution per ADR-005)
│   │   ├── discovery/              # FilterBar, FacilityCard, SplitMapList
│   │   ├── facility/               # ImageGallery, BookingCalendar (mock UI only), SlotChip, PromotionStrip
│   │   ├── players/                # PlayerCard, ProfileHeader, ReviewList, RatingBreakdown
│   │   └── matches/                # MatchCard, MatchStatusBadge, TieredMatchView, ParticipantList, OrganizerPanel
│   ├── lib/
│   │   ├── i18n/                   # Locale config (`/bn`, `/en`), playfinder_locale cookie helper, date/currency formatters
│   │   ├── seo/                    # Metadata builders, canonical & hreflang helpers, noindex rules (provisional domain `https://playfinder.app`)
│   │   ├── auth/                   # UI-only mock session/role context (zero real security; replaced by Supabase Auth + RLS in Phase 2)
│   │   └── data/
│   │       ├── contracts/          # TypeScript interfaces from PAGE_SPECIFICATIONS.md
│   │       ├── mocks/              # Clearly labeled MOCK_DATA_* fixtures (zero real PII)
│   │       └── services/           # Data-fetching service interfaces (mock-backed in Phase 1.3, API-backed in Phase 2/4)
│   └── styles/
│       └── globals.css             # CSS custom properties from DESIGN_SYSTEM.md + Bangla typography rules
├── next.config.ts
├── tailwind.config.ts
├── tsconfig.json
└── vitest.config.ts
```

---

## 5. Dependency-Aware Development Sequence & Milestones

The sequence strictly follows: **Foundation → i18n & Data Contracts → Reusable Components → Shared Layouts → Public Pages → Auth & Protected Dashboards → Verification.**

| Milestone | Scope | Key Dependencies | Deliverable / Exit Check |
|---|---|---|---|
| **M1. Stack Confirmation & Initialization** | Confirm stack/package manager/testing tools; validate Tailwind CSS version & config structure (do not assume v3/v4 identical configs) for Next.js compatibility; initialize Next.js + TS + Tailwind + ESLint + Vitest | Owner approval of §3.2 choices | Clean `tsc --noEmit`, `lint`, and empty test runner pass |
| **M2. Design Tokens & Typography** | Implement `DESIGN_SYSTEM.md` CSS variables, semantic colors, spacing/radii/shadows, `Manrope`/`Inter`/`Noto Sans Bengali` fonts, `lang="bn"` `letter-spacing: 0em` & `font-synthesis: none` | M1 | Token & font verification on test harness; WCAG contrast check on paired tokens |
| **M3. i18n Infrastructure** | Configure `next-intl` with explicit `/bn/...` and `/en/...` prefixes, `/` locale-detection redirect (`playfinder_locale` cookie → `Accept-Language` → `bn` fallback), `Asia/Dhaka` / IANA `Intl.DateTimeFormat`, validated `Intl.NumberFormat` BDT currency, canonical/`hreflang` notes (`https://playfinder.app` provisional), and all 11 `en` & `bn` JSON namespaces | M1, M2 | Key-parity script passes (`en` keys === `bn` keys); formatter & `/` redirect unit tests pass |
| **M4. Data Contracts & Mock Services** | Define TypeScript contracts (`PAGE_SPECIFICATIONS.md`), clearly labeled synthetic/mock fixtures (`MOCK_` prefixed, zero real PII), UI-only mock session/role switcher (Guest / Player / Owner / Admin — strictly for dev/demo, never real security), and replaceable service/context boundaries for Phase 2 Supabase Auth + RLS | M1 | Type-check passes; privacy tests confirm no PII fields in public DTOs |
| **M5. Reusable UI Components & Map Abstraction** | Build `COMPONENT_SPECS.md` primitives (Buttons, Inputs, Status Badges, Tables, Cards, Skeletons, Toast, Modal, mock-only Image Upload UI with no real upload/storage, mock-only Booking Slot states) + modular `MapProvider` wrapper (Leaflet recommended, subject to validation/approval; `© OpenStreetMap contributors` per `ADR-005`) | M2, M3 | Component unit tests pass (accessibility roles, keyboard nav, Bangla expansion) |
| **M6. Global Navigation & Role Layouts** | Build `TopNav`, `MobileDrawer` (left slide-in, `80%` width, max `320px`, dimming overlay), `LanguageSwitcher`, `Breadcrumbs`, `Footer`, `GlobalErrorBoundary`, and Player/Owner (with multi-facility switcher)/Admin sidebars | M3, M5 | Navigation & responsive drawer tests pass (`base` → `2xl`) |
| **M7. Public Discovery & Facility Routes** | Implement Routes 1–4 (`/`, `/discover`, `/discover/[division]/[district]/[area]`, `/facilities/[slug]`) with canonical/`hreflang` helpers and mock-only Booking Calendar UI (no real booking, reservation, concurrency, or payment) | M4, M5, M6 | Route render, SEO metadata, and mock slot selection tests pass |
| **M8. Player & Match Routes** | Implement Routes 5–9 (`/players`, `/players/[username]`, `/matches`, `/matches/create`, `/matches/[matchId]`) with strict Tier 1/2/3 privacy, `Confirmed`-only participant list, organizer-only management, `Verified`-only reviews, and `Open`/upcoming `Full` discovery + `noindex` rules | M4, M5, M6 | Privacy/tier-isolation & SEO indexing unit tests pass |
| **M9. Auth & Role Dashboards** | Implement Routes 10–14 (`/login`, `/register`, `/dashboard`, `/owner/dashboard`, `/admin/dashboard`) with `noindex`, role redirect rules, and all loading/empty/error/success states | M4, M5, M6 | Role-redirect, form validation, and dashboard state tests pass |
| **M10. Phase 1.3 Verification & Handoff** | Run full `tsc`, `lint`, component/page test suite, i18n key parity, and SEO/privacy assertions; document handoff for Phase 1.4 | M7, M8, M9 | All checks green; Phase 1.3 completion report ready for owner review |

---

## 6. Testing & Verification Criteria (Phase 1.3 vs. Phase 1.4)

### Phase 1.3 Verification Scope
| Category | Verification Check | Target |
|---|---|---|
| **Static Analysis** | `tsc --noEmit` (TypeScript strict) and `ESLint` with zero errors | All `src/` files |
| **Component & Unit Tests** | `Vitest` + `React Testing Library` component/unit tests for UI primitives, forms, mock booking/upload UIs, and route rendering | M3–M9 |
| **Basic Accessibility Checks** | WCAG 2.2 AA contrast (`#56605B` for secondary text, `#747D78` restricted to large text/icons); `44x44px` mobile touch targets; `:focus-visible` ring; semantic HTML & ARIA labels | M2, M5, M6 |
| **i18n & Typography** | 100% key parity between `messages/en/*.json` and `messages/bn/*.json`; zero hardcoded UI strings; `<html lang>` switching; `lang="bn"` `letter-spacing: 0em`; `Intl.NumberFormat` BDT validation; `/` → `/bn` or `/en` redirect | M3, M10 |
| **Privacy & Auth Boundaries** | `/players` and `/players/[username]` DTOs/UI never render email/phone/address; `/matches/[matchId]` Tier 1/2 never receives or renders Tier 3 venue/meeting/booking data or unconfirmed participants; mock role checks are explicitly UI-only and never treated as real security (Phase 2 Supabase Auth + RLS enforces real authorization) | M4, M8, M10 |
| **SEO & Indexing** | `noindex, nofollow` on `/matches/create`, `/login`, `/register`, `/dashboard`, `/owner/dashboard`, `/admin/dashboard`, and non-indexable match states (`In Progress`, `Completed`, `Verified`, `Cancelled`, `Disputed`, non-upcoming `Full`); `robots.txt` does not block crawlers from reading `noindex`; canonical & `hreflang` (`/bn/...`, `/en/...`) tags present on public pages. *Note: `noindex` is an SEO directive, not an authentication or security control.* | M7, M8, M9 |
| **Mock Data Separation** | All mock fixtures clearly labeled and isolated in `src/lib/data/mocks/`; zero fabricated real-world claims | M4, M10 |

### Phase 1.4 Verification Scope (Deferred)
- Comprehensive `Playwright` end-to-end testing.
- Cross-breakpoint responsive verification (`base` → `2xl`).
- Browser-based interaction walkthroughs.
- Comprehensive accessibility verification (including automated `axe` checks where appropriate).

---

## 7. Completion Criteria

Phase 1.3 is complete only when:
1. All 14 approved routes are implemented in Next.js App Router with their specified layouts, states, and mock-data contracts.
2. All `COMPONENT_SPECS.md` components and `SITEMAP_AND_NAVIGATION.md` navigation shells are built and reusable.
3. Full English and Bangla i18n infrastructure is operational with verified key parity and locale formatting.
4. All Phase 1.3 static, unit/component, privacy, i18n, and SEO checks pass.
5. `CURRENT_PROJECT_STATUS.md` and `CHANGELOG.md` are updated and the owner approves Phase 1.3 completion before Phase 1.4 begins.

---

## 8. Risks, Dependencies & Mitigations

| Risk / Dependency | Impact | Mitigation |
|---|---|---|
| **Bangla text expansion (up to 40%)** | Button/tab/table label clipping or wrapping | Test all components with Bangla strings from M3 onward; avoid fixed-width text containers |
| **Client map library (Leaflet) SSR incompatibility** | `window is not defined` during Next.js SSR | Dynamically import client map adapter (`ssr: false`) inside `components/map/` |
| **Tier 3 privacy leakage in SSR payloads** | Sensitive venue/participant data serialized in Next.js RSC props for Tier 1/2 viewers | Enforce tier filtering inside `src/lib/data/services/` *before* passing props to page components (and enforce real RLS in Phase 2) |
| **Deferred Phase 2/4 join-request rules** | Ambiguity in match join-request transitions | Keep join CTA and status labels UI-ready without hardcoding unapproved Phase 2/4 backend state machines |
| **OSM public tile rate limits (`ADR-005`)** | Tile throttling during development | Abstract tile URL via environment config; include `© OpenStreetMap contributors` attribution from day one; defer production tile provider selection to Phase 8 |

---

## 9. Required Owner Approvals to Begin Phase 1.3

Before Phase 1.3 implementation is authorized, explicit project-owner confirmation is requested for:
1. **Stack confirmation:** Next.js (App Router) + React + TypeScript + Tailwind CSS (version/config validated in M1) + selective `shadcn/ui`.
2. **Map library:** Leaflet as the recommended client map library behind the `ADR-005` modular map abstraction.
3. **i18n library:** `next-intl`.
4. **Locale path-prefix strategy:** Confirm the recommended explicit prefixing for both languages (**`/bn/...`** and **`/en/...`**) with `/` redirecting via `playfinder_locale` cookie → `Accept-Language` → `bn` fallback.
5. **Package manager:** `pnpm` (or `npm`).
6. **Testing tools:** `ESLint` + `tsc --noEmit` + `Vitest` + `React Testing Library` for Phase 1.3 (with `Playwright` / `axe` verification in Phase 1.4).
7. **Authorization** to initialize the project repository and begin Milestone 1.
