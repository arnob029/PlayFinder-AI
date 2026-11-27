# PlayFinder AI — Project Handover Document

> **Purpose:** Central continuity document for future AI coding sessions and account handovers.
> **Last Updated:** 2026-11-27
> **Project Stage:** Pre-Implementation Planning Complete — Ready for Phase 1 Authorization

---

## 1. Project Identity & Overview

- **Project Name:** PlayFinder AI
- **Type:** Sports facility discovery, booking, and player community platform
- **Initial Market:** Bangladesh (designed for potential future expansion)
- **Languages:** English and Bangla (i18n-ready from Phase 1)
- **Development Approach:** Eight-phase incremental, modular development

---

## 2. Product Vision & Core Objectives

PlayFinder AI aims to become the centralized sports ecosystem for Bangladesh — connecting people looking for sports facilities, turf/facility owners, individual players, match organizers, and platform administrators. It goes beyond simple turf booking by combining venue discovery, slot reservation, teammate matching, match organization, verified peer reputation, and moderated community safety.

**Core Objectives:**
1. Make sports facilities easier to discover through location-aware search.
2. Help users find nearby commercial turfs and public playgrounds.
3. Enable search by sports category, hierarchical location, price range, facility type, and distance.
4. Simplify facility availability and booking management with database-level double-booking prevention.
5. Connect players with compatible teammates.
6. Support structured match creation, joining, and team organization.
7. Build a verified player rating and review ecosystem.
8. Help facility owners promote their businesses (offers, events, tournaments).
9. Introduce AI/ML capabilities progressively (rule-based first; ML only when sufficient real data exists).
10. Maintain a reliable, scalable, secure, and privacy-respecting architecture.

---

## 3. Target Users & Roles

| Role | Summary |
|---|---|
| **Player** | Primary user. Discovers facilities, books slots, saves favourites, creates/joins matches, finds teammates, views public player profiles, submits post-match verified reviews, reports misconduct, and uses a personal dashboard. |
| **Turf Owner** | Supply-side partner. Registers and manages multiple independent facilities, configures sports/pricing/operating hours/slots/booking modes/cancellation policies, accepts/rejects bookings, blocks slots, publishes promotions/events, and views per-facility analytics. |
| **Administrator** | Platform governance, split into **Super Admin** and **Moderator** roles (ADR-013). Verifies facilities, moderates reviews/content, reviews misconduct reports and appeals, resolves match disputes, manages accounts/permissions, and monitors system analytics. Exact permission matrix is proposed in `PRODUCT_REQUIREMENTS.md` and pending owner approval. |

---

## 4. All 13 Core Product Modules

| Module | Name | Scope |
|---|---|---|
| **A** | Authentication & User Management | Registration (Player/Owner), login, RBAC, profile management, password recovery, account status |
| **B** | Sports Facility Discovery | GPS/manual/hierarchical (Division → District → City → Area) search, sport/type/price/distance/availability filters, map + list views, SEO location pages |
| **C** | Facility Details & Saved Facilities | Slug-based detail pages, imagery, amenities, map, pricing, opening hours, availability calendar, favourites, comparison |
| **D** | Booking & Availability Management | Interactive calendar, Request & Instant booking modes, Pending/Confirmed/Rejected/Cancelled/Expired/Completed statuses, DB-level concurrency protection, historical price snapshot |
| **E** | Player Discovery & Matching | Search/match players by sport, position, skill, location, playing time, experience |
| **F** | Match & Team Management | Create/join matches, optional nullable link to a facility booking, team organization, explicit `Completed` → `Verified` workflow |
| **G** | Player Profiles & Reputation | Public profiles (`/players/[username]`) with sports identity, match history, aggregate ratings; zero private PII exposed |
| **H** | Player Rating & Review | Peer reviews across 5 dimensions (Teamwork, Punctuality, Sportsmanship, Communication, Reliability); `Verified` matches only; 1 review per reviewer per player per match; negative reviews ≠ misconduct |
| **I** | Player Misconduct & Moderation | Separate from reviews. Report → evidence → moderator review → decision → notification → appeal. Human moderation required; no automated severe bans; no public blacklists |
| **J** | Promotions, Offers & Events | Owner-published discounts, campaigns, tournaments, announcements; location-relevant; sponsored content clearly labeled |
| **K** | Upcoming & Under-Construction Facilities | Owner-submitted listings with construction status and expected opening date |
| **L** | Notifications | In-app notifications for MVP; extensible for email and push |
| **M** | Analytics & Administration | Dedicated Player (`/dashboard`), Owner (`/owner/dashboard`), and Admin (`/admin/dashboard`) dashboards |

---

## 5. Confirmed Architecture Decisions (ADRs)

All 16 ADRs are documented in `docs/ARCHITECTURE_DECISIONS.md`:

