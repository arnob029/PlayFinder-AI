# PlayFinder AI remaining-work checklist

Initial audit recorded on 2026-12-12 from the existing workspace at `D:\Playfinder_AI`. The prior integration report documents a prototype. The repository contains existing uncommitted implementation work, which is the baseline for this checklist.

| Area | Existing implementation to preserve | Remaining work found in the initial audit |
|---|---|---|
| Roles and auth | Player, Turf Owner and Super Admin dashboards, registration options and localized navigation | Remove role switching and the fourth role from runtime code. Replace role-selected mock login with account-derived Supabase auth, enforce registration roles, verify unique identities and protect dashboard entry points. |
| Homepage and contact | Hero, discovery links, recommendations, how-it-works and about sections, localized contact form | Add Basketball to the home categories. The contact form only changes local state. Connect submission to a persistent admin inbox. Compare imagery, card sizes and layout when references arrive. |
| Discover | 8 divisions, 64 districts, local-area text search, amenity/rating filters, pending listing exclusion | Gate the count on an active search, use a price range, coordinate dependent location filters, keep four sport categories consistent, and verify the empty state. |
| Results and maps | Result cards, selected markers, routing, Google API handlers and Leaflet/list fallback | Provide Google Maps Directions links while retaining current routing. Verify Google APIs and key restrictions in a configured environment. |
| Facility and booking | Slug pages, pending route 404 guard, availability controls and booking previews | Verify images and sport-specific fallback coverage. Use durable booking and slot data and preserve overlap protection. Payment-ready fields exist. Live checkout needs merchant setup. |
| Players and AI | Sport-specific positions, skill, location, discovery filters, recommendation route, model artifact, synthetic evaluation metadata and deterministic fallback | Verify profile persistence and ratings. Training source and repeatable pipeline are absent from the workspace. Implement a consented, validated feedback workflow before any real-data retraining. |
| Matches and events | Existing match creation, invitations, rosters, bookings integration, rating eligibility and tiered presentation | Verify capacity and invitation state with durable storage. Improve relevance ordering. Event enrollment and lifecycle operations need implementation. Protect private venue data at the database and route boundaries. |
| Dashboards | Player, Owner and Super Admin prototype screens with bookings, verification, promotions and reporting sections | Make operations durable. Check timetable and pricing edits, booking history, support, administrative review operations, event status/enrollment, contact inbox and audit coverage. |
| Profile and settings | Player sports preferences and privacy controls | Connect personal and verified account updates, secure password changes, profile photo, history, messages and logout to authenticated accounts. |
| Database | Supabase helpers and migrations 001–003, exclusion constraint and security remediation | Add forward-only corrections for role constraints and policies. Audit profile status, facility verification, private match columns, booking snapshots and payment fields, helper privileges and pending migration state. No authorized database connection is configured here. |
| UI references and verification | Localized routes, responsive component scaffolding and existing regression tests | Reference images are pending. The installed package entry points fail to resolve. Restore dependency links, then rerun tests, lint, types, build, route probes, role/workflow checks and responsive checks. |

The package executables for Vitest, ESLint and TypeScript initially exited 1 with missing modules. Calling the packages inside the existing pnpm store also failed due to unresolved transitive dependencies. The previous verification report is referenced by the status document but is absent from the folder and delivery ZIP. The integration report and backend contracts are present.

Implement incrementally, starting with navigation, role authorization and the forward migration. Keep the framework integrations, public discovery routes, regression coverage and existing delivery ZIP intact.

## Remediation progress

- [x] Baseline source, migration history, documentation and toolchain audited.
- [x] Public role switcher and former runtime account role removed. Three-role database correction, separate administrator provisioning and account-based sign-in added.
- [x] Public catalog, search-count gating, four-sport parity, price range, dependent location filters and map directions implemented.
- [x] Contact submission and Super Admin inbox connected to an RLS-protected table.
- [x] Published slots, owner publishing and updates, durable reservation, account booking lists and status actions implemented.
- [x] Name, private phone, verified email change and password reauthentication added to connected Player and Owner settings.
- [x] Upcoming match ordering and sport-specific shared-position AI behavior corrected.
- [x] Local SQL, fixture regression tests, build and route checks documented in the verification report.
- [ ] Verify deployed Supabase migrations, PostgREST relationships, RLS and authenticated workflows on the existing staging project. Test valid signup, duplicate emails, session refresh, login routing, email change, role isolation, simultaneous reservations and actual contact submissions there.
- [ ] Connect player discovery, profiles, verified reviews, ratings, match history, messages and notifications to persistent data. Add profile photo storage and account recovery. Complete owner facility and promotion persistence, verification queues and administrative user/report/audit workflows.
- [ ] Connect match creation, invitations, responses, capacity and verified history to transactional backend workflows. Connect confirmed live bookings to matches and complete events, enrollment and status management.
- [ ] Validate consented verified feedback for future training and make the training/evaluation pipeline repeatable. Verify FastAPI deployment and preserve the rule fallback.
- [ ] Verify Google API keys and production routing. Set up approved merchant accounts and payment integration.
- [ ] Compare design references once supplied, including sports imagery, facility fallbacks, and responsive targets.
