# PlayFinder AI — Architecture Decisions

This document records all confirmed and proposed architectural decisions for PlayFinder AI.

**Decision Statuses:**
- **Confirmed** — Approved by the project owner. Must be followed unless explicitly superseded.
- **Proposed** — Recommended but not yet finalized. May change during the relevant phase.
- **Under Review** — Being evaluated. Do not implement until confirmed.
- **Superseded** — Replaced by a newer decision. Preserved for historical context.

---

## Decision Log

### ADR-001: Payment Deferred from MVP

| Field | Value |
|-------|-------|
| **Decision** | Online payment gateway integration is deferred from the MVP. However, the database architecture must be payment-ready with extensible payment-related entities and fields. |
| **Reason** | Reduces MVP complexity while ensuring future payment integration requires minimal schema changes. |
| **Status** | Confirmed |
| **Phase** | Phase 2 (schema design), Phase 4 (no payment implementation) |
| **Update 2026-12-23** | Scoped exception requested by the project owner: a university-project booking/payment demonstration (migration 030, local only, not applied to any hosted project). Default provider is a clearly labelled simulation; a ShurjoPay sandbox provider is optional and unverified against the live sandbox. Production payment processing remains out of scope. |

---

### ADR-002: Two Booking Modes

| Field | Value |
|-------|-------|
| **Decision** | Support two booking modes: (1) Request Booking — owner must approve/reject; (2) Instant Booking — auto-confirmed when a player reserves an available slot. Each facility owner configures the preferred mode per facility. |
| **Reason** | Different facility owners have different operational needs. Some prefer manual control; others prefer automated confirmation. |
| **Status** | Confirmed |
| **Phase** | Phase 2 (schema), Phase 4 (implementation) |

---

### ADR-003: Multiple Facilities per Owner

| Field | Value |
|-------|-------|
| **Decision** | One owner account can manage multiple sports facilities. Each facility maintains independent information, location, pricing, availability, booking calendar, promotions, and analytics. One-to-many relationship between owners and facilities. |
| **Reason** | Reflects real-world scenarios where business owners operate multiple venues. |
| **Status** | Confirmed |
| **Phase** | Phase 2 (schema) |

---

### ADR-004: Hybrid Geographic Data Strategy

| Field | Value |
|-------|-------|
| **Decision** | Use a hybrid approach: verified Bangladesh administrative geographic datasets + OpenStreetMap + manually curated and verified location records. Do not assume OSM contains every commercial sports facility in Bangladesh. |
| **Reason** | No single geographic data source is complete for Bangladesh sports facilities. Multiple sources improve coverage and accuracy. |
| **Status** | Confirmed |
| **Phase** | Phase 2 (schema), Phase 3 (data collection) |

---

### ADR-005: Map Provider — OpenStreetMap + Leaflet + PostGIS

| Field | Value |
|-------|-------|
| **Decision** | Use OpenStreetMap data/ecosystem with Leaflet for client-side map rendering and PostgreSQL with PostGIS for geographic queries. Keep the map integration modular behind an abstraction layer so another map or tile provider can be introduced without rewriting the application. |
| **Reason** | Open-source ecosystem with good Bangladesh coverage and robust PostGIS spatial query capabilities. However, **public OpenStreetMap tile servers (`tile.openstreetmap.org`) are NOT unlimited or guaranteed to be free for production usage** and are subject to strict tile usage policies and rate limits. |
| **Tile Policy & Attribution** | All map displays using OpenStreetMap data must include required OSM attribution (`© OpenStreetMap contributors`). Production deployments must comply with OSM tile usage policies and **evaluate a suitable production tile provider** (e.g., commercial OSM-compatible tile service or self-hosted tile server) before launch. |
| **Status** | Confirmed (Leaflet + PostGIS + modular OSM-compatible approach); **Under Review / Pending** (production tile provider selection prior to Phase 8) |
| **Phase** | Phase 1 (frontend map abstraction), Phase 2 (PostGIS schema), Phase 8 (production tile provider) |

