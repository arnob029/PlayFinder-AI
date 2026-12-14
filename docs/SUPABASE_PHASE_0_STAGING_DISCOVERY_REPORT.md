# PlayFinder AI Phase 0 staging discovery

**2026-12-12 · D:\Playfinder_AI · Read-only · Owner review required**

## Executive summary

**PARTIALLY VERIFIED.** The owner identified the existing project as `playfinder-ai`, reference `rylgyfhwhqkzfijqhpgj`, with endpoint `https://rylgyfhwhqkzfijqhpgj.supabase.co`. The checkout provides enough evidence to plan the authorization foundation. No authorized staging connection was available, so the deployment ledger, effective live permissions, recoverability and Auth/Storage settings remain unverified. No finding about live security is marked **RESOLVED**.

The local chain defines RLS on all 28 application tables, but most paths rely on table grants outside the migration files. The `facility_catalog` view has an explicit SELECT grant and still requires underlying permissions because it uses security-invoker semantics. The next priority is an explicit Data API privilege matrix, active-role policies, private match projections, restricted public fields and auditable staff commands.

Reviewed the required handover, current status, product requirements, ADRs, [readiness audit](SUPABASE_READINESS_AUDIT.md), [database architecture](SUPABASE_DATABASE_ARCHITECTURE.md) and [integration roadmap](SUPABASE_INTEGRATION_ROADMAP.md). The Phase 0 source/SQL fingerprint matches the earlier audit. The main report links preserve the full evidence trail.

## Existing application and configuration

