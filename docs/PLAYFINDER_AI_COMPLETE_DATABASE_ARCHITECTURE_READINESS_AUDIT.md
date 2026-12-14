# PlayFinder AI — Complete database architecture and readiness audit

## 1. Executive summary

**GO for architecture review. NO-GO for staging initialization or production release.** The ordered 001–012 chain is a viable foundation for the catalog, Owner facility management, booking, Player directory and core Match participation. Keep that history intact. Fill remaining gaps in separately reviewed forward migrations and application slices, starting with verified staging activation of the already approved scope.

Static inspection found **28 application tables, all with RLS enabled**, **41 final policy definitions**, **31 named routines**, **three views**, **three explicit standalone indexes**, and **seven triggers**. Primary keys, unique constraints, and the booking exclusion constraint create additional indexes. Twelve repository SQL files matched their approved fingerprints. The source provides no dedicated event enrollment, favorites, facility review, Storage policy, or AI registry migration. Several other modules have tables and fixture UI but lack an approved connected contract.

This audit covers registered routes and the working-tree contracts, services, mock store, Supabase SQL, test files, model files and planning documents. An implemented feature means a connected path exists in source. Prior disposable tests provide scoped evidence. Hosted behavior and deployment identity were outside this audit. The already-completed dashboard preservation inventory should be reused and reconciled against its target and timestamp. [Architecture decisions](ARCHITECTURE_DECISIONS.md) · [Product requirements](PRODUCT_REQUIREMENTS.md) · [Database planning](DATABASE_PLANNING.md) · [Phase 2G-G recovery evidence](PLAYFINDER_AI_PHASE_2G_G_DISPOSABLE_RECOVERY_REHEARSAL_REPORT.md)

## 2. Existing database inventory and dependency order

The database is Supabase-managed PostgreSQL. `auth.users` is the account identity source. The application owns the relations in `public` and its restricted helpers and views in `app_private`. Storage, Auth, platform jobs, API exposure and migration history remain operational dependencies. Appendix A includes exact table declarations, constraints and relations, plus the later ALTERs. Appendix B covers final policies, routines, views and grants. Appendix C pins the inputs.

| Step | Dependency and result |
|---|---|
| 001 | Requires managed `auth.users`, extension install/usage privileges and extension resolution for `pgcrypto`, PostGIS and `btree_gist`. Creates the 25 base relations, including GiST spatial indexing and the confirmed-booking exclusion constraint. |
| 002–003 | Enables RLS across the initial tables, replaces recursive Match policies/helpers, introduces `match_private_details` and backfills historical Tier 3 content. Adds the booking transition trigger and RLS to lookup/junction tables. Direct historical grants and role behavior at these intermediate prefixes differ from the final chain. |
| 004 | Seeds supported roles, retires Moderator with account conversion and suspension where applicable, renames report assignment, adds managed Auth signup trigger, revises RLS and adds identity, verification and payment protections. |
| 005–006 | Adds the contact intake relation/RPC and sender-time index. Creates the public facility catalog invoker view over the existing facility and taxonomy relations. |
| 007 | Adds the composite configuration identity and actual published slot relation. Provides list, save and reserve operations that use existing facilities, blocks, price configurations and bookings. |
| 008 | Adds `app_private`, revokes historical browser table and column privileges, and grants narrow projections and operations. Replaces the catalog projection and Match Tier 3 behavior. Introduces scoped reservation summary, owner slots, participant summary and legacy Player list. Application cutover must use the compatible post-008 contract. |
| 009 | Adds active-Super-Admin commands for facility, account, report and promotion decisions. A successful mutation and its audit row share a transaction. |
| 010 | Seeds core sport and amenity labels and adds actor-scoped Owner facility read/write routines using existing relations. No facility rows are seeded. |
| 011 | Adds the internal Player projection and canonical district helper, public Player keyset search and direct lookup, and authenticated Match create, join, leave, organizer queue and confirmation. Requires 008 authorization helpers and existing 001/003/004 relations and functions. |
| 012 | Replaces the legacy Player list with the same confirmed-email policy as 011. Preserves the RPC signature, output, ordering, limits and grants. Requires the 008 RPC and its owner's effective read access to managed Auth. |

## 3. Application routes and module inventory

The actual App Router tree contains the root locale negotiation route and EN/BN versions of Home, About, Discover, Discover location detail, facility detail, Players, Player detail, Matches, Match detail, Match creation, dashboard, Owner dashboard, Super Admin dashboard, Login, Register and Auth confirmation. Booking and settings are embedded in facility and dashboard routes. Contact is a Home action. There are four provider routes under `src/app/api`: `ai/synergy`, `maps/geocode`, `maps/places`, `maps/routes`. There are no standalone registered Events, booking index, account, notification inbox, or Moderator routes in the inspected tree. Fixture providers and services implement additional interface behavior only. [Route diagnosis](PLAYFINDER_AI_PHASE_2F_FULL_FRONTEND_DIAGNOSIS_REPORT.md) · [Contracts](BACKEND_CONTRACTS.md)

## 4–5. Feature status and frontend-to-database mapping

| Module and contract / entry point | Connected database path and privilege | Status and remaining dependency |
|---|---|---|
| Auth, profiles and settings · `src/lib/auth/{actions,account-session,profile-actions}.ts`, `src/app/[locale]/auth/confirm/route.ts` | Supabase Auth sign-up, confirmation, sign-in and session. 004 trigger provisions `profiles` then `player_profiles` or `owners`. 008 permits narrow self-profile reads and display name/phone updates, gated by active profile. | **Implemented core.** Email delivery, hosted sign-up/redirect/refresh, staff provisioning, recovery UI, retention/deletion and richer settings remain. Password recovery currently shows a notice. Guest is anonymous. |
| Player discovery/profile · `contracts/player.ts`, `connected-players.ts`, `ConnectedPlayers.tsx` | 011 `search_community_players` and `get_community_player` for anon/authenticated. Private view uses profile, Auth confirmation, sport positions/taxonomy and canonical district. 012 aligns legacy `list_public_players`. | **Implemented public reads and filters.** Preferred sports are derived from sport assignments. Connected editing for preferences, positions, availability and consent is missing. Profile history and reviews stay gated. |
| Home/Discover/turf detail · `contracts/facility.ts`, `public-facilities.ts`, `FacilityDetailsPageContent.tsx` | 006/008 `facility_catalog` invoker view and narrowly granted source columns. Reads public active/under-construction records, coordinates, verified business-contact fields, images, sports, amenities and configured prices. | **Implemented catalog path.** Historical staging catalog is absent. Real facility inventory and provenance, durable favorites, connected reviews/ratings and resilient dependency failure handling remain. |
| Owner facilities and verification · `contracts/owner-facility.ts`, `owner-facilities.ts`, `owner-facility-actions.ts`, `FacilityReviewPanel.tsx` | 010 Owner list/save RPCs use trusted owner identity. 009 `admin_apply_operation` publishes/suspends with audit. 008 read policies restrict the pending facility queue. | **Implemented basic workflow.** Media, independent verification of edits to already public listings, review history, broader ownership/transfer lifecycle and connected browser acceptance remain. |
| Availability and reservations · `FacilityDetailsPageContent.tsx`, `booking-actions.ts`, `account-bookings.ts`, `PublishedSlotsPanel.tsx` | 007 lists effective slots, saves Owner slots and reserves transactionally. 008 uses `reserve_published_slot_summary`, scoped `bookings` reads and status-only UPDATE. Slot blocks, price snapshot and confirmed overlap constraints remain server-side. | **Implemented core.** Full expiry, blocked-slot editing, reconfiguration after requests, cross-role pending arbitration, richer booking actions and operational audit need acceptance. Payments are paused. |
| Owner dashboard · `src/app/[locale]/owner/dashboard/page.tsx`, `ConnectedDashboard.tsx` | Owner facilities, own published slots and scoped booking reads with nested facility display fields. Actions share the Owner and booking services. | **Partial.** Connected booking/facility panels exist. Analytics, notification inbox, promotions and event participation runs are outside the connected dashboard. |
| Matches · `contracts/match.ts`, `connected-matches.ts`, `community-match-actions.ts` | 008 coarse `matches` columns and scoped Tier 2/Tier 3 RPCs. 011 create, join/leave/confirm and organizer request queue. `match_private_details` holds venue and meeting instructions. | **Implemented listing, creation and core participation.** Invite/update/cancel, roster/team and booking links, completion/verification/disputes and review eligibility integration remain. Concurrent and authenticated browser acceptance remains. |
| Events and offers · `AdminDashboardContent.tsx`, `OwnerDashboardContent.tsx`, `PlatformStoreContext.tsx`, Product Requirements Module J | Existing `promotions_events` represents facility-associated offers, announcements and events. 009 has staff status operation, with no connected owner/event publishing surface. No enrollment relation or linked attendee state. | **Partial schema, fixture workflows.** Reuse the event row and add enrollment only after entitlement, capacity, cancellation and privacy rules are approved. No event UI currently requires a dedicated route or duplicate event table. |
| Notifications · `contracts/dashboard.ts`, `GlobalHeader.tsx`, `PlatformStoreContext.tsx` | `notifications` already has recipient, entity reference, status and timestamps. 008 removes the old broad recipient policy and direct grants. | **Fixture only.** Define server-generated notifications, recipient list/read/mark/dismiss semantics, deduplication and retention. Realtime, email and push are separate delivery decisions. |
| Admin / Moderator · `src/app/[locale]/admin/dashboard/page.tsx`, `admin-operations.ts`, `facility-review-actions.ts` | Direct scoped pending facility, contact and booking list reads. 009 authorizes audited staff commands and grants scoped read of `audit_logs`. | **Partial Super Admin.** Facility action wired, database primitives for some account/report/promotion decisions exist. Full management queues, action coverage and browser acceptance remain. ADR-017 retires Moderator. |
| Contact/support · `src/app/[locale]/contact-actions.ts`, `ContactRequestsPanel.tsx` | 005 public `submit_contact_request` validates/bounds and rate-limits by normalized email. 008 limits access to active Super Admin through narrow SELECT. | **Implemented intake and staff inbox.** No authenticated sender verification, workflow state, response history, or retention job. Add ticket capabilities only if support scope demands them. |
| Reviews and ratings · `contracts/{facility,player,match}.ts`, facility details and mock Match review | `reviews` models verified-match peer reviews with five 1–5 scores and duplicate/self-review constraints. `post_match_ai_feedback` serves a different consented-feedback purpose. There is no facility-review relation, and 008 supplies no browser access to peer reviews. | **Partial schema, fixture UI.** Approve match verification then expose eligible peer review submission and approved aggregates. Facility review subject/eligibility is separate. |
| Maps and location · `FacilityMap.tsx`, `bangladesh-locations.ts`, three maps API routes | PostGIS facility point and GiST index, administrative text and source-provided taxonomy. Provider geocode/places/routes fetches do not write the database. 011 canonicalizes public district. | **Implemented display/provider contracts.** Govern provenance, normalized ID strategy and server-side bounds/radius queries if measured need warrants. No map-provider or route-cache table is required. |
| AI · `contracts/ai.ts`, `features.ts`, `api/ai/synergy`, `services/player_synergy_ai/main.py` | Next.js sends a validated 10-feature vector to FastAPI or returns a labeled rule fallback. Existing Player feature fields and feedback table are possible vetted data sources. Calls write no database rows. | **Prototype inference and fixture UI.** Connected pairing, approved data preparation, registry/history and training workflow remain. See section 10. |
| Uploads and Storage · `ImageUploadField.tsx`, `OwnerFacilitiesPanel.tsx`, `facility_images`, profile avatar reference | Local object-URL preview. Catalog consumes HTTPS image paths subject to facility/image visibility. No Storage SDK CRUD, bucket/policy migrations or upload finalization in current source. | **Preview only.** Policies and upload/validation/publication lifecycle must precede actual user media. |

