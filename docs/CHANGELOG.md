# PlayFinder AI — Changelog

All meaningful project changes are recorded here in reverse chronological order.

**Format:**

```
## [Date] — Change Summary
- **What changed:** Description of the change.
- **Why:** Reason for the change.
- **Affected documents/modules:** Which files or features are impacted.
- **Status:** Approved / Pending / Under Review.
```

---

## 2026-11-27 — Phase 1.3 Pre-M7 Technical Quality Gate & Correction Pass Completed

- **What changed:**
  - **Match discovery runtime date (`src/lib/data/services/match.service.ts`):** Changed `discoverMatches` default `referenceDate` parameter from frozen `new Date("2026-11-27T05:00:00.000Z")` to runtime `new Date()` while preserving explicit `referenceDate` injection for deterministic tests.
  - **Mock facility asset (`src/lib/data/mocks/facilities.mock.ts`):** Verified `/images/mock-facility-1.jpg` did not exist on disk and updated `MOCK_FACILITY_DETAILS[0].images` to `[]` (yielding `imageUrl: null`, matching `mock-fac-2` and `mock-fac-3`) to avoid broken 404 image references without creating unauthorized visual assets.
  - **Map lifecycle stability (`src/components/map/LeafletMapAdapter.tsx`, `src/components/map/FacilityMap.tsx`):** Stored `onTileError` and `onMarkerSelect` in `useRef`s inside `LeafletMapAdapter` so callback identity changes do not tear down and recreate the Leaflet `L.map` instance or marker layer group; memoized `handleAdapterError` with `React.useCallback` in `FacilityMap`.
  - **Modal focus stability (`src/components/ui/Modal.tsx`):** Stored `onClose` in a `useRef` and removed `onClose` from the `[open]` focus/keydown effect dependency array so parent re-renders do not reset modal focus or overwrite `previousFocusRef`.
  - **MobileDrawer focus & scroll restoration (`src/components/navigation/MobileDrawer.tsx`, `src/components/navigation/GlobalHeader.tsx`):** Stored `onClose` in a `useRef`, removed `onClose` from the `[open]` effect dependency array, captured and restored the previous `document.body.style.overflow` value on cleanup instead of resetting to `""`, and memoized `handleCloseDrawer` with `React.useCallback` in `GlobalHeader`.
  - **Regression tests & full verification:** Added 5 regression tests across `src/lib/data/__tests__/services.test.ts`, `src/components/map/__tests__/map.test.tsx`, `src/components/ui/__tests__/ui.test.tsx`, and `src/components/navigation/__tests__/navigation.test.tsx`. Verified `pnpm lint` (exit 0), `pnpm exec tsc --noEmit` (exit 0), `pnpm test` (7 files, 70/70 passed), and `pnpm build` (exit 0).
- **Why:** Complete the Pre-M7 Technical Quality Gate audit and fix all confirmed runtime, asset, lifecycle, and accessibility defects before Milestone 7 authorization.
- **Affected documents/modules:** `src/lib/data/services/match.service.ts`, `src/lib/data/mocks/facilities.mock.ts`, `src/components/map/FacilityMap.tsx`, `src/components/map/LeafletMapAdapter.tsx`, `src/components/ui/Modal.tsx`, `src/components/navigation/MobileDrawer.tsx`, `src/components/navigation/GlobalHeader.tsx`, `src/lib/data/__tests__/services.test.ts`, `src/components/map/__tests__/map.test.tsx`, `src/components/ui/__tests__/ui.test.tsx`, `src/components/navigation/__tests__/navigation.test.tsx`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Completed (Pre-M7 Gate Passed; M7 Not Started).

---

## 2026-11-27 — Phase 1.3 Milestone 6 Completed (Global Navigation & Role Layouts)

- **What changed:**
  - Implemented UI-only `MockAuthProvider` and `useMockAuth` (`src/lib/auth/MockAuthContext.tsx`, `src/lib/auth/mock-auth-context.tsx`) wrapping `[locale]/layout.tsx` (strictly for UI demonstration; real auth/RLS deferred to Phase 2).
  - Built global navigation components (`src/components/navigation/*`): `GlobalHeader` (brand, Discover/Players/Matches links with `aria-current="page"`, `LanguageSwitcher`, notification bell, Login/Signup or Dashboard/Logout, `MockRoleSwitcher`), `MobileDrawer` (left slide-in `80vw` / `max-w-[320px]`, dimming overlay, Escape/Tab/Shift+Tab focus trap and focus restoration), `Breadcrumbs`, and `Footer`.
  - Built role-specific dashboard chrome (`DashboardSidebar`, `DashboardTabStrip`, `DashboardLayout`) supporting Player (with `/players/[username]` profile link), Turf Owner (with interactive multi-facility switcher backed by `MOCK_OWNER_DASHBOARD_BY_FACILITY`), Super Admin (all 7 admin sections), and Moderator (moderation-scoped 5 sections).
  - Integrated `GlobalHeader`, `Footer`, and `MockAuthProvider` in `src/app/[locale]/layout.tsx`, added `@keyframes slide-in-left` (with `prefers-reduced-motion` support) in `src/app/globals.css`, and simplified `src/app/[locale]/page.tsx`.
  - Added bilingual English and Bangla navigation, role, breadcrumb, and footer keys in `messages/en/common.json`, `messages/bn/common.json`, `messages/en/dashboard.json`, `messages/bn/dashboard.json`, `messages/en/owner.json`, and `messages/bn/owner.json` with 100% key parity.
  - Added 30 navigation & role layout tests in `src/components/navigation/__tests__/navigation.test.tsx`; verified `pnpm lint` (exit 0, 0 warnings), `pnpm exec tsc --noEmit` (exit 0), `pnpm test` (7 files, 65/65 passed), and `pnpm build` (exit 0).