- **ADR-001:** Payment gateway deferred from MVP; schema must be payment-ready.
- **ADR-002:** Two booking modes — Request Booking and Instant Booking (owner-configurable per facility).
- **ADR-003:** One owner can manage multiple independent facilities (one-to-many).
- **ADR-004:** Hybrid geographic data strategy (verified Bangladesh admin datasets + OSM + manual curation).
- **ADR-005:** Map provider — OpenStreetMap + Leaflet + PostGIS, kept modular. *(Attribution `© OpenStreetMap contributors` required; public OSM tile servers are subject to usage policies; production tile provider selection is Pending/Under Review before Phase 8).*
- **ADR-006:** Separate Match and Booking entities with optional nullable booking FK.
- **ADR-007:** Match completion requires explicit verification (`Completed` → `Verified`), not time-based auto-completion. *(Exact participant confirmation quorum, time window, dispute escalation triggers, and administrative resolution rules are Under Review / Pending Approval before Phase 4).*
- **ADR-008:** i18n-ready from Phase 1 (Bangla & English, translation strings separated from components).
- **ADR-009:** Selective real-time features for MVP (Supabase Realtime where meaningful; match chat deferred).
- **ADR-010:** Supabase Row Level Security (RLS) + server-side authorization in Phase 2.
- **ADR-011:** Owner-configurable slot durations (30, 60, 90 min + custom; schema finalized in Phase 2).
- **ADR-012:** Owner-configurable cancellation policy within platform-defined minimum rules (details finalized in Phase 2).
- **ADR-013:** Admin hierarchy — Super Admin + Moderator.
- **ADR-014:** Flexible image upload UI in Phase 1; size/quantity limits finalized in Phase 2.
- **ADR-015:** In-app notifications in MVP, extensible for email and push.
- **ADR-016:** SEO-friendly URL structure (`/`, `/discover`, `/discover/[division]/[district]/[area]`, `/facilities/[slug]`, `/players/[username]`, `/matches/[matchId]`, `/login`, `/register`, `/dashboard`, `/owner/dashboard`, `/admin/dashboard`).

---

## 6. Proposed Technology Stack

*(Directional preferences — finalized during the relevant implementation phases)*

- **Frontend:** Next.js, React, TypeScript, Tailwind CSS, shadcn/ui (where appropriate)
- **Maps:** Leaflet + OpenStreetMap-compatible tile provider (abstracted)
- **Backend:** Next.js API Routes / Server Actions / Server Components
- **Database & BaaS:** Supabase (PostgreSQL, PostGIS, Auth, Storage, Realtime, RLS)
- **ML Services (Future Phase 5/6):** Python + FastAPI
- **Deployment & SCM:** Git + GitHub, Vercel (Frontend/API), Google Cloud Run (ML services)

---

## 7. Database Architecture Overview

Documented in `docs/DATABASE_PLANNING.md` (no schema/migrations created yet):
- **Auth:** Credentials managed by Supabase Auth (`auth.users`); application `users`/`profiles` link via UUID without duplicating password hashes.
- **Public Facilities:** `facilities.owner_id` is nullable so public playgrounds can exist without registered owners.
- **Double-Booking Prevention:** Database-level enforcement (PostgreSQL `EXCLUDE USING gist` on `(facility_id, tstzrange)` vs. partial unique index trade-offs, paired with atomic transactions).
- **Historical Price Snapshot:** `Bookings` stores non-nullable `booked_price` and `currency` at reservation time.
- **Relational Structures:** Normalized `sports` and `amenities` lookup/junction tables vs. `jsonb`/array trade-offs documented for Phase 2 confirmation.
- **Audit Logs:** Immutable `Audit Logs` entity for sensitive admin/moderation actions.
- **Timezones & Deletion:** `timestamptz` (UTC) + facility IANA timezone (`Asia/Dhaka`); explicit `ON DELETE` rules (`RESTRICT`/soft-delete for audit-sensitive records).

---

## 8. AI/ML Strategy & Dataset Requirements

- **Capabilities (`docs/AI_ML_STRATEGY.md`):** Personalized turf recommendations, location-aware facility ranking, player matching, facility demand prediction, review/comment classification, and spam/suspicious activity detection.
- **Rule-Based First:** Every ML feature launches with a rule-based fallback; ML is never a hard dependency.
- **Ethical & Privacy Rules:** No fabricated datasets; no automated severe bans; models must not be trained without user consent/permission; PII anonymized/pseudonymized before training.
- **Data Separation (`docs/DATASET_COLLECTION_PLAN.md`):** Strict separation of **Real**, **Mock**, **Test**, and **Synthetic** data. Sources, collection dates, licenses, limitations, retention, and deletion rules must be documented.

---

## 9. Complete 8-Phase Development Roadmap