## 6. Required relations and reuse decisions

1. **Keep the existing relational core.** Auth identity maps 1:1 to profiles. Owner profiles own facilities, which own images, taxonomy joins, price options, published slots and blocks. Bookings link facility and Player. Matches link organizer and sport, and private details and members hang off the Match. The nullable Match–booking link is available when eligibility and privacy are approved. Preserve FK delete and retention semantics when importing or correcting data.
2. **Use existing tables for Player editing, booking, notifications, support intake, peer reviews, moderation, and event publication.** Add narrow operations first. Do not add single-purpose tables for Home/Discover feeds, ratings caches, map provider responses, dashboard aggregates or preference fields already represented by existing objects. Assess independently stored sport preferences only if product requires a selected sport without any position assignment.
3. **Add a user–facility favorites junction only when durable favorites are approved.** Composite key or unique user/facility pair, safe self-only membership operations and RLS. Use existing identities and catalog visibility. An optional created timestamp supports ordering.
4. **Add event enrollments only for approved participation.** Reference the existing event record and Player profile. Enforce eligibility for the `event` subtype, one active enrollment per actor/event, capacity, applicable event windows, and organizer visibility. Lock the event for enrollment and cancellation. An event subtype can extend scheduling fields if independently needed. Offers and announcements keep the existing publication contract.
5. **Add facility-specific review storage only after defining eligibility.** Link existing facility and reviewer, and link a qualifying booking only if that is the approved proof of attendance. Reuse moderation patterns. Peer `reviews` stays subject to verified-match rules. Compute aggregates from eligible published reviews.
6. **Defer new history, analytics, media-lifecycle and ML relations until a verified workflow needs them.** Media metadata can extend `facility_images` or use a small shared intent registry if multiple media domains need one. Support assignment and status can extend `contact_requests` under an approved support workflow. Model/version/prediction and consent history are conditional design choices described below.

## 7. Required functions, indexes, triggers and views

- Retain 006/008’s invoker catalog, private Owner/Player projections, existing approved booking and Match APIs, and staff command. Future commands should enforce validated inputs, authenticated actor, target scope, state transitions, idempotency and atomic audit or notification effects where required. Keep raw protected relations closed when enabling new use cases.
- For the next product phases, scope self Player preference and consent operations, authenticated booking transition/availability commands as required, event publish/enroll/leave, recipient inbox operations, verified Match completion and review submission, and media finalization. Use public projections for approved event and review displays. Keep exact locations and identity data out of public reporting.
- Evaluate query plans on representative data before indexing. Candidates include bookings by Player and by facility/time, blocks by facility/range, Match discovery by public state/time and organizer queues by membership/status, notifications by recipient/status/time, reports by status/time, contact and facility-review queues, and lookup FK paths as workload warrants. `profiles.username` already has a unique index, but `COLLATE "C"` keyset access and substring/lateral filters need an EXPLAIN check. Any new indexes must include measured target queries, rollout cost and checks for equivalent indexes.
- Existing triggers are integrity boundaries. Add narrowly justified enforcement only where a rule must cover all writers. For concurrency, reuse the same resource lock across any new writer paths and treat uniqueness or an exclusion constraint as final enforcement where applicable. Avoid per-action triggers that duplicate RPC state machines or automatically generate training data.

## 8. RLS and permissions architecture

| Actor | Effective source contract and required boundary |
|---|---|
| Anonymous | Public catalog via invoker view, selected safe source columns, taxonomy, coarse upcoming Matches and confirmed-email Player projections. Can invoke bookable-slot lookup and contact intake. No browser access to Auth tables, Player raw profile tables, Match private rows, contact rows or audit. |
| Active Player | Public surfaces, self-profile subset, scoped booking reads/cancellation, authenticated Match tier summaries, guarded create/participate, and Tier 3 only when organizer or confirmed member. Call role is determined by authenticated identity and active profile. |
| Active Owner | Public surfaces and own facility/slot operations with scoped booking reads/status transitions. No access to another Owner’s pending resources or private Match details. Public business contact visibility follows publication and owner consent policy. |
| Active Super Admin | Staff-only facility/contact/booking views and audited approved operations. Privileged staff do not inherit Tier 3 venue entitlement. Account provisioning and roles remain trusted operations. |
| Worker, migration or service principal | Service-to-service tasks need separately scoped permissions, no browser key path, inventory of inherited/default grants, safe `SECURITY DEFINER` paths and reviewed owners. Elevated roles remain inside operational boundaries even when application RLS is enabled. |

008 removes both table-level and per-column inherited historical surface through explicit revocations for the main API roles. Schema and object exposure still depend on effective memberships, platform defaults, configured exposed schemas and ownership. The `app_private.active_role` policy helper can have granted execution for RLS evaluation without exposing the schema. Audit records are protected from normal API mutation. Legal/operational immutability for privileged users requires separate controls and retention decisions.

## 9. Storage architecture

- **Existing:** `facility_images` has facility FK, path and order. The public view only surfaces images for eligible facilities and filters known signed/authenticated Supabase URL paths. The UI does local previews. Runtime bucket settings and object counts are outside this inspection. HTTPS filtering alone does not prove provenance, content classification, ownership or revocability.
- **Private intake:** Use approved private buckets or a private prefix policy for draft facility media, avatar originals and moderation evidence. Bind keys to server-issued upload intents with actor and target validation. Moderation evidence has a stricter audience than publication media. Never put credentials, signed access URLs or private objects into a public projection.
- **Publication:** Validate content signature, MIME, size, dimensions, allowed count and filenames before finalizing. Strip identifying image metadata where applicable. Publish only approved derivatives through reviewed public access or a serving URL whose exposure can be revoked. Persist an object key, ordering and publication status as needed. Reconcile objects and rows, allow idempotent finalization, and plan removal and orphan cleanup.
- **Policy and preservation:** Test `storage.objects` SELECT/INSERT/UPDATE/DELETE under anon, two Owners, Player and staff, including cross-facility access, draft paths and suspended listings. Keep signed/private URLs and evidence inaccessible to unapproved roles. Inventory object bytes separately from database metadata and prove recovery for both. [Storage design](SUPABASE_DATABASE_ARCHITECTURE.md)

## 10. AI and ML database readiness

| Area | Evidence and readiness |
|---|---|
| Model artifact | Supplied file `services/player_synergy_ai/artifacts/player_synergy_model.joblib`, SHA-256 `c31ae66e2462ea657f64ecf3c4c551fc8d334d779a3ac84f59269b3b780f31ff`. Adjacent `training_metadata.json` SHA-256 `39a1ed96995af0bc34c1364a8e5460f6b37bada7309d385694b8a3ce9769c5fc`. Metadata identifies `player-synergy-rf-prototype-1.0.0` and scikit-learn Random Forest. Prior audit recorded a 350-tree model with one-hot categorical preprocessing and numerical median imputation. The artifact was hashed here without deserializing it. |
| Dataset and preparation | Metadata reports 12,000 synthetic examples, 9,600 train / 2,400 test, seed 20261211 and target `compatible_label`. Its reported accuracy, F1 and ROC AUC (0.7562, 0.7029, 0.834) measure generated labels. No raw dataset, generator/training script or reproducible split/provenance package was found in the inspected repository. The Bangladesh geography reference is for location, not training labels. |
| Feature contract and inference | `src/lib/data/contracts/ai.ts`, `src/lib/ai/features.ts` and `main.py` define sport, position/style pairs, skill and experience gaps, availability overlap, coarse distance, shared match count, prior teamwork and average reliability. Metadata fixes estimator column order. Verified earlier outcomes and missing-value policy matter for live inputs. Prototype sport coverage is football, cricket and badminton. Basketball or broader taxonomy support needs its own validated feature/model version. |
| FastAPI and Next.js | Python loads the trusted packaged artifact and exposes `/health` and `/predict`. Next.js validates the vector, uses server-only remote credentials, checks HTTP response shape, blocks redirects, times out and provides separately labeled rule fallback. The scoring UI consumes fixture-derived vectors. No current connected feature vector builder or persistence path was found. The prototype does not measure a calibrated probability. |
| Model metadata and predictions | Source and version are returned today without DB persistence. Approved internal history could use a restricted model-version registry and predictions referencing model version, validated feature-schema/version, source (including fallback), time and retention. Use a registry or private artifact store for bytes and approved evaluation reports. Persist feature snapshots only if necessary and consented, with re-identification risk addressed. |
| Feedback and retraining | Reuse `post_match_ai_feedback` for verified-match feedback when an authorized write path and consent purpose exist. Keep public reviews separate. Profile consent and feedback checkbox are not an export pipeline. Build consent provenance/withdrawal and a controlled export before live training. Real versus synthetic artifacts and results require distinct provenance. No scheduled retraining, promotion gate, or deployment rollback workflow is implemented. |