- **Why:** Complete Phase 1.3 Milestone 6 shared navigation and role-specific layout shells before Milestone 7 (Public Discovery & Facility Routes).
- **Affected documents/modules:** `src/lib/auth/MockAuthContext.tsx`, `src/lib/auth/mock-auth-context.tsx`, `src/components/navigation/*`, `src/app/[locale]/layout.tsx`, `src/app/[locale]/page.tsx`, `src/app/globals.css`, `messages/en/*.json`, `messages/bn/*.json`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Completed (M6 Passed; M7 Not Started).

---

## 2026-11-27 — Phase 1.3 Milestone 5 Completed (Reusable UI Components & Map Abstraction)

- **What changed:**
  - Built reusable, accessible UI primitives (`src/components/ui/*`) aligned with `DESIGN_SYSTEM.md` and `COMPONENT_SPECS.md`: `Button`, `Input`, `Select`, `StatusBadge`, `Card`, `DataTable`, `Skeleton`, `EmptyState`, `ErrorBanner`, `Toast`, `Modal`, plus mock-only `BookingSlotChip` and `ImageUploadField` (`ADR-014`).
  - Built provider-independent map abstraction (`src/components/map/*`): typed `FacilityMapProps` / `MapMarker` contracts, accessible `MapFallbackList` (rendered during error, loading, or unconfigured tile URL states), and candidate `LeafletMapAdapter` (`leaflet@^1.9.4`, `@types/leaflet@^1.9.23`, dynamically loaded with `ssr: false`, env-driven `NEXT_PUBLIC_MAP_TILE_URL`, and `© OpenStreetMap contributors` attribution per `ADR-005`).
  - Added RTL `afterEach(cleanup)` in `src/test/setup.ts` and 8 new component/map tests (`src/components/ui/__tests__/ui.test.tsx`, `src/components/map/__tests__/map.test.tsx`).
  - Verified `pnpm lint` (exit 0), `pnpm exec tsc --noEmit` (exit 0), `pnpm test` (6 files, 35 tests passed), and `pnpm build` (exit 0).
  - Kept scope strictly to M5 (no M6 navigation/layouts, full 14 routes, Supabase, real booking/storage, or production tile provider hardcoded).
- **Why:** Establish the reusable UI component library and modular map abstraction before Milestone 6 (Global Navigation & Role Layouts).
- **Affected documents/modules:** `package.json`, `pnpm-lock.yaml`, `src/test/setup.ts`, `src/components/ui/*`, `src/components/map/*`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Completed (M5 Passed; M6 Not Started).

---

## 2026-11-27 — Phase 1.3 Milestone 4 Completed (Data Contracts & Mock Services)

- **What changed:**
  - Implemented strict TypeScript domain contracts and enums (`src/lib/data/contracts/*`) aligned with `DATABASE_PLANNING.md`, `PRODUCT_REQUIREMENTS.md`, and `PAGE_SPECIFICATIONS.md`.
  - Created UI-only mock session boundary (`src/lib/auth/mock-session.ts`, `IS_REAL_AUTH = false`) with Guest, Player, Owner, Super Admin, and Moderator presets for development/demo only.
  - Created clearly labeled synthetic mock fixtures (`src/lib/data/mocks/*`, `SYNTHETIC_MOCK_DATA_ONLY`) covering facilities (including nullable `ownerId` public playgrounds & `under_construction`), players (zero PII), matches (all 7 lifecycle states), and role dashboards (including multi-facility owner switching).
  - Implemented swappable service interfaces and mock services (`src/lib/data/services/*`) enforcing `/matches` discovery filtering (`Open` & upcoming `Full` only), Tier 1/2/3 match privacy, `Confirmed`-only participant lists, organizer-only unconfirmed participant management, `Verified`-only review eligibility, and role-scoped dashboard access.
  - Added 7 unit tests in `src/lib/data/__tests__/services.test.ts`; verified `pnpm lint` (exit 0), `pnpm exec tsc --noEmit` (exit 0), `pnpm test` (4 files, 24/24 passed), and `pnpm build` (exit 0).
  - Kept scope strictly to M4 (no Supabase, real auth/RLS, real bookings/payments, M5+ UI components, or map integration started).