---

### ADR-006: Separate Match and Booking Entities

| Field | Value |
|-------|-------|
| **Decision** | Matches and bookings are separate database entities. A match may optionally be linked to a facility booking through a nullable booking reference (foreign key). Matches can take place at booked facilities or independent playgrounds. |
| **Reason** | Not all matches require a facility booking. Keeping them separate provides flexibility while still allowing linkage when both exist. |
| **Status** | Confirmed |
| **Phase** | Phase 2 (schema) |

---

### ADR-007: Match Completion Requires Verification

| Field | Value |
|-------|-------|
| **Decision** | Match completion requires explicit verification involving organizer confirmation, participant confirmation, and administrative dispute handling. Time-based auto-completion is NOT sufficient. Only verified participants of completed, verified matches can review each other. |
| **Reason** | Prevents fake matches created solely to generate reviews. Ensures review integrity and player reputation quality. |
| **Unresolved Rules (Pending Approval)** | Specific operational rules are not yet finalized and must not be assumed: (1) participant confirmation quorum, (2) confirmation time window, (3) dispute escalation triggers, and (4) administrative resolution rules. These require explicit project-owner approval before Phase 4 implementation. |
| **Status** | Confirmed (verification principle); **Under Review / Pending Approval** (specific confirmation quorum and dispute rules) |
| **Phase** | Phase 4 (implementation — after rule approval) |

---

### ADR-008: i18n from Phase 1

| Field | Value |
|-------|-------|
| **Decision** | The frontend must be i18n-ready from Phase 1. Initial supported languages: Bangla and English. Translation strings must be separated from UI components. |
| **Reason** | Bangladesh is the initial market; Bangla support is essential. Retrofitting i18n is significantly harder than building it in from the start. |
| **Status** | Confirmed |
| **Phase** | Phase 1 |

---

### ADR-009: Selective Real-time Features

| Field | Value |
|-------|-------|
| **Decision** | Selective real-time strategy for MVP: booking status updates (real-time or appropriate refresh), slot availability (polling/refresh), notifications (database-backed in-app), match updates (refresh/polling), match chat (deferred). Supabase Realtime used where it provides meaningful value. |
| **Reason** | Full real-time for every feature adds complexity without proportional benefit in MVP. Selective approach focuses resources on highest-impact real-time needs. |
| **Status** | Confirmed |
| **Phase** | Phase 2 (architecture), Phase 4 (implementation) |

---

### ADR-010: Supabase RLS + Server-side Authorization

| Field | Value |
|-------|-------|
| **Decision** | Supabase Row Level Security and server-side authorization protect sensitive actions. Supported accounts are Player, Turf Owner and Super Admin. |
| **Reason** | Defense-in-depth. RLS prevents unauthorized data access at the database level. Server-side checks add business logic authorization. |
| **Status** | Confirmed |
| **Phase** | Phase 2 |

---

### ADR-011: Owner-Configurable Slot Durations

| Field | Value |
|-------|-------|
| **Decision** | Booking slot durations are owner-configurable per facility. Support common durations (30, 60, 90 minutes) with flexibility for custom durations. |
| **Reason** | Different sports and facilities have different standard time requirements. Owners should control their scheduling granularity. |
| **Status** | Confirmed (preference noted; schema details finalized in Phase 2) |
| **Phase** | Phase 2 (schema), Phase 4 (implementation) |

---

### ADR-012: Owner-Configurable Cancellation Policy

| Field | Value |
|-------|-------|
| **Decision** | Cancellation policy is owner-configurable within platform-defined minimum rules. |
| **Reason** | Owners need flexibility to set policies appropriate for their business while the platform ensures basic fairness. |
| **Status** | Confirmed (preference noted; details finalized in Phase 2) |
| **Phase** | Phase 2 |

---

### ADR-013: Admin Hierarchy — Super Admin + Moderator