After a training package is supplied, inspect its license and source manifest, synthetic label generator or observed outcome definition, feature schema/version, exact split and leakage controls, preprocessing/training script, dependencies, reproducibility and real validation. Pin the trusted load environment before deployment. Keep public model ingress subject to a documented auth/quotas policy. [AI strategy](AI_ML_STRATEGY.md) · [Dataset plan](DATASET_COLLECTION_PLAN.md) · [Prior model verification](PLAYFINDER_AI_FULL_PROJECT_COMPLETION_AUDIT.md)

## 11–13. Missing components, duplicate structures and migration risks

Priorities are **P0** for release gates, **P1** for the next approved connected pilot and **P2** for later product or operational scope. Each finding includes the condition to verify before marking it resolved.

| ID and problem | Evidence and root cause | Impact | Recommended fix and verification |
|---|---|---|---|
| G01 **P0** — Staging baseline and artifact are unapproved for execution | Dated dashboard evidence in `docs/SUPABASE_PHASE_1_5_STAGING_READ_ONLY_DISCOVERY_REPORT.md` shows absent public application schema/ledger. `git ls-files -- supabase/migrations` found no tracked paths. Confirmed historical state and local provenance issue. Current hosted state unknown. | Home/Discover/facility catalog unavailable on the last verified target, and a base-commit checkout cannot reproduce the candidate. | Reuse scoped dashboard inventory, refresh the target and stale fields, and approve the exact 001–012 hashes, pinned CLI and compatible build digest. Verify environment identity, checksum membership and object/ledger baseline independently. |
| G02 **P0** — Intermediate ACLs and extension placement | 001–003, 006 and 007 precede 008’s revocations and invoker view hardening. Source confirms extension dependency, broader historical privileges, managed Auth and event-trigger assumptions. Actual hosted defaults remain unknown. | Early publication could surface sensitive columns; extension/operator resolution or permissions can halt migration. | Close all access and writers before 001. Preflight Auth and migration owner, extension schema/version/visibility and UUID GiST, actual grants/event triggers and effective API schema list. Check each prefix and negative role probes before reopening. |
| G03 **P0** — Object/ledger split after interruption | Phase 2G-G logs and report confirm 011 objects committed while ledger remained 010. 012 rolled back on the tested CLI/ledger cancellation. Prior 010 split is independently known. | Retrying can collide with committed objects and produce unclear state. | Freeze, preserve logs and compare ledger plus catalog. Use approved restoration or separately reviewed forward recovery. Repeat only after known baseline and explicit approval. Verify clean chain and repeat-run with the pinned CLI. |
| G04 **P1** — Role and Auth lifecycle gaps | 004 provisioning and ADR-017, `src/lib/auth/account-session.ts`, `src/components/auth/LoginPageContent.tsx`. Confirmed supported-role change and missing connected password reset. Hosted deliverability and provisioning policy unknown. | Legacy role claims and Auth lifecycle may leave inactive or unprovisioned accounts. | Keep supported roles only, maintain trusted staff onboarding, package recovery and account retention rules. Test callback, refresh, reset, role escalation, disabled accounts, signup without confirmation and managed provider settings. |
| G05 **P1** — Public Player fields intentionally narrower than fixture contracts | `contracts/player.ts`, 008 privilege revokes, 011 projection, 012 filter. Confirmed no connected preference/history editor. Canonical district and sports-position projection are by design. | Fixture parity gaps and incorrect assumptions about location/availability exposure. | Approve owner-scoped editing and use canonical existing taxonomy. Verify cross-user denial, confirmation/suspension parity across all three RPCs, position validity and past-100 pagination. |
| G06 **P1** — Home and catalog resilience and real data | `public-facilities.ts` throws on catalog failures; same dependency used by Home, Discover and detail. Connected fixture substitution is deliberately disallowed. No verified facility dataset established by this pass. | Empty and missing/unavailable catalog need different UX. Whole-catalog pagination gets expensive with growth. | Restore catalog first with approved data intake, add scoped failure and bounded filter queries when measured. Verify empty-success versus outage in EN/BN, visibility by status and labeled real/synthetic provenance. |
| G07 **P1** — Published listing edits and verification drift | 010 `save_owned_facility` inserts pending rows, then updates existing business/location/taxonomy fields without resetting state. 009 changes status and audit records decisions. Confirmed code behavior; re-review policy requires product decision. | A published facility can show material edits before separate staff approval. | Define which changes require moderated revision while preserving the current published snapshot, and restrict external photo/contact release. Test two Owners, pending listing isolation, edit/review transitions and audit attribution. |
| G08 **P1** — Booking arbitration, availability time and price mismatch | 001 `no_overlapping_confirmed_bookings` excludes only Confirmed; 007 allows overlapping Pending requests from different actors, checks same-player Pending, snapshots price and does not store a published-slot FK. 008 status update and 003 triggers protect confirmed overlap and old booking snapshot. 007 future slots can be edited independently; 008 catalog advertises active configured durations rather than proof of future published slots. Confirmed behavior; intended competing-request product rule needs approval. | Request/scheduling and displayed-price surprises, expiry and retry edge cases. | Specify pending arbitration, blocked-window locking and whether recovery of the original published slot is needed; preserve immutable price. Test concurrent instant/reserve/approve, overlap across different durations, cancellation/rebooking, time zone and slot edits after a booking. |
| G09 **P1** — Match capacity and lifecycle coverage | 011 `change_community_participation` row lock under current API path and tests in `supabase/tests/connected_community.sql`. Native sequential, signed-token Player regression and recovery evidence exist, but authenticated Match browser and concurrent capacity acceptance are open. 001 supports many statuses and invitations that 011 does not advance. | Product may show roster/confirmation capabilities beyond approved connected behavior. Privileged writers can violate assumptions if added carelessly. | Verify real concurrent final-slot and leave races and wait-across-kickoff. Approve operational bounds/queue pagination. Add separately reviewed invitation, booking link, lifecycle and verified review operations. |
| G10 **P1** — Duplicate legacy/private Match fields and venue privacy | 001 legacy venue, instructions and booking columns; 003 private backfill; 008 `get_match_tier3_details` uses private row first and legacy only where no private row exists. 011 writes the private relation. Confirmed intentional compatibility. | Dual-location ingestion could cause stale disclosures. | Use private details as canonical going forward. Compare all legacy/private rows before any retirement, retain compatibility with supported callers. Probe guest, unrelated, invited/joined, Confirmed, Left, organizer, Owner and staff with both old and new records. |
| G11 **P1** — Admin and moderation incomplete | 009 `admin_apply_operation` supports four operations, no booking status branch or role provisioning. Current connected Admin UI displays bookings, pending facilities, contact, and a facility action. ADR-017 supersedes former Moderator scope. | Fixture dashboards imply more than authenticated operational flows provide. | Implement owner-approved staff actions incrementally with read projections and audit. Verify direct-deny and scope/attribution for active staff, suspension and audit rollback. No separate Moderator role is required. |
| G12 **P1** — Contact sender type is self-reported and intake abuse limits are narrow | 005 validates submitted type and rate-limits normalized email; `contact-actions.ts` passes submitted classification. Confirmed type is not trusted account identity. | Staff can misinterpret the label, and email alone is insufficient as a global abuse control. | Treat type as declared, derive trusted actor separately if required, add privacy/retention and edge controls before public scale. Test altered labels, limits, failures, and inbox privacy. |
| G13 **P1** — Storage upload and publication controls missing | 008 HTTPS/path filters, `facility_images.storage_path` and `ImageUploadField.tsx`; scan found no Storage policy or upload wiring. Confirmed. | Draft/evidence can be exposed if treated as public media; orphan rows and incomplete restore possible. | Apply section 9 lifecycle after approval. Verify file/media validation, namespace and ownership, withdrawal, archival and restore. |
| G14 **P2** — Events and participation are different capabilities | 001 `promotions_events`, 009 status operation, fixture dashboard and Product Requirements Module J. Confirmed no event enrollment relation or connected write path. | Published event metadata cannot answer eligibility, seats or attendee state. | Reuse event publishing record; add explicit approved enrollment relationship and lock/uniqueness rules. Verify capacity/races, idempotency, ownership, cancellation and attendee privacy. |
| G15 **P2** — Pending in-app notifications, favorites and review flows | 008 removes notification direct policy; `PlatformStoreContext.tsx` holds fixture inbox/favorites/review state; 001 `reviews` is peer-only. `public-facilities.ts` returns null rating and zero number of reviews. Confirmed. | Fixture state is not durable and facility ratings are unavailable. | Implement recipient-scoped notifications, favorites junction and separate facility-review decisions only when scoped. For peer reviews require current verified-match eligibility, no self/duplicate reviews, moderation and approved aggregation thresholds. |
| G16 **P1** — AI production security and consent gates | `api/ai/synergy/route.ts` has validated body/forwarding but no application-level user auth or quota in the route; `main.py` checks a service key when configured. No live feature governance/export. Confirmed source; edge deployment controls unknown. | Prototype misinterpretation or resource use, and privacy risk if granular training data were collected without approval. | Keep prototype/fallback provenance visible, verify a private authenticated model service and appropriate route ingress/rate limits. Require consented verified inputs and reproducibility before live training or history. Test denial, malformed inputs, outage, redacted logs and retention. |
| G17 **P2** — Taxonomy, geography and external data alignment | 010 seeds four sports, UI references a broader taxonomy, 011 SQL and TS both carry district/position rules, and AI has a narrower sport support set. Places provider is a separate source. Confirmed representation differences. | Drift may create empty filters, missing labels or unsupported model categories. | Keep one agreed taxonomy boundary and explicit per-product supported sets. Version and verify EN/BN parity, valid geo parent relationships, provenance, deduplication and provider use policies. |
| G18 **P1** — Permission inventory and intentional replacements can be misread | 001 `roles/permissions/role_permissions` vs active-role authorization, 003/004 helper replacements, 006→008 catalog, 007 legacy reservation→008 summary, 008→012 legacy Player list beside new 011 RPCs. Confirmed evolutionary overlaps. | Operator may restore retired grants or build to incompatible RPC names. | Treat grants/privileges in ordered final chain as authoritative. Compare effective ACLs and exposed schemas, pin app/API pairs, and preserve legacy functions with revoked scopes or aligned behavior. Review each retirement as a separate forward change. |
| G19 **P1** — Operational index, retention and audit boundaries | Source has only three explicit standalone indexes in addition to constraint indexes. Audit scope is 009 operations and API grants; elevated writers and query load are unknown. | Performance, retained PII and privileged bypass remain operational risks at scale. | Profile real query shapes using synthetic cohorts, define retention/delete/consent policies, classify append-only audit and preserve staff transaction semantics. Check no table-wide broad role, plan regression and restore evidence. |
| G20 **P1** — New privileged writers must enforce invariants outside current RPC coverage | 001 lacks a table check for Match or promotion end time after start time. 011 validates Match time ordering on its write path. 001 also has no uniqueness constraint per Match/invitee and no self-target check on AI feedback, while peer reviews already reject self-review. Confirmed schema gaps. Invitation reissue and feedback eligibility rules require product approval. | Future admin tools, jobs or imports could create invalid time ranges, conflicting invitations or ineligible feedback. | Before enabling each writer, validate existing rows and enforce approved invariants at the database boundary. Test contradictory dates, repeated invites, self-feedback and actor/target membership. |
| G21 **P1** — Historical test harness cannot certify the current chain | `supabase/tests/run-phase-1-local.mjs` expects exactly ten files and a reduced Auth stub. `account_and_privacy.sql` expects direct access to a helper that 008 revokes. Confirmed historical-baseline dependency. | Running the old suite against 012 can be mistaken for a product regression or encourage restoring an obsolete grant. | Preserve the legacy test at its documented prefix. Use current native suites for post-008 scope and add actor/contract coverage where release gates remain open. Verify both baselines independently. |