- **Why:** Establish typed, privacy-enforcing frontend data boundaries before Milestone 5 (Reusable UI Components & Map Abstraction).
- **Affected documents/modules:** `src/lib/data/contracts/*`, `src/lib/auth/mock-session.ts`, `src/lib/data/mocks/*`, `src/lib/data/services/*`, `src/lib/data/__tests__/services.test.ts`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Completed (M4 Passed; M5 Not Started).

---

## 2026-11-27 — Phase 1.3 Milestone 3 Completed (i18n Infrastructure)

- **What changed:**
  - Installed `next-intl@^4.16.2` and configured explicit `/bn/...` (`bn` default) and `/en/...` locale routing (`src/lib/i18n/routing.ts`, `src/i18n/request.ts`, `src/middleware.ts`, `next.config.ts`).
  - Implemented locale detection priority (`playfinder_locale` cookie → first-visit `Accept-Language` → `bn` fallback) and route/query-preserving locale switching (`src/lib/i18n/config.ts`, `src/lib/i18n/switch-href.ts`, `src/lib/i18n/navigation.ts`, `src/app/page.tsx`).
  - Created all 11 English and Bangla translation namespaces (`messages/en/*.json`, `messages/bn/*.json`) with 100% key parity, ICU pluralization, participant/join-request status translations, and localized SEO metadata templates.
  - Implemented `Asia/Dhaka` / facility IANA timezone-aware date/time formatters and `Intl.NumberFormat` (`en-BD` / `bn-BD`) number and BDT (`৳`) currency formatters (`src/lib/i18n/formatters.ts`).
  - Integrated `[locale]` App Router shell (`src/app/[locale]/layout.tsx`, `page.tsx`, `not-found.tsx`, `error.tsx`), accessible `LanguageSwitcher` (`src/components/i18n/LanguageSwitcher.tsx`), and `hreflang`/canonical SEO helpers (`src/lib/seo/metadata.ts`).
  - Verified `pnpm lint` (exit 0), `pnpm exec tsc --noEmit` (exit 0), `pnpm test` (3 files, 17 tests passed), and `pnpm build` (exit 0).
  - Kept scope strictly to M3 (no M4 mock services/auth, M5+ UI components, full pages, maps, or backend integration started).
