# PlayFinder AI — Backend & API Contracts (Codex Coordination)

> **Date:** 2026-12-12  
> **Purpose:** Authoritative interface reference for parallel backend/Supabase implementation by Codex.

---

## 1. Backward-Compatible Contract Additions (`src/lib/data/contracts/`)

| File | Additions | Compatibility |
|---|---|---|
| `enums.ts` | `GroundType` (`"indoor_turf" \| "outdoor_turf"`), `PlayingStyle`, extended `MatchStatus` (`"Draft" \| "Recruiting" \| "Ready" \| "Confirmed" \| "Ongoing"` alongside `"Open" \| "Full" \| "In Progress" \| "Completed" \| "Verified" \| "Cancelled" \| "Disputed"`). | 100% additive |
| `facility.ts` | `groundType?: GroundType`, `reviews?: FacilityReview[]`, `cancellationPolicySummary?: string`, `CreateBookingPayload`, `BookingRecord` (with `paymentStatus: "not_required_mvp"`). | 100% additive |
| `player.ts` | `playingStyle`, `experienceYears`, `availabilityWindows`, `reliabilityScore`, `xpPoints`, `xpTier` on `PlayerSummary` / `PlayerProfileData`. Zero private PII fields. | 100% additive |
| `match.ts` | `title`, `positionRequirements`, `hasLinkedBooking`, `linkedBooking` (read-only metadata from booking as source of truth), `status?: "Draft" \| "Open" \| "Recruiting"`, `invitedUsernames`. | 100% additive |
| `ai.ts` | `PlayerSynergyFeatureVector` (strictly 10 anonymized features), `PlayerSynergyScoreResponse` (`compatibilityScore`, `modelVersion`, `source`, `disclaimer`). | New module |

---

## 2. Next.js Server API Routes (`src/app/api/`)

| Endpoint | Method | Purpose & Security Boundary |
|---|---|---|
| `/api/ai/synergy` | `POST` | Validates 10-feature payload, rejects PII keys (`name`, `email`, `phone`, `address`), calls `PLAYER_SYNERGY_API_URL/predict` with optional `X-API-Key`, falls back to deterministic rule scorer when offline. |
| `/api/maps/places` | `GET` | Places API (New) `places:searchText` using server-only `GOOGLE_MAPS_SERVER_API_KEY`, strict field mask, duplicate check vs PlayFinder facilities. |
| `/api/maps/routes` | `POST` | Google Routes API `computeRoutes` using `GOOGLE_MAPS_SERVER_API_KEY` + OSRM fallback when server key is absent. |
| `/api/maps/geocode` | `GET` | Google Geocoding API address ↔ coordinates lookup with input validation. |

---

## 3. Supabase Schema & RLS Migrations (`supabase/migrations/`)

- `001_initial_schema.sql`: Complete PostgreSQL + PostGIS schema covering `roles`, `permissions`, `profiles`, `player_profiles`, `player_sport_positions`, `owners`, `facilities`, `facility_images`, `sports`, `amenities`, `facility_slot_configs`, `facility_blocked_slots`, `bookings` (with `EXCLUDE USING gist` double-booking prevention + historical price snapshot + nullable deferred payment columns), `matches` (nullable `booking_id`), `match_members`, `match_invitations`, `notifications`, `reviews`, `post_match_ai_feedback`, `promotions_events`, `misconduct_reports`, and `audit_logs`.
- `002_rls_policies.sql` and `003_security_rls_fixes.sql` are historical migrations. Keep the recorded order and apply forward corrections.
- `004_supported_roles_and_account_security.sql` provisions signup profiles, enforces the supported roles and tightens match, booking and facility authorization.
- `005_contact_requests.sql` adds the contact submission RPC and Super Admin inbox policy.
- `006_public_facility_catalog.sql` exposes active and under-construction facilities through a security-invoker view. When Supabase is configured, the public catalog does not merge fixture listings.
- `007_published_booking_slots.sql` gives actual time intervals to existing duration/price configurations. Public slot status omits booking identities. The reservation RPC takes price and duration from the configured slot and relies on the existing confirmed-booking exclusion constraint. Different players can submit requests as permitted by the existing confirmed-only constraint. A pending-slot hold period and expiration policy still require a decision.

Apply migrations using an authorized staging database connection and compare the target migration history first. For app sessions, set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. The new actions use the request’s authenticated client and do not require a service-role key. Set the production Site URL and use a confirmation email link such as `{{ .SiteURL }}/bn/auth/confirm?token_hash={{ .TokenHash }}` in Supabase Auth. Provision Super Admin in the trusted Supabase environment, associate its Auth user ID with a `public.profiles` row using `role_key='super_admin'`, and protect access to that account.

For staging password recovery, configure the Supabase Auth **Reset password** email template to include the one-time code using `{{ .Token }}`. The localized Login page sends the request, verifies a six-digit recovery code, and updates the password through a short-lived Auth client that does not use browser session cookies. Users enter all credentials and codes directly in the app. Verify delivery to the approved acceptance inboxes before claiming email recovery is ready. [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates)

---

## 4. Python Inference Service (`services/player_synergy_ai/`)

- `main.py`: FastAPI inference server exposing `GET /health` and `POST /predict` loading `artifacts/player_synergy_model.joblib` (`player-synergy-rf-prototype-1.0.0`).
- `extra="forbid"` rejects any uncontracted or PII fields.
- Output is strictly labeled **Compatibility Score** (`0..100`), never a calibrated probability.