| Status | Area | Finding |
|---|---|---|
| **VERIFIED** | Source and dependencies | Installed `@supabase/supabase-js` 2.120.0 and `@supabase/ssr` 0.12.7. Reviewed SDK wrappers, Auth/profile actions and callback, middleware, Supabase services, API handlers, fixture services and DTOs. Query types include handwritten row assertions. No generated `Database` types or tracked generation workflow were found. |
| **VERIFIED** | Environment and tooling | `.env.local` is ignored and its required map tile setting is intact. Recognized Supabase URL, public-key, privileged-key and database-connection fields are unset in the workspace and process. No linked CLI reference, project configuration or saved CLI token was found in the inspected locations. Supabase CLI, `psql` and `pnpm` were not on PATH. Root `.env.example` is absent and the existing ignore pattern also matches it. |
| **VERIFIED locally** | Publishable key compatibility | Both installed SSR client factories accepted a synthetic `sb_publishable_`-shaped string and forwarded it in the `apikey` header to a stubbed fetch. This was an offline mechanism test. Supabase was never contacted. Current configuration would only pick up the value through the legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` name. Phase 1 should prefer `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` with `NEXT_PUBLIC_SUPABASE_URL`, verify key kind, and update the shared config and all references together. Decide whether to retain a validated, temporary legacy-anon fallback. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys) |
| **PARTIALLY VERIFIED** | Connected features | Sign-in/signup, account profile changes, public catalog, published slots and booking actions, booking history and contact submission/inbox have Supabase code paths when configured. Auth/role verification in the application relies on `getUser()` and the active database profile. Actual service responses remain unverified. |
| **VERIFIED** | Fixture and mixed surfaces | Player discovery/profiles, match lifecycle, player dashboard preferences/history/notifications, facility submission/verification, most owner settings, and most administration still use fixture services or `PlatformStoreContext`. Catalog and account booking flows preserve some independent fixture paths. The main fixtures carry `SYNTHETIC_MOCK_DATA_ONLY` origin markers. Authenticated dashboards can still display synthetic sections or perform local mutations; connected mode needs explicit separation before release. |
| **PARTIALLY VERIFIED** | Service and DTO boundaries | The four service interfaces provide stable output contracts. Existing repository functions can become the connected adapters where already implemented. Raw database grants currently exceed some UI projections, while other queries depend on implicit grants. Repositories must distinguish denied, unavailable, and genuinely empty results. Failure in connected mode cannot become successful fixture data. |

The publishable key authenticates to the public gateway and may accompany an authenticated user session. It cannot perform an operator’s migration, backup, grant or Auth configuration audit. Phase 1 should add a placeholder-only tracked template with a narrow ignore exception and keep `.env.local` ignored. No environment values or Settings were changed during discovery.

## Live discovery and migration ledger

| Item | Status | Missing evidence |
|---|---|---|
| Project identity and intended staging use | **PARTIALLY VERIFIED** | Reference and endpoint are owner-supplied. Require Dashboard confirmation of project identity and whether it is safe for staging tests before writing anything. |
| Live migration ledger | **UNVERIFIED · BLOCKED** | Need the existing project’s version ledger and comparison against the checksummed local files. Migration state is unknown for every local version 001–007. |
| Postgres, extensions, ownership and Data API | **UNVERIFIED · BLOCKED** | Need server version, extension versions and schemas, exposed schemas, extension-owned objects, owner and role membership, default ACLs, table/column grants, RLS policies, function ACLs and search paths, and PostgREST relationship metadata for the queries used by the app. |
| Auth, redirects and account controls | **UNVERIFIED · BLOCKED** | Need approved settings for Site URL and redirects, email confirmation and recovery delivery, provider/security settings, Auth provisioning and privileged account access. Review role/status effects on existing sessions. |
| Storage | **UNVERIFIED · BLOCKED** | Need bucket visibility, `storage.objects` policies, file lifecycle and authorized upload/download verification. No repository-managed buckets or object policies exist; the image input is a local preview and the catalog reads existing HTTPS image references. |
| Backup and recovery | **UNVERIFIED · BLOCKED** | Need current backup schedule, last restorable backup, PITR availability, a reviewed restore target, recovery time and recovery point objectives, and a restore drill plan. Database backups do not include Storage object bytes, so Storage protection needs separate evidence. [Supabase backup guidance](https://supabase.com/docs/guides/platform/backups) |

The local candidate sequence is verified to exist: **001** base schema/extensions, **002** initial RLS, **003** recursion and private-match fixes, **004** role and account guards, **005** contacts, **006** public facility view, **007** published slots/reservation. The prior local PGlite replay and strict-default catalog inspection apply to this unchanged fingerprint. They used an Auth shim and did not verify hosted feature behavior. No SQL was sent to the named project and no migration application was performed as part of this discovery.

**Access prerequisite** · Provide authorized read-only metadata access for the existing database in the local environment, or have an operator supply sanitized metadata exports through an approved channel. Use Dashboard access or redacted evidence for Auth, Data API exposure, Storage and backups that a database inspection alone cannot establish. A publishable key alone does not satisfy these prerequisites. Keep any credentials local and outside this report and chat. Do not initialize, link, repair or mutate the project just to collect evidence.

## Table and view grant matrix

**PARTIALLY VERIFIED.** The table names and effective local RLS are verified against the unchanged local chain. The live grants are **UNVERIFIED**. The last three columns are a **Phase 1 proposal**, not current grants. “Scoped command” means a narrow server-controlled path with active-account, role and ownership checks. It does not mean blanket access for a privileged key.

| Objects | Current repository policy or grant | Anonymous target | Authenticated target | Trusted server or operator target |
|---|---|---|---|---|
| `roles`, `permissions`, `role_permissions` | Super Admin read RLS; role resolution reads the protected profile | None | No direct access needed | Seed and provisioning maintenance; approved admin summaries only |
| `profiles`, `owners` | Self/admin row access; Auth trigger creates public-signup profile. Profile identity/status guards apply to protected fields. | None | Own limited account/contact and owner business fields; controlled update | Verified account status commands; purpose-limited admin projection; trusted Super Admin provisioning |
| `player_profiles`, `player_sport_positions` | Public row reads and self writes subject to base grants | Minimized player discovery, labels and publicly approved positions only | Approved public projection plus scoped own draft/preferences | Maintain protected eligibility and reliability; audited moderation |
| `facilities`, `facility_images`, `sports`, `amenities`, `facility_sports`, `facility_amenities`, `facility_slot_configs` | Public eligible rows/joins and owner/admin operations with generally implicit grants | Necessary public catalog columns or narrow projection | Public access plus authorized owned-facility data and scoped mutations | Taxonomy, verification and publication commands; private evidence stays separate |
| `facility_catalog` | Explicit SELECT for both browser roles. Invoker depends on the seven base relations in the preceding row. | Approved catalog only | Same public catalog; staff drafts use a different path | Review data shaping and legacy field compatibility; no privileged key needed for reads |
| `facility_blocked_slots`, `facility_booking_slots` | Public eligible blocked rows under grants. Published rows have explicit authenticated CRUD grants scoped by owner/admin policy. | Availability projection without private reason or creator | Owner’s scoped schedule commands plus public slot reads | Restrict high-risk timetable/approval operations and share booking transaction rules |
| `bookings` | Scoped player/owner/admin reads and updates. Direct interactive insert revoked. | None | Own or owned-facility history via limited fields; reserve/cancel/approve through guarded operations | Audited operational corrections, minimum internal visibility and immutable snapshots |
| `matches`, `match_members`, `match_invitations`, `match_private_details` | Listed public match SELECT columns. Tier 3 via membership/organizer conditions. Several mutation policies still depend on implicit grants. | Upcoming match DTO with coarse location | Participation projection and gated exact venue; scoped roster/invite/link transitions | Administrative oversight and verification with no automatic exact venue entitlement |
| `reviews`, `post_match_ai_feedback` | Published reviews public under grants; existing feedback scope author/admin; eligibility checks | Approved published and aggregate projection without private identifiers | Verified-member submission and own permitted feedback | Moderation and separately consented, purpose-scoped data exports |
| `promotions_events` | Active public rows; owner draft and admin changes | Approved publishes only | Owned-facility submissions or controlled drafts | Approval, state validation and transactional audit |
| `notifications` | Recipient-only policy applies broadly to own rows | None | Own read/dismiss operations only | Trusted event-driven insertion and delivery |
| `contact_requests` | Explicit authenticated SELECT with Super Admin RLS; submission via RPC | Submission only, with abuse controls | Submission only unless using an approved staff view | Restricted inbox actions and retention processing |
| `misconduct_reports`, `audit_logs` | Reporter/admin scope; report INSERT and audit INSERT policies rely on caller-supplied fields in part | None | Submit permitted reports with server-owned initial fields; approved own-case summary | Role-checked decisions and transactional audit writes; avoid arbitrary actor or event payloads |

For the catalog, test both the view and direct base reads. If the invoker requires a sensitive base column, replace or split the public projection instead of broadening table SELECT. Confirm the effect of inherited grants, PUBLIC default function execution and PostGIS-owned objects separately. [Supabase guidance on grants and RLS](https://supabase.com/docs/guides/api/securing-your-api)

### Functions and RPCs

| Local inventory | Current behavior | Proposed execution boundary |
|---|---|---|
| `current_user_role`, `is_match_organizer`, `is_confirmed_match_member`, `is_facility_owner` | Definer helpers with caller checks and restricted search paths. Browser roles currently have explicit execute. | Keep only the permission needed by policy evaluation. Move internal helpers out of exposed RPC schemas where compatible and document calls required by public policy evaluation. |
| `get_match_tier3_details` | Definer, explicit authenticated execute. Organizer and confirmed member checks. | Keep authenticated command with the active-role and participant checks. Keep administrator oversight separate. |
| `submit_contact_request`, `list_bookable_slots` | Definer RPCs for anonymous/authenticated callers. | Expose only the validated intake and minimal availability results. Preserve abuse controls and no actor/booking details in availability data. |
| `reserve_published_slot`, `save_published_slot` | Authenticated execution. Reservation is definer and requires Player. Saving is invoker and checks the owner. | Role-scoped app paths with necessary object grants only, locking and consistent state checks. |
| `enforce_booking_update_invariants`, `provision_account_profile`, `protect_profile_identity`, `protect_match_identity`, `protect_match_invitation_identity`, `protect_booking_payment_fields`, `protect_facility_verification` | Trigger functions, not application RPCs. Signup provisioning revokes browser execution. Other trigger functions may inherit execute privileges. Original booking trigger uses a wider search path than newer helpers. | Restrict trigger ownership and execution, pin safe search paths and qualify references. Make managed Auth provisioning depend on tested ownership and privileges. |

## P0 security blockers

| Blocker | Status and finding | Phase 1 plan |
|---|---|---|
| A · Data API grants | **VERIFIED locally.** Earlier strict-default replay lacked base grants for important queries while permissive replay passed. Target ACLs and gateway behavior remain unverified. | Make relation, view and function grants explicit. Narrow columns, test under strict and actual staging defaults, and review extension ownership/grants. |
| B · Active role and ownership | **VERIFIED by source.** Session verification checks active status, while several DB policies use row identity or existing ownership alone. This means application guards are not sufficient for direct API access. The role constraint and provisioning trigger exclude runtime Moderator/Guest account roles and restrict signup to Player or Owner. | Require independently verified identity, active role, authorized relation and permitted transition across commands/policies. Validate protected role/status fields and suspended/banned or wrong-role sessions. Preserve secure operator-only Super Admin provisioning. |
| C · Match privacy | **PARTIALLY VERIFIED.** Prior isolated tests covered some Tier 3 access. Legacy match columns coexist with private details, and public text is a separate exposure surface. Roster, invitations and booking linkage need lifecycle guards and parity with the existing tier rules. | Audit public free text and safe columns, authorize each tier and preserve the private-data boundary. Defer unapproved quorum/capacity workflow decisions; protect identities and canonical booking/venue write paths without changing UI semantics. |
| D · Public and protected fields | **VERIFIED by source.** Public Player row access, mutable internal profile fields, blocked-slot reason/creator fields, private phone under broad staff access, and review identifiers/text need explicit projection and column restrictions. | Establish public, personal, owner, staff and internal projections with narrowly scoped grants. Use verified eligibility and controlled writes, then test approved fields and absence of private fields. |
| E · Admin and audit integrity | **VERIFIED by source.** Most staff UI actions use fixture state. Some report and audit insert fields and promotion association changes lack authoritative command-side protection. | Validate the actual actor and allowed transitions, derive trusted metadata from the operation, bind business state change to its audit event where practical. Plan secure facility approve/suspend, user status, report and promotion paths. Keep admin UI outside this phase. |

## P1 risks and owner decisions

- **PARTIALLY VERIFIED** · Booking reservation and publish paths use a facility lock and confirmed overlap exclusion. Approval and block paths need a shared transaction model. Decide pending holds, expiry, cancellation and retry/idempotency before changing business behavior.
- **PARTIALLY VERIFIED** · Contact submission has a per-address limit, while durable abuse protections need design. Notification recipient writes are broader than read/dismiss. Review retention, consent withdrawal, deferred processing and audit access before exposing these workflows.
- **UNVERIFIED live** · Decide private Storage evidence access, upload/file limits, publication review, backup and retention. Require a restore plan and file recovery evidence before approval for any later operation.
- **PARTIALLY VERIFIED** · Confirm active staff access and separate MFA/recovery/provisioning procedures. Choose permitted public Player/review fields, exact-venue publication boundaries and approval/quorum rules without weakening existing privacy.

## Forward-only Phase 1 recommendation

1. Obtain owner approval for the smallest security scope and independently verify the staging metadata and migration ledger. Preserve 001–007, record dependencies and agree a recovery plan. Where live review is still blocked, do only approved local preparation and keep release gated.
2. Prepare environment-template/SDK mapping and database type workflow without changing the owner’s map configuration or placing privileged credentials in public variables. Generate types from the verified schema, while retaining existing handwritten UI DTOs.
3. Prepare additive migration drafts and regression tests for explicit grants, scoped helper execution, active roles and protected fields. Validate access from strict-permission databases and narrow projections for the catalog and private match information.
4. Prepare transactional, identity-derived admin commands and audit patterns. Protect business state and audit metadata, with no dashboard redesign. Use temporary compatibility reads and compensating changes that do not rewrite historical migrations or erase data.
5. Verify the expected matrix locally and then independently in approved staging. Cover anonymous/guest, two Players, two Turf Owners, suspended, banned, wrong-role and Super Admin. Test public fields, cross-account reads and writes, role/status mutation, unauthorized execution, reports and audit integrity, invalid/duplicate signup, sessions and expiration. For matches, test unrelated, invited, joined, confirmed, organizer and staff access separately. Preserve fixtures in explicit demo mode and verify no mock success replaces a failed connected operation.

## Verification and acceptance

| Evidence | Result |
|---|---|
| TypeScript | `node_modules/.bin/tsc.cmd --noEmit --incremental false` exited 0. |
| Application unit and fixture regressions | `npm.cmd test -- --reporter=dot` exited 0. All 112 tests passed in 11 files. Existing fixture and structural security tests do not establish live authorization. |
| Lint and production build | `npm.cmd run lint` exited 0 with the existing image warning in `ImageUploadField.tsx`. `npm.cmd run build` exited 0 and generated 29 static pages. The existing Next.js middleware deprecation warning remains. |
| Installed SDK, offline | Exit 0 for the server SSR and browser factory stub-transport checks. No actual credential or request to a remote endpoint was used. |
| Live tests and rollout | **UNVERIFIED · BLOCKED.** No authenticated calls, project changes or deployment. |

**Phase 0 report ready for owner review.** Repository discovery, blockers, the forward-only plan and the backup/restore readiness review are documented. Live evidence remains blocked. Phase 1 implementation and any live change require separate approval.