- **Why:** Complete Phase 1.3 Milestone 3 bilingual foundation before Milestone 4 (Data Contracts & Mock Services).
- **Affected documents/modules:** `package.json`, `pnpm-lock.yaml`, `next.config.ts`, `messages/en/*.json`, `messages/bn/*.json`, `src/i18n/request.ts`, `src/middleware.ts`, `src/lib/i18n/*`, `src/lib/seo/metadata.ts`, `src/components/i18n/*`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/[locale]/*`, `src/app/__tests__/smoke.test.tsx`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Completed (M3 Passed; M4 Not Started).

---

## 2026-11-27 — Phase 1.3 Milestone 2 Completed (Design Tokens & Typography)

- **What changed:**
  - Implemented `DESIGN_SYSTEM.md` color, typography scale, border, focus, shadow, and radius tokens in `src/app/globals.css` (`:root` + Tailwind v4 `@theme inline`) and `src/styles/tokens.ts`.
  - Configured `next/font/google` in `src/app/layout.tsx` for `Manrope`, `Inter`, `Noto_Sans_Bengali`, and `JetBrains_Mono` with `display: "swap"` and Bengali system fallbacks (`Hind Siliguri`, `Kalpurush`, `SolaimanLipi`, `Vrinda`).
  - Applied Bangla typography rules (`:lang(bn)` `letter-spacing: 0em`, `font-synthesis: none`, `+0.15` line-height adjustments), `:focus-visible` outline, and `prefers-reduced-motion` support.
  - Added WCAG 2.2 AA contrast and CSS token unit tests in `src/styles/__tests__/tokens.test.ts`.
  - Verified `pnpm lint` (exit 0), `pnpm exec tsc --noEmit` (exit 0), `pnpm test` (2 files, 6 tests passed), and `pnpm build` (exit 0, Google Fonts fetched and static pages generated).
  - Kept scope strictly to M2 (no `next-intl`, translation namespaces, routes, UI components, mock auth, map, or backend work started).
- **Why:** Establish the approved design token and bilingual typography foundation before Milestone 3 (i18n Infrastructure).
- **Affected documents/modules:** `src/styles/tokens.ts`, `src/app/globals.css`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/styles/__tests__/tokens.test.ts`, `tsconfig.json` (updated by `next build`), `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Completed (M2 Passed; M3 Not Started).

---

## 2026-11-27 — Phase 1.3 Milestone 1 Completed (Project Initialization & Testing Setup)

- **What changed:**
  - Verified environment in `D:\Playfinder_AI`: Node.js `v26.13.1`, npm `11.20.0`, pnpm `12.23.0`, Git `2.55.0.windows.3`.
  - Initialized Next.js App Router (`16.4.6`) with React (`19.3.1`), TypeScript strict mode (`5.9.3`), Tailwind CSS v4 (`4.3.5` + `@tailwindcss/postcss`), ESLint (`9.39.5` + `eslint-config-next 16.4.6`), and `src/` + `@/*` import alias.
  - Installed and configured Vitest (`5.1.2`), `@vitejs/plugin-react` (`6.3.0`), React Testing Library (`16.3.3`), `@testing-library/jest-dom` (`8.0.0`), `@testing-library/user-event` (`14.6.13`), and `jsdom` (`31.0.1`), with a passing smoke test (`src/app/__tests__/smoke.test.tsx`).
  - Verified `pnpm lint` (exit 0), `pnpm exec tsc --noEmit` (exit 0), and `pnpm test` (1/1 passed, exit 0).
  - Kept scope strictly to M1 (no M2 design tokens, `next-intl`, routes, UI components, mock auth, map, or backend work started).
- **Why:** Complete Phase 1.3 Milestone 1 foundation before beginning Milestone 2.
- **Affected documents/modules:** `package.json`, `pnpm-lock.yaml`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `vitest.config.mts`, `.gitignore`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`, `src/test/setup.ts`, `src/app/__tests__/smoke.test.tsx`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Completed (M1 Passed; M2 Not Started).

---

## 2026-11-27 — Phase 1.3 Technology Decisions Approved & Milestone 1 Blocked on Environment

- **What changed:**
  - Recorded owner approval (2026-11-27) of the Phase 1.3 technology stack: Next.js App Router, React, TypeScript Strict, Tailwind CSS, selective `shadcn/ui`, `next-intl`, `/bn/...` and `/en/...` locale routing (`bn` default), `pnpm`, `Vitest` + `React Testing Library`, `ESLint` + `tsc --noEmit`, modular map abstraction with Leaflet (subject to compatibility validation), and `Playwright` in Phase 1.4.
  - Started **Phase 1.3, Milestone 1** environment verification in `D:\Playfinder_AI`.
  - **Environment result:** `git version 2.55.0.windows.3` is available (`D:\Playfinder_AI` is not yet a git repository), but `node` and `pnpm` are not installed on the machine.
  - No `package.json`, dependencies, or application code were created.
- **Why:** Milestone 1 requires Node.js and `pnpm` to initialize Next.js, install packages, and run `pnpm lint`, `pnpm exec tsc --noEmit`, and `pnpm test`.
- **Affected documents/modules:** `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** M1 In Progress — **Blocked** pending Node.js (LTS) and `pnpm` installation.

---

## 2026-11-27 — Phase 1.3 Development Plan Corrected (Planning Only)

- **What changed:** Applied 7 targeted documentation corrections to `docs/design/PHASE_1_3_DEVELOPMENT_PLAN.md`:
  1. Clarified that `ADR-005` confirms OSM attribution, tile policy considerations, and modular map abstraction, while Leaflet is a recommended option pending validation and approval.
  2. Updated `robots.txt` guidance so crawlers are not blocked from reading `noindex, nofollow` directives, and clarified that `noindex` is an SEO directive rather than a security control.
  3. Recommended explicit `/bn/...` and `/en/...` locale prefixes with `/` locale-detection redirect (preserving `playfinder_locale` cookie priority, `Accept-Language`, `bn` fallback, provisional domain `https://playfinder.app`, and the 14 logical `ADR-016` routes).
  4. Clarified that mock authentication/role switching is UI-only and never provides real security (Supabase Auth + RLS in Phase 2).
  5. Clarified that Booking Calendar and Image Upload UI in Phase 1.3 are mock UIs only (no real booking/concurrency/payment or file upload/storage).
  6. Separated Phase 1.3 testing (`ESLint`, `tsc`, `Vitest`, `React Testing Library`, basic a11y/privacy/i18n/SEO checks) from Phase 1.4 testing (`Playwright` E2E, cross-breakpoint responsive, browser walkthroughs, comprehensive `axe` checks).
  7. Added Tailwind CSS version/config compatibility validation to Milestone 1.
- **Why:** Align Phase 1.3 planning with approved ADRs, SEO/security boundaries, and Phase 1.3 vs. Phase 1.4 scope before owner sign-off.
- **Affected documents/modules:** `docs/design/PHASE_1_3_DEVELOPMENT_PLAN.md`, `docs/CHANGELOG.md`.
- **Status:** Pending Owner Approval (Planning Only — Phase 1.3 not started).

---

## 2026-11-27 — Phase 1.3 Development Plan Drafted (Planning Only)

- **What changed:** Created `docs/design/PHASE_1_3_DEVELOPMENT_PLAN.md` with the implementation-ready plan for Phase 1.3 (Core UI Development), covering technology decisions and pending confirmations, Next.js App Router folder structure, 10 dependency-aware milestones, testing/verification criteria, completion criteria, and risks.
- **Why:** Prepare an owner-reviewable execution plan before authorizing Phase 1.3 implementation.
- **Affected documents/modules:** `docs/design/PHASE_1_3_DEVELOPMENT_PLAN.md`, `docs/CURRENT_PROJECT_STATUS.md`.
- **Status:** Pending Owner Approval (Planning Only — Phase 1.3 not started).

---

## 2026-11-27 — Phase 1.2 Formally Completed & Approved

- **What changed:**
  - **Phase 1.2 — Application Structure & Navigation** formally completed and approved by the project owner on 2026-11-27.
  - Sitemap and navigation specifications approved (`docs/design/SITEMAP_AND_NAVIGATION.md`), preserving ADR-016 and all 14 approved routes.
  - All 14 route specifications approved (`docs/design/PAGE_SPECIFICATIONS.md`), including match privacy (Tier 3 restricted to Confirmed participants or authorized match organizers), participant visibility (unconfirmed participants isolated to organizer-only management), review eligibility (`Verified` matches only for Confirmed participants), global error-state fallback, accessibility, and SEO policies.
  - English/Bangla i18n architecture approved (`docs/design/I18N_STRUCTURE.md`), including localized SEO metadata, `Asia/Dhaka` / IANA timezone & UTC `timestamptz` rules, `Intl.NumberFormat` BDT currency formatting, `playfinder_locale` cookie priority, and participant/join-request status translation coverage.
  - Phase 1.2 was strictly documentation and architecture specification; no application code, package installation, or implementation work was started.
- **Why:** Establish the complete, owner-approved application structure, route contracts, and localization specification before Phase 1.3 Core UI Development.
- **Affected documents/modules:** `docs/design/SITEMAP_AND_NAVIGATION.md`, `docs/design/PAGE_SPECIFICATIONS.md`, `docs/design/I18N_STRUCTURE.md`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Approved (Phase 1.2 Completed; Phase 1.3 Planned — Not Started).

---

## 2026-11-27 — ADR-016 Amendment Formally Approved

- **What changed:** Project owner formally approved the ADR-016 Amendment, confirming:
  - `/players` — Public Player Discovery route (zero private PII exposure).
  - `/matches` — Public Match Discovery route (open & upcoming matches only).
  - `/matches/create` — Protected Match Creation route (authenticated players only, `noindex`).
  - Tiered `/matches/[matchId]` access-control policy (3 tiers: Public / Authenticated Non-Participant / Confirmed Participant OR Authorized Organizer).
  - Exact venue details, meeting-point instructions, and private booking references restricted to Tier 3.
  - SEO/indexing policy: `Completed`/`Cancelled` matches excluded from discovery and `noindex`; all protected dashboards and `/matches/create` are `noindex`.
- **Why:** Owner review of Phase 1.2 Final Consistency Audit confirmed the architecture is internally consistent; formal sign-off converts the Proposed Amendment to a Confirmed decision.
- **Affected documents/modules:** `docs/ARCHITECTURE_DECISIONS.md` (ADR-016 status updated to Confirmed), `docs/design/PHASE_1_2_SCOPE_AND_PLAN.md` (route table statuses updated, header status updated, unresolved decision closed), `docs/CURRENT_PROJECT_STATUS.md` (ADR-016 item resolved, next task updated).
- **Status:** Approved.

---

## 2026-11-27 — Phase 1.2 Final Architecture Refinement

- **What changed:**
  - Updated `docs/design/PHASE_1_2_SCOPE_AND_PLAN.md` and `docs/ARCHITECTURE_DECISIONS.md` (ADR-016 Proposed Amendment) with owner-approved route access policies (`/players`, `/matches`, `/matches/create`, `/matches/[matchId]`), exact venue privacy rules (confirmed participants & organizer only), and SEO indexing rules (`Completed`/`Cancelled` matches excluded from discovery and `noindex`; dashboards & `/matches/create` `noindex`).
  - Explicitly separated **Match Lifecycle Status** (`Open`, `Full`, `In Progress`, `Completed`, `Verified`, `Cancelled`, `Disputed`) from **Participant Status** (`Invited`, `Joined`, `Confirmed`, `Left`, `Removed`, plus join-request states), clarifying that `Verified` is match-level only.
  - Updated `docs/CURRENT_PROJECT_STATUS.md` to reflect resolved direction and remaining formal ADR-016 sign-off.
- **Why:** Finalize Phase 1.2 architectural boundaries before authorizing implementation.
- **Affected documents/modules:** `docs/design/PHASE_1_2_SCOPE_AND_PLAN.md`, `docs/ARCHITECTURE_DECISIONS.md`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Architecture Refined (awaiting explicit Phase 1.2 implementation authorization and formal ADR-016 sign-off).

---

## 2026-11-27 — Phase 1.2 Scope Refinement & ADR-016 Proposed Amendment

- **What changed:**
  - Refined `docs/design/PHASE_1_2_SCOPE_AND_PLAN.md` to preserve the Phase 1 sub-phase sequence (1.1 Design System, 1.2 Application Structure & Navigation, 1.3 Core UI Development, 1.4 Responsive Design & UI Verification).
  - Documented a proposed ADR-016 amendment in `docs/ARCHITECTURE_DECISIONS.md` and `docs/design/PHASE_1_2_SCOPE_AND_PLAN.md` to add `/players`, `/matches`, and `/matches/create` without overwriting the confirmed 11 routes.
  - Defined a 3-tier public-vs-restricted access & privacy policy for `/matches/[matchId]` and flagged remaining privacy questions for owner approval.
  - Updated `docs/CURRENT_PROJECT_STATUS.md` with the refined Phase 1.2–1.4 sequence and Phase 1.2 unresolved items.
- **Why:** Align Phase 1.2 scope with owner-approved roadmap structure, missing Player/Match discovery routes, and match privacy requirements.
- **Affected documents/modules:** `docs/design/PHASE_1_2_SCOPE_AND_PLAN.md`, `docs/ARCHITECTURE_DECISIONS.md`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Refined (awaiting explicit owner authorization to begin Phase 1.2).

---

## 2026-11-27 — Phase 1.1 Approved & Completed

- **What changed:**
  - Officially marked **Phase 1.1 — Design System & Visual Direction** as **COMPLETED** in `docs/CURRENT_PROJECT_STATUS.md`.
  - Recorded owner approval of the design system (`docs/design/DESIGN_SYSTEM.md`), component specifications (`docs/design/COMPONENT_SPECS.md`), visual direction, WCAG 2.2 accessibility corrections, responsive breakpoints, and Bangla typography.
  - Resolved the three Phase 1 design system items from `Unresolved Questions`.
- **Why:** Official project-owner approval of Phase 1.1 deliverables.
- **Affected documents/modules:** `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Approved & Completed.

---

## 2026-11-27 — Phase 1.1 WCAG Large Text Unit Correction

- **What changed:**
  - Corrected WCAG 2.2 SC 1.4.3 large-text thresholds from CSS pixels (`18px` / `14px`) to points (`>= 18pt` / ~`24px` regular and `>= 14pt` / ~`18.67px` bold) in `docs/design/DESIGN_SYSTEM.md` and `docs/UI_UX_DESIGN_GUIDELINES.md`.
  - Confirmed `#747D78` remains restricted to qualifying large text, `>= 3:1` non-text UI components/meaningful icons, and decorative uses only (never normal body text, small captions, or small metadata).
- **Why:** Ensure strict WCAG 2.2 AA accuracy in Phase 1.1 documentation.
- **Affected documents/modules:** `docs/design/DESIGN_SYSTEM.md`, `docs/UI_UX_DESIGN_GUIDELINES.md`, `docs/CHANGELOG.md`.
- **Status:** Drafted (Phase 1.1 still awaiting final confirmation).

---

## 2026-11-27 — Phase 1.1 Final Review & Accessibility Corrections

- **What changed:**
  - Verified exact WCAG 2.1 contrast ratios for all brand, neutral, and semantic tokens in `docs/design/DESIGN_SYSTEM.md` and `docs/UI_UX_DESIGN_GUIDELINES.md`.
  - Restricted `#747D78` (`3.98:1` on `#F7F8F5`) to large UI text (`>= 18px` / `>= 14px` bold) and non-text icons only, keeping `#56605B` (`6.12:1` on `#F7F8F5`) as the secondary body text color.
  - Clarified `#B7D86A` usage as an accent/background color paired with dark foreground text (`#174C3C` or `#202824`), never small text on light backgrounds.
  - Documented exact Bangla font fallback stack (`Kalpurush`, `SolaimanLipi`, `Vrinda`) and Bengali rendering rules (`font-display: swap`, `font-synthesis: none`, conjunct/matra line-height clearance).
- **Why:** Final accessibility and typography verification for Phase 1.1.
- **Affected documents/modules:** `docs/design/DESIGN_SYSTEM.md`, `docs/UI_UX_DESIGN_GUIDELINES.md`, `docs/CHANGELOG.md`.
- **Status:** Drafted (awaiting final owner confirmation before marking Phase 1.1 complete).

---

## 2026-11-27 — Phase 1.1 Design System & Visual Direction (Drafted for Review)

- **What changed:**
  - Created `docs/design/DESIGN_SYSTEM.md` defining brand visual direction, primary/neutral/semantic color tokens (including WCAG AA contrast adjustments), Bangla (`Noto Sans Bengali`) and English (`Manrope` / `Inter`) typography scales and fallbacks, spacing, borders, shadows, radii, responsive breakpoints, and accessibility standards.
  - Created `docs/design/COMPONENT_SPECS.md` defining foundational button, input/form, navigation, booking slot state, status badge, table, and cross-role consistency specifications.
  - Updated `docs/UI_UX_DESIGN_GUIDELINES.md` to reference and align with the finalized Phase 1.1 design tokens, Bangla typography, status tokens, and breakpoints.
  - Updated `docs/CURRENT_PROJECT_STATUS.md` to reflect Phase 1.1 as In Progress (awaiting review/verification).
- **Why:** Authorized execution of Phase 1.1 — Design System & Visual Direction.
- **Affected documents/modules:** `docs/design/DESIGN_SYSTEM.md`, `docs/design/COMPONENT_SPECS.md`, `docs/UI_UX_DESIGN_GUIDELINES.md`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Drafted (awaiting review and verification).

---

## 2026-11-27 — Final Project Save & Handover Preparation

- **What changed:**
  - Created `docs/PROJECT_HANDOVER.md` as the central continuity document for future sessions.
  - Created `docs/NEW_ACCOUNT_RECOVERY.md` with step-by-step account switch recovery instructions and a ready-to-use prompt.
  - Updated `AGENTS.md` to require reading `PROJECT_HANDOVER.md`, continuing from the latest documented status, and never restarting completed work.
  - Updated `docs/CURRENT_PROJECT_STATUS.md` to explicitly state readiness for Phase 1 authorization and identify **Phase 1.1 — Design System & Visual Direction** as the next task.
  - Created a verified local documentation backup.
- **Why:** Preserve complete project knowledge, decisions, and next steps for seamless continuation in a new Antigravity account.
- **Affected documents/modules:** `AGENTS.md`, `docs/PROJECT_HANDOVER.md`, `docs/NEW_ACCOUNT_RECOVERY.md`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Approved.

---

## 2026-11-27 — Final Documentation Alignment Pass

- **What changed:**
  - Updated `docs/SYSTEM_ARCHITECTURE.md` to note nullable `owner_id` for public playgrounds alongside ADR-005 map provider alignment.
  - Updated `docs/ARCHITECTURE_DECISIONS.md` (ADR-007), `docs/PRODUCT_REQUIREMENTS.md`, `docs/DATABASE_PLANNING.md`, and `docs/CURRENT_PROJECT_STATUS.md` to explicitly list all four unresolved match verification rules (participant confirmation quorum, confirmation time window, dispute escalation triggers, administrative resolution rules).
  - Updated `docs/DATABASE_PLANNING.md` Section 1.9 to state that reviews require `Verified` match status only (not `Verified/Completed`).
  - Updated `docs/AI_ML_STRATEGY.md` to explicitly state that models must not be trained using data without appropriate permission.
  - Updated `docs/CURRENT_PROJECT_STATUS.md` Phase 5 dependency note (`Phase 3 + Phase 4`).
- **Why:** Final pre-Phase 1 alignment pass requested by the project owner.
- **Affected documents/modules:** `docs/SYSTEM_ARCHITECTURE.md`, `docs/ARCHITECTURE_DECISIONS.md`, `docs/PRODUCT_REQUIREMENTS.md`, `docs/DATABASE_PLANNING.md`, `docs/AI_ML_STRATEGY.md`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Approved.

---

## 2026-11-27 — Final Documentation Audit & Correction

- **What changed:**
  - Updated `docs/DATABASE_PLANNING.md` to remove duplicate password hash storage (delegated to Supabase Auth), make `facilities.owner_id` nullable for public playgrounds, document PostgreSQL exclusion constraints & transaction trade-offs for double-booking prevention, add reservation-time `booked_price` snapshot, document normalized relational vs. JSONB/label trade-offs for sports/amenities/teams, clarify `Completed` vs. `Verified` match statuses, add explicit `ON DELETE` and timezone (`timestamptz` + facility IANA timezone) rules, and add an immutable `Audit Logs` entity.
  - Updated `docs/PRODUCT_REQUIREMENTS.md` to add a proposed Super Admin vs. Moderator permission matrix (pending approval), historical booking price preservation, unresolved booking rules, and `Completed` vs. `Verified` match distinction.
  - Updated `docs/SYSTEM_ARCHITECTURE.md` to align with ADR-005 on OSM attribution, tile usage policies, production limits, and evaluating a production tile provider.
  - Updated `docs/AI_ML_STRATEGY.md` to align Phase 5 with Phase 4 platform-generated data dependencies and consent/retention/separation rules.
  - Updated `docs/DEVELOPMENT_ROADMAP.md` to include continuous testing and security checks in every phase (Phases 1–6 and 8) alongside Phase 7 final verification.
  - Updated `docs/CURRENT_PROJECT_STATUS.md` to record completed audit tasks, all unresolved decisions requiring owner approval, and resolved documentation alignment items.
- **Why:** Final pre-Phase 1 documentation audit requested by the project owner.
- **Affected documents/modules:** `docs/DATABASE_PLANNING.md`, `docs/PRODUCT_REQUIREMENTS.md`, `docs/SYSTEM_ARCHITECTURE.md`, `docs/AI_ML_STRATEGY.md`, `docs/DEVELOPMENT_ROADMAP.md`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Approved.

---

## 2026-11-27 — Documentation Consistency Review & Corrections

- **What changed:**
  - Updated `docs/DEVELOPMENT_ROADMAP.md` to clarify continuous testing and security checks across all phases, frame Phase 7 as final comprehensive testing and security verification, and document Phase 5 ML dependency on Phase 4 platform-generated datasets.
  - Updated `docs/ARCHITECTURE_DECISIONS.md` (ADR-005) to remove the assumption that public OSM tile servers are unlimited/free for production, document attribution and tile usage policies, and require production tile provider evaluation.
  - Updated `docs/ARCHITECTURE_DECISIONS.md` (ADR-007) to mark specific match completion verification rules (confirmation quorum, time window, dispute triggers) as unresolved and pending project-owner approval.
  - Updated `docs/DATASET_COLLECTION_PLAN.md` to clarify data retention, deletion, user consent, permitted ML training usage, and strict separation of real, synthetic, mock, and test data.
  - Updated `docs/CURRENT_PROJECT_STATUS.md` to record newly surfaced unresolved questions and documentation alignment items in `Known Issues`.
- **Why:** Pre-Phase 1 documentation consistency review requested by the project owner.
- **Affected documents/modules:** `docs/DEVELOPMENT_ROADMAP.md`, `docs/ARCHITECTURE_DECISIONS.md`, `docs/DATASET_COLLECTION_PLAN.md`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Approved.

---

## 2026-11-26 — Project Knowledge Base Established

- **What changed:** Created the complete project documentation system with 12 documents in `docs/` and `AGENTS.md` in the project root.
- **Why:** Establish a persistent, structured knowledge base as the single source of truth for PlayFinder AI, independent of conversation history.
- **Affected documents/modules:**
  - `AGENTS.md` — Agent entry point and rules.
  - `docs/PROJECT_MASTER_PLAN.md` — Product vision and scope.
  - `docs/PRODUCT_REQUIREMENTS.md` — Feature requirements and user roles.
  - `docs/SYSTEM_ARCHITECTURE.md` — Technology stack and architecture.
  - `docs/DATABASE_PLANNING.md` — Database entities and constraints.
  - `docs/UI_UX_DESIGN_GUIDELINES.md` — Visual design and interaction guidelines.
  - `docs/AI_ML_STRATEGY.md` — AI/ML objectives and integration strategy.
  - `docs/DATASET_COLLECTION_PLAN.md` — Data sources and collection strategy.
  - `docs/DEVELOPMENT_ROADMAP.md` — Eight-phase development plan.
  - `docs/ARCHITECTURE_DECISIONS.md` — 16 confirmed architectural decisions.
  - `docs/DEVELOPMENT_RULES.md` — Mandatory development constraints.
  - `docs/CURRENT_PROJECT_STATUS.md` — Live project state tracker.
  - `docs/CHANGELOG.md` — This file.
- **Status:** Approved.

---

## 2026-11-26 — Architecture Decisions Confirmed

- **What changed:** 16 architectural decisions confirmed by the project owner, covering payment, booking modes, multi-facility ownership, geographic data, map provider, match-booking relationship, match verification, i18n, real-time features, RLS, slot durations, cancellation policy, admin hierarchy, image uploads, notifications, and URL routing.
- **Why:** Resolve ambiguities identified during initial product analysis before implementation begins.
- **Affected documents/modules:** `docs/ARCHITECTURE_DECISIONS.md`, `docs/SYSTEM_ARCHITECTURE.md`, `docs/DATABASE_PLANNING.md`, `docs/UI_UX_DESIGN_GUIDELINES.md`.
- **Status:** Approved.

---

## 2026-11-26 — Product Vision & Requirements Documented

- **What changed:** Complete product vision, 3 user roles, 13 product modules, UI/UX preferences, AI/ML strategy, and 8-phase development roadmap defined and discussed.
- **Why:** Establish the foundational product requirements before any implementation work begins.
- **Affected documents/modules:** All `docs/` files.
- **Status:** Approved.