1. **Phase 1 — Project Foundation & UI/UX Design** *(Next — awaiting authorization)*: Design system, navigation, responsive frontend prototype (desktop/tablet/mobile), reusable components, i18n infrastructure, clearly labeled mock data.
2. **Phase 2 — Backend & Database Architecture:** PostgreSQL + PostGIS schema, Supabase Auth, RBAC, RLS policies, APIs, frontend-backend integration.
3. **Phase 3 — Dataset Collection & Preparation:** Real-world geographic/facility datasets + structured platform datasets. *(Can run in parallel with Phase 4 where dependencies allow).*
4. **Phase 4 — Core Software Functionality Integration:** End-to-end integration of all 13 modules, booking concurrency, match verification, dashboards.
5. **Phase 5 — Machine Learning Development:** Depends on Phase 3 (external/seed datasets) **and** Phase 4 (platform-generated interaction/booking/match/review data).
6. **Phase 6 — Machine Learning Integration:** FastAPI inference APIs, backend-ML wiring, graceful fallbacks, monitoring.
7. **Phase 7 — Final Comprehensive Testing, Security & Quality Assurance:** End-to-end verification complementing continuous testing and security checks performed in Phases 1–6 and 8.
8. **Phase 8 — Deployment, Production & Maintenance:** Production config, hosting, domain, monitoring, backups.

---

## 10. Documentation Directory (`docs/`)

| File | Purpose |
|---|---|
| `AGENTS.md` (root) | Entry point and mandatory workflow/rules for all AI agents |
| `docs/PROJECT_HANDOVER.md` | Central continuity and handover document (this file) |
| `docs/NEW_ACCOUNT_RECOVERY.md` | Step-by-step recovery guide and prompt for a new Antigravity account |
| `docs/PROJECT_MASTER_PLAN.md` | Product vision, problem statement, users, scope |
| `docs/PRODUCT_REQUIREMENTS.md` | Detailed role capabilities, proposed admin matrix, all 13 modules |
| `docs/SYSTEM_ARCHITECTURE.md` | Proposed tech stack, layers, URLs, geospatial, security |
| `docs/DATABASE_PLANNING.md` | Entities, relationships, constraints, indexes, trade-offs |
| `docs/UI_UX_DESIGN_GUIDELINES.md` | Visual direction (`#174C3C`, `#F7F8F5`, `#B7D86A`, Manrope/Inter), anti-patterns, layouts, i18n, SEO |
| `docs/AI_ML_STRATEGY.md` | ML capabilities, workflow, fallbacks, ethics/consent |
| `docs/DATASET_COLLECTION_PLAN.md` | Data sources, validation, licensing, retention/deletion, data separation |
| `docs/DEVELOPMENT_ROADMAP.md` | 8-phase roadmap, continuous checks, dependencies |
| `docs/ARCHITECTURE_DECISIONS.md` | 16 ADRs with statuses (Confirmed / Proposed / Under Review) |
| `docs/DEVELOPMENT_RULES.md` | Mandatory development constraints |
| `docs/CURRENT_PROJECT_STATUS.md` | Live phase tracker, completed tasks, unresolved questions |
| `docs/CHANGELOG.md` | Chronological history of meaningful changes |

---

## 11. Development Rules & Important Implementation Constraints

- Work incrementally, phase by phase; never begin a new phase without explicit owner authorization.
- Never fabricate real-world data or mix real, synthetic, mock, and test data.
- Never silently overwrite confirmed decisions; mark unapproved details as Pending/Under Review.
- UI/UX must be **Professional, Trustworthy, Distinctive, Modern, User-Centric** — avoid generic AI SaaS templates, excessive gradients, glassmorphism, neon colours, or decorative-only animations.
- Protect user privacy (never expose PII on public profiles or in ML training data).
- Testing and security checks are continuous across every phase.

---

## 12. Current Project Status & Completed Tasks

- **Current Stage:** Pre-Implementation Planning Complete. Phase 1 has **NOT** started.
- **Completed Tasks (2026-11-26 to 2026-11-27):**
  - Product vision, 3 user roles, 13 modules, UI/UX direction, AI/ML strategy, 8-phase roadmap, and 16 ADRs defined.
  - Complete documentation knowledge base created (`AGENTS.md` + 12 core docs).
  - Consistency review, final documentation audit, and final alignment pass completed and verified.
  - Handover and new-account recovery documentation prepared.
- **Known Issues:** None remaining in documentation.

---

## 13. Unresolved Decisions Requiring Owner Approval

Tracked in `docs/CURRENT_PROJECT_STATUS.md`:
- **Phase 1:** Exact status colour hex values, typography scale specifics, responsive breakpoints.
- **Phase 2 / 3:** Request Booking slot-hold strategy, Pending booking expiration window, minimum cancellation rules, Super Admin vs. Moderator permission matrix, Supabase Storage limits, relational vs. `jsonb`/label schema choices, data retention/deletion/ML consent flow.
- **Phase 4:** Match verification rules (participant confirmation quorum, confirmation time window, dispute escalation triggers, administrative resolution rules — ADR-007).
- **Phase 8:** Production map tile provider evaluation and selection (ADR-005).

---

## 14. Exact Next Development Task

**Phase 1.1 — Design System & Visual Direction** *(Awaiting explicit project-owner authorization before starting).*

---

## 15. Continuing Development in a New Antigravity Account

Follow `docs/NEW_ACCOUNT_RECOVERY.md`: open `D:\Playfinder_AI`, have the new AI session read `AGENTS.md`, `docs/PROJECT_HANDOVER.md`, and `docs/CURRENT_PROJECT_STATUS.md`, verify the next authorized task (`Phase 1.1`), and await explicit authorization before writing any code.