## 14. Recommended final architecture

Use Supabase Auth for identity, PostgreSQL for transactional application state, request-scoped Supabase access for website actions, narrow public projections, and reviewed private helpers. Keep normalized identities and FK-linked domain records. Record prices as integer BDT paisa and times as UTC instants with facility time zone for display; retain existing geographic types. Keep separately approved Storage lifecycle, integration jobs and ML services outside the core database release boundary. A feature being represented in planning or fixture code is insufficient grounds for a schema object.

Prioritize in order **versioned artifact and staged preservation**, **catalog/Owner/booking pilot**, **connected Player/Match acceptance and lifecycle**, **events/notifications/reviews/uploads**, then **consented ML data and reproducible training**. Group each forward migration with its compatible application and verification. Apply the approved SQL chain before enabling the current connected frontend. Treat the separate production service and staging deployment as independently pinned artifacts.

## 15. Staging initialization sequence

1. Confirm the named operator, project and branch in the approved record. Prior target was `playfinder-ai-staging`, ref `buoijjanorijrzdrpkcc`, branch `main`. Reconcile the owner-reported completed preservation inventory and refresh missing or stale redacted counts and settings. Establish actual ledger/schema and verified backup/restore classification. Staging disposability requires explicit authorization.
2. Seal and review exact 001–012 migration files, compatible website source/build and CLI/configuration identity. Prove a non-hosted or properly authorized recovery path, record the named owner and the approved window under the [standing owner authorization policy](./PLAYFINDER_AI_OWNER_AUTHORIZATION_POLICY.md), and close website traffic, Data API traffic, provisioning and direct/background writers before using intermediate prefixes.
3. Verify extension installation and schema visibility, Auth trigger compatibility, expected managed permissions/default ACLs and API exposed schemas. Apply only approved sequential prefixes using the pinned CLI. Verify ledger version/name and effective objects/permissions after each checkpoint. Do not advance on an unexpected baseline, collision, error or ACL drift.
4. Keep isolation through 012. Check catalog `security_invoker`, narrow source privileges and status visibility, private schema exclusion, legacy/modern Player eligibility and Match Tier 3. A healthy empty catalog should return an empty array. Seed only approved verifiable or explicitly labeled acceptance data in an explicitly authorized scope.
5. Conduct bounded anonymous catalog and EN/BN Home/Discover/facility checks, then named actor acceptance for Auth, Owner/staff review, bookings, Player and Matches. Reopen narrow traffic only once the owner approves the outputs. Preserve the release and rollback evidence. [Operator checklist](PLAYFINDER_AI_PHASE_2C_OPERATOR_APPROVAL_CHECKLIST.md)

## 16. Production migration considerations

- Keep an independently approved production identity, compatible deployed build digest, clean role and ACL baseline, snapshot or tested backup, and signed release provenance. Privately preserve managed Auth and Storage objects and settings as required. Do not reuse synthetic fixture data or staging credentials.
- Use forward expand/backfill/validate/cutover sequencing for data shape changes. Scope locks and timeouts, verify runtime plans/volumes and employ nonblocking index strategies when warranted and separately rehearsed. Prevent unmanaged writers while permissions or contracts are in transition.
- Compare ledger plus definitions, constraints, owners, ACLs and exposed schema at every checkpoint. On a split, freeze and preserve. Use the approved restore or reviewed forward correction. Avoid manual ledger marking and replay into uncertain state. An app rollback also requires compatibility with the current database ACL/RPC surface.
- Use masked health signals for booking conflicts, denied role operations, failed Auth callbacks, image visibility and AI fallback. Retention and safe audit handling should be reviewed before opening public traffic. No migration, production-only permissions, or operational change is authorized by this audit.

## 17. Verification and acceptance checklist

- [ ] Independent checksum and complete file inventory, dependency and role baseline, effective ACL/RLS matrix including inheritance and private schema/API exposure.
- [ ] Verify recovery and preservation evidence for the exact staging target. Retain tested restore run, dated operator inventory and stop criteria. Match the approved artifact and runtime versions.
- [ ] Native ledger versions and names match every approved migration. Re-run local migration command with no pending files. Preserve the already-rehearsed 010 and 011 split evidence and the 012 rollback conditions. Test restore operations against nonempty representative synthetic fixtures where preservation requires them.
- [ ] Test anonymous, active Player, suspended account, two Owners and active Super Admin under genuine sessions. Include forged role/target inputs, self versus cross-account reads/writes and private-storage access. Confirm public fields contain no private identifiers, precise Player location, exact Match venue or internal audit metadata.
- [ ] Verify availability, two actors racing for a reservation/final Match seat, cancellation, cross-duration exclusion, TZ and booking/no-price drift. Test Match leave revokes future exact venue reads and subsequent refresh clears private output. Scope further enrollment/review/notification tests to their approved release.
- [ ] Confirm bilingual navigation/route content and real configured connected build identity. UI and browser acceptance is separate from native SQL tests and stubbed HTTP builds. Verify catalog-empty, catalog-failure, signed-in actions and staff grant behavior. Reproduce legacy historical tests only on their documented schema prefix.
- [ ] AI and Storage release gates apply independently. Verify trusted artifact, model/service load and fallbacks, abuse controls, validated consented feature export and approved provenance. Verify upload lifecycle, policy isolation and object-byte restoration.

**Checks executed for this audit:** read-only repository search, Git status/index inspection, static migration extraction and policy replay by source order, and SHA-256 checks of release SQL and the supplied model files. The historical native suites, signed-token Player checks, fixture and connected builds and recovery drills are documented prior evidence. No test suite, SQL statement, migration, hosted connection, linked project, model deserialization or deployment ran during the audit. The report is the only repository file created.


## Appendix A. Exact table and constraint inventory

The declarations below were extracted from the ordered migration sources. Forward ALTERs are called out after the declarations. Supabase-managed schemas are external to this inventory.

### `public.roles`

Migration `supabase/migrations/001_initial_schema.sql:11`. RLS enabled in `supabase/migrations/003_security_rls_fixes.sql:587`.

```sql
  role_key text PRIMARY KEY CHECK (role_key IN ('player', 'owner', 'super_admin', 'moderator')),
  description text NOT NULL
```

### `public.permissions`

Migration `supabase/migrations/001_initial_schema.sql:16`. RLS enabled in `supabase/migrations/003_security_rls_fixes.sql:588`.

```sql
  permission_key text PRIMARY KEY,
  description text NOT NULL
```

### `public.role_permissions`

Migration `supabase/migrations/001_initial_schema.sql:21`. RLS enabled in `supabase/migrations/003_security_rls_fixes.sql:589`.

```sql
  role_key text NOT NULL REFERENCES public.roles(role_key) ON DELETE CASCADE,
  permission_key text NOT NULL REFERENCES public.permissions(permission_key) ON DELETE CASCADE,
  PRIMARY KEY (role_key, permission_key)
```

### `public.profiles`

Migration `supabase/migrations/001_initial_schema.sql:28`. RLS enabled in `supabase/migrations/002_rls_policies.sql:3`.

```sql
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE RESTRICT,
  username text UNIQUE NOT NULL,
  display_name text NOT NULL,
  role_key text NOT NULL DEFAULT 'player' REFERENCES public.roles(role_key),
  account_status text NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended', 'banned')),
  avatar_url text,
  bio text,
  -- Private fields (protected by RLS — never exposed in public player views)
  private_phone text,
  private_contact_consent boolean NOT NULL DEFAULT false,
  ai_training_consent boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
```

### `public.sports`

Migration `supabase/migrations/001_initial_schema.sql:45`. RLS enabled in `supabase/migrations/003_security_rls_fixes.sql:590`.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name_en text NOT NULL,
  name_bn text NOT NULL