| Field | Value |
|-------|-------|
| **Decision** | Start with two admin-level roles: Super Admin (full platform control) and Moderator (content moderation, report handling, limited admin capabilities). |
| **Reason** | Separates platform governance responsibilities. Not all administrative tasks require full system access. |
| **Status** | Superseded by ADR-017 on 2026-12-12 |
| **Phase** | Phase 2 (roles and permissions) |

---

### ADR-014: Flexible Image Upload Design

| Field | Value |
|-------|-------|
| **Decision** | Design flexible image upload interfaces. Final file size and quantity restrictions will be determined during Phase 2 storage configuration. |
| **Reason** | UI flexibility now; storage policy finalized when Supabase Storage is configured. |
| **Status** | Confirmed (UI approach); Proposed (specific limits — Phase 2) |
| **Phase** | Phase 1 (UI), Phase 2 (limits) |

---

### ADR-015: In-App Notifications with Future Extensibility

| Field | Value |
|-------|-------|
| **Decision** | Start with in-app notifications. Architecture must be extensible for future email and push notification channels without significant refactoring. |
| **Reason** | In-app notifications are sufficient for MVP. Multi-channel architecture ensures smooth future expansion. |
| **Status** | Confirmed |
| **Phase** | Phase 2 (architecture), Phase 4 (implementation) |

---

### ADR-016: SEO-Friendly URL Structure

| Field | Value |
|-------|-------|
| **Decision** | Use the agreed URL routing structure with SEO-friendly paths. Facility slugs must be unique. Public profiles use usernames. Protected dashboards use server-side authorization. No duplicate indexable pages for equivalent location filters. SEO-friendly metadata on all public pages. |
| **Reason** | Facility discovery is a core module; good URL structure supports both UX and search engine visibility. |
| **Amendment (Formally Approved 2026-11-27)** | Add dedicated routes for Player Discovery (`/players` — Public, zero private PII), Match Discovery (`/matches` — Public, open/upcoming only), and Match Creation (`/matches/create` — Protected, authenticated players only, `noindex`), plus a tiered privacy & indexing policy for `/matches/[matchId]` (exact venue/meeting instructions and private booking references restricted to confirmed participants OR the authorized match organizer; `Completed`/`Cancelled` matches excluded from discovery and `noindex`). Original 11 confirmed routes remain unchanged. |
| **Status** | Confirmed (original 11 routes + 3 new Player/Match routes + venue privacy & match indexing rules — **formally approved by project owner 2026-11-27**) |
| **Phase** | Phase 1.2 (Application Structure & Navigation) |

See [UI_UX_DESIGN_GUIDELINES.md](./UI_UX_DESIGN_GUIDELINES.md) for the complete route table.

---

### ADR-017: Supported Accounts and Public Registration

| Field | Value |
|-------|-------|
| Decision | Player, Turf Owner and Super Admin are the supported accounts. Guests have anonymous access to public pages. Only Player and Turf Owner can register publicly. Super Admin is provisioned through trusted operations. |
| Authorization | Sign-in resolves the role from the authenticated user’s active database profile. Profile role and account status are protected against self-service edits. Super Admin retains operational oversight. Exact venue details require match organizer or confirmed participant access. |
| Migration | Preserve the applied migration history and use a forward correction. Existing retired-role accounts are suspended, converted to the least-privileged account role and retained alongside their historical records. |
| Status | Confirmed by the owner’s updated role and privacy requirements on 2026-12-12 |

---

### ADR-018: Standing owner authorization for project operations

| Field | Value |
|-------|-------|
| Decision | The project owner may approve and execute scope-bound migrations and project phases. Use the [owner authorization policy](./PLAYFINDER_AI_OWNER_AUTHORIZATION_POLICY.md) for internal concurrence. |
| Evidence | Preserve the approved scope, target, hashes, time window and technical evidence. Record the owner as the approving actor. |
| Status | Confirmed by the project owner on 2026-12-14. Supersedes the internal recurring concurrence rule and the need for checkpoint-specific exceptions. |