```

### `public.player_profiles`

Migration `supabase/migrations/001_initial_schema.sql:52`. RLS enabled in `supabase/migrations/002_rls_policies.sql:4`.

```sql
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  skill_level text NOT NULL DEFAULT 'intermediate' CHECK (skill_level IN ('beginner', 'intermediate', 'advanced', 'professional')),
  playing_style text DEFAULT 'balanced' CHECK (playing_style IN ('attacking', 'balanced', 'defensive', 'strategic', 'supportive')),
  experience_years integer NOT NULL DEFAULT 0 CHECK (experience_years >= 0),
  preferred_division text,
  preferred_district text,
  preferred_area text,
  availability_windows jsonb NOT NULL DEFAULT '[]'::jsonb,
  reliability_score numeric(4, 3) NOT NULL DEFAULT 0.900,
  xp_points integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
```

### `public.player_sport_positions`

Migration `supabase/migrations/001_initial_schema.sql:66`. RLS enabled in `supabase/migrations/002_rls_policies.sql:5`.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL REFERENCES public.player_profiles(user_id) ON DELETE CASCADE,
  sport_id uuid NOT NULL REFERENCES public.sports(id) ON DELETE CASCADE,
  position_key text NOT NULL,
  UNIQUE (player_id, sport_id, position_key)
```

### `public.owners`

Migration `supabase/migrations/001_initial_schema.sql:75`. RLS enabled in `supabase/migrations/002_rls_policies.sql:6`.

```sql
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE RESTRICT,
  business_name text NOT NULL,
  business_phone text,
  business_email text,
  created_at timestamptz NOT NULL DEFAULT now()
```

### `public.amenities`

Migration `supabase/migrations/001_initial_schema.sql:83`. RLS enabled in `supabase/migrations/003_security_rls_fixes.sql:591`.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name_en text NOT NULL,
  name_bn text NOT NULL
```

### `public.facilities`

Migration `supabase/migrations/001_initial_schema.sql:90`. RLS enabled in `supabase/migrations/002_rls_policies.sql:7`.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  owner_id uuid REFERENCES public.owners(user_id) ON DELETE SET NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  facility_type text NOT NULL CHECK (facility_type IN ('commercial_turf', 'public_playground', 'other')),
  ground_type text CHECK (ground_type IN ('indoor_turf', 'outdoor_turf')),
  verification_status text NOT NULL DEFAULT 'pending_verification' CHECK (verification_status IN ('active', 'pending_verification', 'suspended', 'under_construction')),
  booking_mode text NOT NULL DEFAULT 'request' CHECK (booking_mode IN ('request', 'instant')),
  cancellation_policy text,
  division text NOT NULL,
  district text NOT NULL,
  area text NOT NULL,
  display_address text NOT NULL,
  location geography(Point, 4326),
  iana_timezone text NOT NULL DEFAULT 'Asia/Dhaka',
  business_phone text,
  business_email text,
  expected_opening_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
```

### `public.facility_images`

Migration `supabase/migrations/001_initial_schema.sql:117`. RLS enabled in `supabase/migrations/002_rls_policies.sql:8`.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
```

### `public.facility_sports`

Migration `supabase/migrations/001_initial_schema.sql:125`. RLS enabled in `supabase/migrations/003_security_rls_fixes.sql:592`.

```sql
  facility_id uuid NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
  sport_id uuid NOT NULL REFERENCES public.sports(id) ON DELETE CASCADE,
  PRIMARY KEY (facility_id, sport_id)
```

### `public.facility_amenities`

Migration `supabase/migrations/001_initial_schema.sql:131`. RLS enabled in `supabase/migrations/003_security_rls_fixes.sql:593`.

```sql
  facility_id uuid NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
  amenity_id uuid NOT NULL REFERENCES public.amenities(id) ON DELETE CASCADE,
  PRIMARY KEY (facility_id, amenity_id)
```

### `public.facility_slot_configs`

Migration `supabase/migrations/001_initial_schema.sql:138`. RLS enabled in `supabase/migrations/002_rls_policies.sql:9`.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
  duration_min integer NOT NULL CHECK (duration_min >= 15 AND duration_min <= 480),
  price_paisa integer NOT NULL CHECK (price_paisa >= 0),
  currency text NOT NULL DEFAULT 'BDT' CHECK (currency = 'BDT'),
  is_active boolean NOT NULL DEFAULT true
```

### `public.facility_blocked_slots`

Migration `supabase/migrations/001_initial_schema.sql:147`. RLS enabled in `supabase/migrations/002_rls_policies.sql:10`.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  reason text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  CHECK (ends_at > starts_at)
```

### `public.bookings`

Migration `supabase/migrations/001_initial_schema.sql:158`. RLS enabled in `supabase/migrations/002_rls_policies.sql:11`.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES public.facilities(id) ON DELETE RESTRICT,
  player_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  duration_min integer NOT NULL CHECK (duration_min >= 15),
  booking_mode text NOT NULL CHECK (booking_mode IN ('request', 'instant')),
  status text NOT NULL CHECK (status IN ('Pending', 'Confirmed', 'Rejected', 'Cancelled', 'Expired', 'Completed')),
  -- Historical price snapshot
  booked_price_paisa integer NOT NULL CHECK (booked_price_paisa >= 0),
  currency text NOT NULL DEFAULT 'BDT' CHECK (currency = 'BDT'),
  -- Payment-ready nullable fields (SSLCommerz explicitly paused)
  payment_status text,
  payment_provider text,
  payment_reference text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at),
  CONSTRAINT no_overlapping_confirmed_bookings
    EXCLUDE USING gist (facility_id WITH =, tstzrange(starts_at, ends_at) WITH &&)
    WHERE (status IN ('Confirmed'))
```

### `public.matches`

Migration `supabase/migrations/001_initial_schema.sql:184`. RLS enabled in `supabase/migrations/002_rls_policies.sql:12`.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  sport_id uuid NOT NULL REFERENCES public.sports(id) ON DELETE RESTRICT,
  booking_id uuid REFERENCES public.bookings(id) ON DELETE SET NULL,
  title text,
  division text NOT NULL,
  district text NOT NULL,
  area text NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  iana_timezone text NOT NULL DEFAULT 'Asia/Dhaka',
  required_players integer NOT NULL CHECK (required_players >= 2),
  skill_level text NOT NULL DEFAULT 'any' CHECK (skill_level IN ('beginner', 'intermediate', 'advanced', 'professional', 'any')),
  status text NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Recruiting', 'Ready', 'Confirmed', 'Ongoing', 'Open', 'Full', 'In Progress', 'Completed', 'Verified', 'Cancelled', 'Disputed')),
  position_requirements jsonb NOT NULL DEFAULT '[]'::jsonb,
  description text,
  -- Tier 3 private fields (protected via RLS / server view)
  exact_venue_details text,
  meeting_instructions text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
```

### `public.match_members`

Migration `supabase/migrations/001_initial_schema.sql:208`. RLS enabled in `supabase/migrations/002_rls_policies.sql:13`.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('Invited', 'Joined', 'Confirmed', 'Left', 'Removed')),
  team_label text,
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (match_id, player_id)
```

### `public.match_invitations`

Migration `supabase/migrations/001_initial_schema.sql:218`. RLS enabled in `supabase/migrations/002_rls_policies.sql:14`.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  inviter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  invitee_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Accepted', 'Declined', 'Cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz
```

### `public.notifications`

Migration `supabase/migrations/001_initial_schema.sql:229`. RLS enabled in `supabase/migrations/002_rls_policies.sql:15`.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL,
  title text,
  message text NOT NULL,
  related_entity_type text NOT NULL,
  related_entity_id text,
  status text NOT NULL DEFAULT 'Unread' CHECK (status IN ('Unread', 'Read', 'Dismissed')),
  channel text NOT NULL DEFAULT 'in_app',
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
```

### `public.reviews`

Migration `supabase/migrations/001_initial_schema.sql:244`. RLS enabled in `supabase/migrations/002_rls_policies.sql:16`.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE RESTRICT,
  reviewer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  reviewed_player_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  teamwork smallint NOT NULL CHECK (teamwork BETWEEN 1 AND 5),
  punctuality smallint NOT NULL CHECK (punctuality BETWEEN 1 AND 5),
  sportsmanship smallint NOT NULL CHECK (sportsmanship BETWEEN 1 AND 5),
  communication smallint NOT NULL CHECK (communication BETWEEN 1 AND 5),
  reliability smallint NOT NULL CHECK (reliability BETWEEN 1 AND 5),
  comment text,
  status text NOT NULL DEFAULT 'Published' CHECK (status IN ('Published', 'Reported', 'Under Review', 'Removed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (match_id, reviewer_id, reviewed_player_id),
  CHECK (reviewer_id <> reviewed_player_id)
```

### `public.post_match_ai_feedback`

Migration `supabase/migrations/001_initial_schema.sql:261`. RLS enabled in `supabase/migrations/002_rls_policies.sql:17`.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE RESTRICT,
  reviewer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  teammate_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  teamwork_rating numeric(3, 2) NOT NULL CHECK (teamwork_rating BETWEEN 1 AND 5),
  would_play_again boolean NOT NULL,
  consented_for_training boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (match_id, reviewer_id, teammate_id)
```

### `public.promotions_events`

Migration `supabase/migrations/001_initial_schema.sql:274`. RLS enabled in `supabase/migrations/002_rls_policies.sql:18`.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES public.owners(user_id) ON DELETE RESTRICT,
  promo_type text NOT NULL CHECK (promo_type IN ('offer', 'event', 'announcement')),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Active', 'Pending', 'Expired', 'Draft', 'Removed')),
  is_sponsored boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
```

### `public.misconduct_reports`

Migration `supabase/migrations/001_initial_schema.sql:289`. RLS enabled in `supabase/migrations/002_rls_policies.sql:19`.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  reported_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  match_id uuid REFERENCES public.matches(id) ON DELETE SET NULL,
  category text NOT NULL,
  description text NOT NULL,
  evidence_refs jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'Submitted' CHECK (status IN ('Submitted', 'Under Review', 'Resolved', 'Dismissed', 'Appealed')),
  assigned_moderator_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  decision_notes text,
  appeal_text text,
  appeal_decision text,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
```

### `public.audit_logs`

Migration `supabase/migrations/001_initial_schema.sql:306`. RLS enabled in `supabase/migrations/002_rls_policies.sql:20`.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role text NOT NULL,
  action text NOT NULL,
  target_entity_type text NOT NULL,
  target_entity_id text NOT NULL,
  reason text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
```

### `public.match_private_details`

Migration `supabase/migrations/003_security_rls_fixes.sql:130`. RLS enabled in `supabase/migrations/003_security_rls_fixes.sql:147`.

```sql
  match_id uuid PRIMARY KEY REFERENCES public.matches(id) ON DELETE CASCADE,
  booking_id uuid REFERENCES public.bookings(id) ON DELETE SET NULL,
  exact_venue_details text,
  meeting_instructions text,
  updated_at timestamptz NOT NULL DEFAULT now()
```

### `public.contact_requests`

Migration `supabase/migrations/005_contact_requests.sql:3`. RLS enabled in `supabase/migrations/005_contact_requests.sql:15`.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_name text NOT NULL CHECK (length(sender_name) BETWEEN 1 AND 100),
  sender_email text NOT NULL CHECK (length(sender_email) <= 254),
  sender_type text NOT NULL CHECK (sender_type IN ('player', 'owner', 'guest')),
  message text NOT NULL CHECK (length(message) BETWEEN 1 AND 3000),
  created_at timestamptz NOT NULL DEFAULT now()
```

### `public.facility_booking_slots`

Migration `supabase/migrations/007_published_booking_slots.sql:6`. RLS enabled in `supabase/migrations/007_published_booking_slots.sql:19`.

```sql
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
  config_id uuid NOT NULL,
  duration_min integer NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  FOREIGN KEY (config_id, facility_id, duration_min)
    REFERENCES public.facility_slot_configs(id, facility_id, duration_min) ON DELETE CASCADE,
  UNIQUE (facility_id, starts_at, duration_min),
  CHECK (extract(epoch FROM ends_at - starts_at) = duration_min * 60)
```

Forward ALTERs already included in the architecture above

- 004 limits `roles.role_key` to `player`, `owner`, `super_admin`; renames `misconduct_reports.assigned_moderator_id` to `assigned_admin_id`. The foreign key still references `profiles`.
- 007 adds `facility_slot_configs_identity UNIQUE (id, facility_id, duration_min)` for the composite slot FK.

### Explicit indexes and trigger definitions

- `CREATE INDEX IF NOT EXISTS idx_facilities_location ON public.facilities USING GIST (location);` (`supabase/migrations/001_initial_schema.sql:114`).
- `CREATE INDEX IF NOT EXISTS idx_facilities_admin_geo ON public.facilities (division, district, area);` (`supabase/migrations/001_initial_schema.sql:115`).
- `CREATE INDEX contact_requests_sender_created_idx ON public.contact_requests (sender_email, created_at DESC);` (`supabase/migrations/005_contact_requests.sql:12`).
- `CREATE TRIGGER trg_enforce_booking_update_invariants BEFORE UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.enforce_booking_update_invariants();` (`supabase/migrations/003_security_rls_fixes.sql:372`).
- `CREATE TRIGGER trg_provision_account_profile AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.provision_account_profile();` (`supabase/migrations/004_supported_roles_and_account_security.sql:386`).
- `CREATE TRIGGER trg_protect_profile_identity BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.protect_profile_identity();` (`supabase/migrations/004_supported_roles_and_account_security.sql:407`).
- `CREATE TRIGGER trg_protect_match_identity BEFORE UPDATE ON public.matches FOR EACH ROW EXECUTE FUNCTION public.protect_match_identity();` (`supabase/migrations/004_supported_roles_and_account_security.sql:434`).
- `CREATE TRIGGER trg_protect_match_invitation_identity BEFORE UPDATE ON public.match_invitations FOR EACH ROW EXECUTE FUNCTION public.protect_match_invitation_identity();` (`supabase/migrations/004_supported_roles_and_account_security.sql:454`).
- `CREATE TRIGGER trg_protect_booking_payment_fields BEFORE INSERT OR UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.protect_booking_payment_fields();` (`supabase/migrations/004_supported_roles_and_account_security.sql:491`).
- `CREATE TRIGGER trg_protect_facility_verification BEFORE INSERT OR UPDATE ON public.facilities FOR EACH ROW EXECUTE FUNCTION public.protect_facility_verification();` (`supabase/migrations/004_supported_roles_and_account_security.sql:514`).

## Appendix B. Final source policy and routine inventory

Policy definitions are the last CREATE remaining after each DROP in order. ACL and role checks still determine reachability.

| Relation | Final policy | Predicate and role | Definition |
|---|---|---|---|
| `public.amenities` | `amenities_public_select` | `FOR SELECT USING (true)` | `supabase/migrations/003_security_rls_fixes.sql:599` |
| `public.audit_logs` | `audit_logs_admin_read` | `FOR SELECT TO authenticated USING (app_private.active_role() = 'super_admin')` | `supabase/migrations/009_admin_authorization_commands.sql:78` |
| `public.bookings` | `bookings_owner_respond` | `FOR UPDATE TO authenticated USING (app_private.owns_facility(facility_id)) WITH CHECK (app_private.owns_facility(facility_id) AND status IN ('Confirmed', 'Rejected', 'Cancelled', 'Completed'))` | `supabase/migrations/008_data_api_authorization.sql:172` |
| `public.bookings` | `bookings_player_cancel` | `FOR UPDATE TO authenticated USING (app_private.active_role() = 'player' AND player_id = auth.uid() AND status IN ('Pending', 'Confirmed')) WITH CHECK (app_private.active_role() = 'player' AND player_id = auth.uid() AND status = 'Cancelled')` | `supabase/migrations/008_data_api_authorization.sql:169` |
| `public.bookings` | `bookings_scoped_read` | `FOR SELECT TO authenticated USING ( (app_private.active_role() = 'player' AND player_id = auth.uid()) OR app_private.owns_facility(facility_id) OR app_private.active_role() = 'super_admin' )` | `supabase/migrations/008_data_api_authorization.sql:164` |
| `public.contact_requests` | `contact_requests_super_admin_read` | `FOR SELECT TO authenticated USING (app_private.active_role() = 'super_admin')` | `supabase/migrations/008_data_api_authorization.sql:255` |
| `public.facilities` | `facilities_read` | `FOR SELECT USING ( verification_status IN ('active', 'under_construction') OR (app_private.active_role() = 'owner' AND owner_id = auth.uid()) OR app_private.active_role() = 'super_admin' )` | `supabase/migrations/008_data_api_authorization.sql:82` |
| `public.facility_amenities` | `facility_amenities_catalog_read` | `FOR SELECT USING ( EXISTS (SELECT 1 FROM public.facilities f WHERE f.id = facility_id AND f.verification_status IN ('active', 'under_construction')) )` | `supabase/migrations/008_data_api_authorization.sql:117` |
| `public.facility_blocked_slots` | `facility_blocked_slots_owner_write` | `FOR ALL USING ( public.is_facility_owner(facility_id, auth.uid()) OR public.current_user_role() = 'super_admin' ) WITH CHECK ( public.is_facility_owner(facility_id, auth.uid()) OR public.current_user_role() = 'super_admin' )` | `supabase/migrations/003_security_rls_fixes.sql:475` |
| `public.facility_blocked_slots` | `facility_blocked_slots_select` | `FOR SELECT USING ( EXISTS ( SELECT 1 FROM public.facilities f WHERE f.id = facility_blocked_slots.facility_id AND ( f.verification_status = 'active' OR f.owner_id = auth.uid() OR public.current_user_role() = 'super_admin' ) ) )` | `supabase/migrations/004_supported_roles_and_account_security.sql:182` |
| `public.facility_images` | `facility_images_catalog_read` | `FOR SELECT USING ( storage_path LIKE 'https://%' AND storage_path NOT LIKE '%/storage/v1/object/sign/%' AND storage_path NOT LIKE '%/storage/v1/object/authenticated/%' AND storage_path NOT LIKE '%/storage/v1/render/image/sign/%' AND storage_path NOT LIKE '%/storage/v1/render/image/authenticated/%' AND EXISTS ( SELECT 1 FROM public.facilities f WHERE f.id = facility_id AND f.verification_status IN ('active', 'under_construction') ) )` | `supabase/migrations/008_data_api_authorization.sql:90` |
| `public.facility_slot_configs` | `facility_slot_configs_public_read` | `FOR SELECT USING ( EXISTS (SELECT 1 FROM public.facilities f WHERE f.id = facility_id AND f.verification_status IN ('active', 'under_construction') AND is_active) )` | `supabase/migrations/008_data_api_authorization.sql:104` |
| `public.facility_sports` | `facility_sports_catalog_read` | `FOR SELECT USING ( EXISTS (SELECT 1 FROM public.facilities f WHERE f.id = facility_id AND f.verification_status IN ('active', 'under_construction')) )` | `supabase/migrations/008_data_api_authorization.sql:111` |
| `public.match_invitations` | `match_invitations_organizer_insert` | `FOR INSERT WITH CHECK ( inviter_id = auth.uid() AND public.is_match_organizer(match_id, auth.uid()) AND status = 'Pending' )` | `supabase/migrations/003_security_rls_fixes.sql:496` |
| `public.match_invitations` | `match_invitations_respond_update` | `FOR UPDATE USING ( invitee_id = auth.uid() OR inviter_id = auth.uid() OR public.is_match_organizer(match_id, auth.uid()) ) WITH CHECK ( (invitee_id = auth.uid() AND status IN ('Accepted', 'Declined')) OR ((inviter_id = auth.uid() OR public.is_match_organizer(match_id, auth.uid())) AND status = 'Cancelled') )` | `supabase/migrations/003_security_rls_fixes.sql:504` |
| `public.match_invitations` | `match_invitations_select` | `FOR SELECT USING ( inviter_id = auth.uid() OR invitee_id = auth.uid() OR public.is_match_organizer(match_id, auth.uid()) OR public.current_user_role() = 'super_admin' )` | `supabase/migrations/004_supported_roles_and_account_security.sql:196` |
| `public.match_members` | `match_members_organizer_delete` | `FOR DELETE USING ( public.is_match_organizer(match_id, auth.uid()) OR public.current_user_role() = 'super_admin' )` | `supabase/migrations/004_supported_roles_and_account_security.sql:117` |
| `public.match_members` | `match_members_player_join` | `FOR INSERT WITH CHECK ( ( player_id = auth.uid() AND status = 'Joined' AND EXISTS ( SELECT 1 FROM public.matches m WHERE m.id = match_members.match_id AND m.status IN ('Open', 'Recruiting') ) ) OR public.is_match_organizer(match_id, auth.uid()) OR public.current_user_role() = 'super_admin' )` | `supabase/migrations/004_supported_roles_and_account_security.sql:85` |
| `public.match_members` | `match_members_player_leave` | `FOR UPDATE USING ( player_id = auth.uid() OR public.is_match_organizer(match_id, auth.uid()) OR public.current_user_role() = 'super_admin' ) WITH CHECK ( ( player_id = auth.uid() AND status = 'Left' ) OR public.is_match_organizer(match_id, auth.uid()) OR public.current_user_role() = 'super_admin' )` | `supabase/migrations/004_supported_roles_and_account_security.sql:101` |
| `public.match_members` | `match_members_select` | `FOR SELECT USING ( player_id = auth.uid() OR public.is_match_organizer(match_id, auth.uid()) OR ( status = 'Confirmed' AND public.is_confirmed_match_member(match_id, auth.uid()) ) OR public.current_user_role() = 'super_admin' )` | `supabase/migrations/004_supported_roles_and_account_security.sql:73` |
| `public.match_private_details` | `match_private_details_organizer_write` | `FOR ALL TO authenticated USING (public.is_match_organizer(match_id, auth.uid())) WITH CHECK (public.is_match_organizer(match_id, auth.uid()))` | `supabase/migrations/004_supported_roles_and_account_security.sql:131` |
| `public.match_private_details` | `match_private_details_tier3_select` | `FOR SELECT TO authenticated USING ( public.is_match_organizer(match_id, auth.uid()) OR public.is_confirmed_match_member(match_id, auth.uid()) )` | `supabase/migrations/004_supported_roles_and_account_security.sql:124` |
| `public.matches` | `matches_organizer_delete` | `FOR DELETE USING ( organizer_id = auth.uid() OR public.current_user_role() = 'super_admin' )` | `supabase/migrations/003_security_rls_fixes.sql:213` |
| `public.matches` | `matches_organizer_insert` | `FOR INSERT TO authenticated WITH CHECK ( organizer_id = auth.uid() AND public.current_user_role() = 'player' AND status IN ('Draft', 'Open', 'Recruiting') )` | `supabase/migrations/004_supported_roles_and_account_security.sql:411` |
| `public.matches` | `matches_organizer_update` | `FOR UPDATE USING ( organizer_id = auth.uid() OR public.current_user_role() = 'super_admin' ) WITH CHECK ( (organizer_id = auth.uid()) OR public.current_user_role() = 'super_admin' )` | `supabase/migrations/004_supported_roles_and_account_security.sql:136` |
| `public.matches` | `matches_upcoming_public` | `FOR SELECT USING ( status IN ('Open', 'Recruiting', 'Full', 'Ready') AND starts_at > now() )` | `supabase/migrations/008_data_api_authorization.sql:192` |
| `public.misconduct_reports` | `misconduct_select` | `FOR SELECT USING ( reporter_id = auth.uid() OR public.current_user_role() = 'super_admin' )` | `supabase/migrations/004_supported_roles_and_account_security.sql:58` |
| `public.owners` | `owners_select` | `FOR SELECT USING ( user_id = auth.uid() OR public.current_user_role() = 'super_admin' )` | `supabase/migrations/004_supported_roles_and_account_security.sql:147` |
| `public.owners` | `owners_self_insert` | `FOR INSERT WITH CHECK ( user_id = auth.uid() AND public.current_user_role() = 'owner' )` | `supabase/migrations/003_security_rls_fixes.sql:390` |
| `public.owners` | `owners_self_update` | `FOR UPDATE USING ( user_id = auth.uid() OR public.current_user_role() = 'super_admin' ) WITH CHECK ( user_id = auth.uid() OR public.current_user_role() = 'super_admin' )` | `supabase/migrations/003_security_rls_fixes.sql:397` |
| `public.permissions` | `permissions_admin_select` | `FOR SELECT USING (public.current_user_role() = 'super_admin')` | `supabase/migrations/003_security_rls_fixes.sql:656` |
| `public.post_match_ai_feedback` | `post_match_ai_feedback_select` | `FOR SELECT USING ( reviewer_id = auth.uid() OR public.current_user_role() = 'super_admin' )` | `supabase/migrations/003_security_rls_fixes.sql:517` |
| `public.post_match_ai_feedback` | `post_match_ai_feedback_verified_insert` | `FOR INSERT WITH CHECK ( reviewer_id = auth.uid() AND reviewer_id <> teammate_id AND EXISTS ( SELECT 1 FROM public.matches m WHERE m.id = post_match_ai_feedback.match_id AND m.status = 'Verified' ) AND public.is_confirmed_match_member(match_id, auth.uid()) AND public.is_confirmed_match_member(match_id, teammate_id) )` | `supabase/migrations/003_security_rls_fixes.sql:524` |
| `public.profiles` | `profiles_active_self_read` | `FOR SELECT TO authenticated USING ( id = auth.uid() AND app_private.active_role() IS NOT NULL )` | `supabase/migrations/008_data_api_authorization.sql:149` |
| `public.profiles` | `profiles_active_self_update` | `FOR UPDATE TO authenticated USING (id = auth.uid() AND app_private.active_role() IS NOT NULL) WITH CHECK (id = auth.uid() AND app_private.active_role() IS NOT NULL)` | `supabase/migrations/008_data_api_authorization.sql:152` |
| `public.promotions_events` | `promotions_events_select` | `FOR SELECT USING ( status = 'Active' OR owner_id = auth.uid() OR public.current_user_role() = 'super_admin' )` | `supabase/migrations/004_supported_roles_and_account_security.sql:205` |
| `public.reviews` | `reviews_public_select` | `FOR SELECT USING (status = 'Published' OR public.current_user_role() = 'super_admin')` | `supabase/migrations/004_supported_roles_and_account_security.sql:54` |
| `public.reviews` | `reviews_verified_participant_insert` | `FOR INSERT WITH CHECK ( reviewer_id = auth.uid() AND EXISTS ( SELECT 1 FROM public.matches m WHERE m.id = reviews.match_id AND m.status = 'Verified' ) AND EXISTS ( SELECT 1 FROM public.match_members mm1 WHERE mm1.match_id = reviews.match_id AND mm1.player_id = auth.uid() AND mm1.status = 'Confirmed' ) AND EXISTS ( SELECT 1 FROM public.match_members mm2 WHERE mm2.match_id = reviews.match_id AND mm2.player_id = reviews.reviewed_player_id AND mm2.status = 'Confirmed' ) )` | `supabase/migrations/002_rls_policies.sql:148` |
| `public.role_permissions` | `role_permissions_admin_select` | `FOR SELECT USING (public.current_user_role() = 'super_admin')` | `supabase/migrations/003_security_rls_fixes.sql:660` |
| `public.roles` | `roles_admin_select` | `FOR SELECT USING (public.current_user_role() = 'super_admin')` | `supabase/migrations/004_supported_roles_and_account_security.sql:241` |
| `public.sports` | `sports_public_select` | `FOR SELECT USING (true)` | `supabase/migrations/003_security_rls_fixes.sql:596` |

Tables without remaining named policies in this chain: `public.player_profiles`, `public.player_sport_positions`, `public.notifications`, `public.facility_booking_slots`.

| Routine | Latest signature input | Source history |
|---|---|---|
| `app_private.active_role` | `()` | `supabase/migrations/008_data_api_authorization.sql:7` |
| `app_private.community_district` | `(p_value text)` | `supabase/migrations/011_connected_community.sql:4` |
| `app_private.owns_facility` | `(p_facility_id uuid)` | `supabase/migrations/008_data_api_authorization.sql:18` |
| `public.admin_apply_operation` | `(p_operation text, p_target_id uuid, p_state text, p_reason text DEFAULT NULL)` | `supabase/migrations/009_admin_authorization_commands.sql:4` |
| `public.change_community_participation` | `(p_match_id uuid, p_action text, p_username text DEFAULT NULL)` | `supabase/migrations/011_connected_community.sql:217` |
| `public.create_community_match` | `(p_sport text, p_district text, p_starts_at timestamp, p_ends_at timestamp, p_required_players integer, p_skill text, p_exact_venue text DEFAULT NULL, p_instructions text DEFAULT NULL)` | `supabase/migrations/011_connected_community.sql:160` |
| `public.current_user_role` | `()` | `supabase/migrations/002_rls_policies.sql:23`, `supabase/migrations/003_security_rls_fixes.sql:14`, `supabase/migrations/004_supported_roles_and_account_security.sql:18` |
| `public.enforce_booking_update_invariants` | `()` | `supabase/migrations/003_security_rls_fixes.sql:314` |
| `public.get_community_player` | `(p_username text)` | `supabase/migrations/011_connected_community.sql:142` |
| `public.get_match_participation_summary` | `(p_match_id uuid)` | `supabase/migrations/008_data_api_authorization.sql:199` |
| `public.get_match_tier3_details` | `(p_match_id uuid)` | `supabase/migrations/003_security_rls_fixes.sql:220`, `supabase/migrations/004_supported_roles_and_account_security.sql:263`, `supabase/migrations/008_data_api_authorization.sql:218` |
| `public.is_confirmed_match_member` | `(p_match_id uuid, p_user_id uuid)` | `supabase/migrations/003_security_rls_fixes.sql:39`, `supabase/migrations/004_supported_roles_and_account_security.sql:311` |
| `public.is_facility_owner` | `(p_facility_id uuid, p_user_id uuid)` | `supabase/migrations/003_security_rls_fixes.sql:55`, `supabase/migrations/004_supported_roles_and_account_security.sql:331` |
| `public.is_match_organizer` | `(p_match_id uuid, p_user_id uuid)` | `supabase/migrations/003_security_rls_fixes.sql:24`, `supabase/migrations/004_supported_roles_and_account_security.sql:302` |
| `public.list_bookable_slots` | `(p_facility_id uuid, p_date date, p_duration_min integer)` | `supabase/migrations/007_published_booking_slots.sql:30` |
| `public.list_community_join_requests` | `(p_match_id uuid)` | `supabase/migrations/011_connected_community.sql:199` |
| `public.list_own_published_slot_facilities` | `()` | `supabase/migrations/008_data_api_authorization.sql:127` |
| `public.list_owned_facilities` | `()` | `supabase/migrations/010_owner_facility_persistence.sql:33` |
| `public.list_public_players` | `(p_limit integer DEFAULT 100)` | `supabase/migrations/008_data_api_authorization.sql:239`, `supabase/migrations/012_public_player_email_confirmation.sql:1` |
| `public.protect_booking_payment_fields` | `()` | `supabase/migrations/004_supported_roles_and_account_security.sql:457` |
| `public.protect_facility_verification` | `()` | `supabase/migrations/004_supported_roles_and_account_security.sql:494` |
| `public.protect_match_identity` | `()` | `supabase/migrations/004_supported_roles_and_account_security.sql:417` |
| `public.protect_match_invitation_identity` | `()` | `supabase/migrations/004_supported_roles_and_account_security.sql:437` |
| `public.protect_profile_identity` | `()` | `supabase/migrations/004_supported_roles_and_account_security.sql:390` |
| `public.provision_account_profile` | `()` | `supabase/migrations/004_supported_roles_and_account_security.sql:345` |
| `public.reserve_published_slot` | `(p_slot_id uuid, p_notes text DEFAULT NULL)` | `supabase/migrations/007_published_booking_slots.sql:63` |
| `public.reserve_published_slot_summary` | `(p_slot_id uuid, p_notes text DEFAULT NULL)` | `supabase/migrations/008_data_api_authorization.sql:180` |
| `public.save_owned_facility` | `(p_facility_id uuid, p_details jsonb)` | `supabase/migrations/010_owner_facility_persistence.sql:48` |
| `public.save_published_slot` | `(p_facility_id uuid, p_local_start timestamp, p_duration_min integer, p_price_paisa integer, p_slot_id uuid DEFAULT NULL)` | `supabase/migrations/007_published_booking_slots.sql:117` |
| `public.search_community_players` | `(p_after text DEFAULT NULL, p_search text DEFAULT NULL, p_skill text DEFAULT NULL, p_sport text DEFAULT NULL, p_position text DEFAULT NULL, p_district text DEFAULT NULL, p_limit integer DEFAULT 25)` | `supabase/migrations/011_connected_community.sql:118` |
| `public.submit_contact_request` | `(p_name text, p_email text, p_sender_type text, p_message text)` | `supabase/migrations/005_contact_requests.sql:21` |

Views: `public.facility_catalog` (`supabase/migrations/006_public_facility_catalog.sql:3`, `supabase/migrations/008_data_api_authorization.sql:61`), `app_private.owner_facility_details` (`supabase/migrations/010_owner_facility_persistence.sql:20`), `app_private.community_public_players` (`supabase/migrations/011_connected_community.sql:79`).

## Appendix C. Migration SHA-256

| Migration | SHA-256 |
|---|---|
| `001_initial_schema.sql` | `8309e8f9f90caa265c72dc5ea3db52af83d3f4c6c7008d245b8a92d1aa186003` |
| `002_rls_policies.sql` | `9166f92c62ce52cbad5039c82e3ee9d5f299e60b22f4eb86e4b1d0b0ccf160fd` |
| `003_security_rls_fixes.sql` | `1f0d9ee1bebb3165f5c6dae99230db90e3f3d6cedac88c7927bc3b1141fd6d21` |
| `004_supported_roles_and_account_security.sql` | `855afd5ffc7bb98f77e3422f795138474d2444098b68251ca140c371b4d87514` |
| `005_contact_requests.sql` | `ce75a84041fe20014e5241e7b1ba70b9d8a5b44c9f534d7635267da771df6341` |
| `006_public_facility_catalog.sql` | `e563607f90d9a0b07449826302ffc3657b57de3198b04c684d835a187eee72cc` |
| `007_published_booking_slots.sql` | `0a4d05ba4ba85c155e8f8233f0cb1a733769bbf686af95ed0e7e96e8e551359a` |
| `008_data_api_authorization.sql` | `ad44fd4cfa4ea9da1e1fd466630b30616b878836dc47ca139b0daf383eb1f484` |
| `009_admin_authorization_commands.sql` | `85733b480eabc5144cc5680d08bb53b44106c7f4b1cba0e853090cc0ccfeafc0` |
| `010_owner_facility_persistence.sql` | `443084c4c33c0fa95ebc5b729dedc1a0a23e9f20403cc97376ca6e1e70edabe4` |
| `011_connected_community.sql` | `dfa1e8bf2d9d9555dc8cd7dc82936b790f7d09d9360a3a15360c23f8c814084a` |
| `012_public_player_email_confirmation.sql` | `84317bbf51d4e7d35970df110156ae7256287f1714fe158f0a6888f1ea0bb946` |


## Appendix D. Explicit API ACL statements from 008 through 012

These are the static privilege statements from the final authorization migrations. Migration 008 also uses a loop to revoke table-level and column-level ACLs. Migration 012 replaces its existing routine in place and contains no privilege statements. Managed and inherited privileges require a runtime check.

### 008_data_api_authorization.sql

```sql
REVOKE ALL ON SCHEMA app_private FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.active_role() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION app_private.active_role() TO anon, authenticated;
REVOKE ALL ON FUNCTION app_private.owns_facility(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION app_private.owns_facility(uuid) TO authenticated;
GRANT SELECT (id, slug, name, area, district, division, facility_type, ground_type,
  verification_status, description, display_address, iana_timezone, business_phone,
  business_email, booking_mode, cancellation_policy, expected_opening_date, location)
  ON public.facilities TO anon, authenticated;
GRANT SELECT (facility_id, storage_path, sort_order, id) ON public.facility_images TO anon, authenticated;
GRANT SELECT (facility_id, sport_id) ON public.facility_sports TO anon, authenticated;
GRANT SELECT (facility_id, amenity_id) ON public.facility_amenities TO anon, authenticated;
GRANT SELECT (id, slug, name_en, name_bn) ON public.sports, public.amenities TO anon, authenticated;
GRANT SELECT (facility_id, duration_min, price_paisa, currency, is_active)
  ON public.facility_slot_configs TO anon, authenticated;
GRANT SELECT ON public.facility_catalog TO anon, authenticated;
GRANT SELECT (id, role_key, account_status, username, display_name) ON public.profiles TO authenticated;
GRANT UPDATE (display_name, private_phone) ON public.profiles TO authenticated;
GRANT SELECT (id, facility_id, starts_at, booked_price_paisa, status)
  ON public.bookings TO authenticated;
GRANT UPDATE (status) ON public.bookings TO authenticated;
GRANT SELECT (id, sport_id, division, district, area, starts_at, ends_at,
  required_players, skill_level, status) ON public.matches TO anon, authenticated;
GRANT SELECT (id, sender_name, sender_email, message, created_at) ON public.contact_requests TO authenticated;
REVOKE ALL ON FUNCTION public.current_user_role(), public.is_match_organizer(uuid, uuid),
  public.is_confirmed_match_member(uuid, uuid), public.is_facility_owner(uuid, uuid),
  public.enforce_booking_update_invariants(), public.provision_account_profile(),
  public.protect_profile_identity(), public.protect_match_identity(),
  public.protect_match_invitation_identity(), public.protect_booking_payment_fields(),
  public.protect_facility_verification(), public.get_match_tier3_details(uuid),
  public.submit_contact_request(text, text, text, text), public.list_bookable_slots(uuid, date, integer),
  public.reserve_published_slot(uuid, text), public.reserve_published_slot_summary(uuid, text),
  public.save_published_slot(uuid, timestamp, integer, integer, uuid), public.list_public_players(integer),
  public.list_own_published_slot_facilities(), public.get_match_participation_summary(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_match_tier3_details(uuid),
  public.get_match_participation_summary(uuid),
  public.save_published_slot(uuid, timestamp, integer, integer, uuid),
  public.reserve_published_slot_summary(uuid, text), public.list_own_published_slot_facilities() TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_contact_request(text, text, text, text),
  public.list_bookable_slots(uuid, date, integer), public.list_public_players(integer) TO anon, authenticated;
```

### 009_admin_authorization_commands.sql

```sql
REVOKE ALL ON FUNCTION public.admin_apply_operation(text, uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_apply_operation(text, uuid, text, text) TO authenticated;
GRANT SELECT (id, actor_id, actor_role, action, target_entity_type, target_entity_id, reason, metadata, created_at)
  ON public.audit_logs TO authenticated;
```

### 010_owner_facility_persistence.sql

```sql
REVOKE ALL ON app_private.owner_facility_details FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.list_owned_facilities(), public.save_owned_facility(uuid, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_owned_facilities(), public.save_owned_facility(uuid, jsonb)
  TO authenticated;
```

### 011_connected_community.sql

```sql
REVOKE ALL ON FUNCTION app_private.community_district(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON app_private.community_public_players FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.search_community_players(text,text,text,text,text,text,integer),
  public.get_community_player(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_community_players(text,text,text,text,text,text,integer),
  public.get_community_player(text) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.create_community_match(text,text,timestamp,timestamp,integer,text,text,text),
  public.list_community_join_requests(uuid), public.change_community_participation(uuid,text,text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_community_match(text,text,timestamp,timestamp,integer,text,text,text),
  public.list_community_join_requests(uuid), public.change_community_participation(uuid,text,text) TO authenticated;
```

