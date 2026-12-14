# Supabase Phase 1 security implementation report

**2026-12-12 · Local implementation and verification complete · Staging unverified**

The owner authorized local preparation for the authorization foundation. Migrations 008 and 009 are forward-only drafts. Each migration uses one transaction and leaves existing rows in place. No hosted project was contacted or changed. Phase 2 has not begun.

## Source and migration fingerprint

Before editing, the sorted relative paths and bytes under `src`, `supabase` and `services` produced SHA-256 `90c2a47438058b8934d52c583db4296cba261ee998a84ac7f8450e1d9550b066`, matching the [Phase 0 discovery report](SUPABASE_PHASE_0_STAGING_DISCOVERY_REPORT.md). The checksums for 001–007 matched again after the edit.

| SQL file | SHA-256 |
|---|---|
| 001_initial_schema.sql | `8309e8f9f90caa265c72dc5ea3db52af83d3f4c6c7008d245b8a92d1aa186003` |
| 002_rls_policies.sql | `9166f92c62ce52cbad5039c82e3ee9d5f299e60b22f4eb86e4b1d0b0ccf160fd` |
| 003_security_rls_fixes.sql | `1f0d9ee1bebb3165f5c6dae99230db90e3f3d6cedac88c7927bc3b1141fd6d21` |
| 004_supported_roles_and_account_security.sql | `855afd5ffc7bb98f77e3422f795138474d2444098b68251ca140c371b4d87514` |
| 005_contact_requests.sql | `ce75a84041fe20014e5241e7b1ba70b9d8a5b44c9f534d7635267da771df6341` |
| 006_public_facility_catalog.sql | `e563607f90d9a0b07449826302ffc3657b57de3198b04c684d835a187eee72cc` |
| 007_published_booking_slots.sql | `0a4d05ba4ba85c155e8f8233f0cb1a733769bbf686af95ed0e7e96e8e551359a` |
| [008_data_api_authorization.sql](../supabase/migrations/008_data_api_authorization.sql) | `ad44fd4cfa4ea9da1e1fd466630b30616b878836dc47ca139b0daf383eb1f484` |
| [009_admin_authorization_commands.sql](../supabase/migrations/009_admin_authorization_commands.sql) | `85733b480eabc5144cc5680d08bb53b44106c7f4b1cba0e853090cc0ccfeafc0` |

## P0 implementation

| Blocker | Changes in the local draft |
|---|---|
| Explicit Data API grants | Revokes browser-role and PUBLIC relation and column grants across the application relations and regrants the catalog, account projections and approved RPCs deliberately. Catalog remains security-invoker. Internal role and ownership helpers are outside the API schema. The draft governs the existing app relations and functions. Hosted custom roles, default privileges, PostGIS objects, exposed schemas and API configuration require inspection. |
| Active account, role and ownership | Active users read and edit their own permitted profile fields. Player bookings are self-scoped, Turf Owner bookings are facility-scoped, and Super Admin has booking oversight. Publishing validates current ownership in SQL. Reservation validates active Player status and uses the existing booking rules. Booking status updates remain subject to the existing transition triggers and the existing application actions. |
| Match privacy and private venues | Tier 1 grants only upcoming coarse fields. Tier 2 returns the caller's participation status alongside coarse fields. Tier 3 requires an active Player who organized the match or has confirmed membership. Both the private-row and legacy-row venue paths are covered. Direct access to raw roster, invitations, free text, booking links, exact venue and meeting instructions is closed. Staff receives no automatic Tier 3 access. Match writes and UI connections are deferred. |
| Public DTOs and protected fields | Public player projection returns only username, display name and skill. Facility DTO keeps `ownerId` nullable and suppresses the account identifier. Catalog image rows exclude relative paths and known Supabase signed or authenticated Storage paths. Booking confirmation returns ID and status. Payment/reference fields, private phone reads, blocked-slot reasons and raw review records stay outside browser-role grants. Existing HTTPS image URLs still need a staging publication review. |
| Server-authorized admin and audit integrity | Staff command checks the current actor and locks the target. The command accepts facility approve/suspend, Player or Owner suspend/reactivate, report resolve/dismiss and promotion approve/remove. It checks promotion ownership before approval and keeps staff role changes, bans and appeals outside this command. The audit actor, target, before/after state and timestamp come from server/database state. A failed audit insert rolls back the state change. Audit entries are read-only to active staff through the API. Existing staff UI wiring and workflow policy review remain deferred. |

The application uses the publishable key first and accepts a legacy anon JWT as a fallback. Configuration with missing or invalid Supabase settings fails closed. Removing all Supabase settings deliberately selects fixture mode. Connected routes retain real booking history, personal account settings, the owner slot editor and the admin contact inbox. Fixture-only dashboard sections and Player/Match routes are separated until their authorized cutovers. Both locales retain the existing route structure. Places deduplication uses the catalog for the current mode. Map provider variables and the existing tile and directions configuration were left in place. The key setup follows the published key guidance. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)

## Verification evidence

| Check | Local result |
|---|---|
| `node_modules/.bin/tsc.cmd --noEmit --incremental false` | Passed. |
| `npm.cmd test -- --reporter=dot` | 118 tests passed in 12 files. Six new tests cover key selection, fail-closed catalog reads, staff command forwarding and the booking DTO. |
| `npm.cmd run lint` | Passed with one existing `no-img-element` warning in `ImageUploadField.tsx`. |
| `npm.cmd run build` | Passed. Next.js generated 29 static pages and emitted the existing middleware deprecation warning. |
| Local production HTTP smoke | 14 successful responses with the expected HTML locale across English and Bangla homepage, Discover, Matches, Players and the three dashboard entry points in fixture mode. |
| `node supabase/tests/run-phase-1-local.mjs` | Phase 1 SQL on 001–009 passed with strict grants and with broad starting grants, including legacy column grants. The existing account/privacy SQL suite passed independently on 001–007. |
| Hosted Supabase | Unverified. The SQL runner uses in-memory PostgreSQL with a synthetic Auth schema and JWT claim shim. Hosted PostgREST, Auth token verification and expiry, real session refresh, storage policies and any live data behavior still need staging checks. |

The SQL suites exercise Anonymous/Guest, two Players, two Turf Owners, suspended and banned accounts, wrong-role callers, active and inactive Super Admin, and unrelated, invited, joined, confirmed and organizer match access. They also exercise direct grant checks, cross-account booking writes, approved staff operations, an audit failure rollback, rejected staff registration and duplicate usernames. All test records and the test staff account exist only in isolated databases.

To reproduce the in-memory checks without changing the application dependencies, run from the repository root. The packages install under the ignored `node_modules` tree.

```powershell
npm.cmd install --prefix node_modules/.playfinder-db-check --no-save --package-lock=false @electric-sql/pglite@0.6.3 @electric-sql/pglite-postgis@0.3.3
node supabase/tests/run-phase-1-local.mjs
```

## Database type generation

The input is the verified local migration chain, with live schema comparison gated on staging access. Use Supabase CLI v3 in a disposable, unlinked workspace inside this repository with copies of 001–009. Record the CLI version and migration checksums. Start the isolated local stack and confirm that the local ledger contains exactly those versions. Then generate a candidate from its local PostgreSQL catalog. Run these commands from that disposable workspace after the migrations have replayed. Both commands target the local stack by default in CLI v3. [Supabase CLI v3 migration guide](https://supabase.com/docs/guides/local-development/cli/migrating-to-v3)

```powershell
supabase migration list
if ($LASTEXITCODE -ne 0) { throw "Local migration ledger unavailable" }
$types = supabase gen types typescript --schema public
if ($LASTEXITCODE -ne 0 -or !$types -or ($types -join "`n") -notmatch 'export type Database') {
    throw "Supabase type generation failed"
}
$types | Set-Content -Encoding utf8 database.generated.ts
```

Review the generated `Database` type for the catalog, account tables and RPC signatures. Then place the reviewed type at `src/lib/supabase/database.generated.ts`, parameterize the SDK factories and keep the UI DTOs as the serialization boundary. The CLI and local container runtime were unavailable in this workspace session. The generation procedure was prepared, and no generated type is included in this increment. [Supabase type generation guide](https://supabase.com/docs/guides/api/rest/generating-types)

## Changed files

| Files | Purpose |
|---|---|
| `.env.example`, `.gitignore` | Placeholder-only environment template and explicit allowlist entry for committing it. |
| `supabase/migrations/008_data_api_authorization.sql`, `supabase/migrations/009_admin_authorization_commands.sql` | Explicit ACL/RLS and narrow projections, followed by admin and audit commands. |
| `supabase/tests/phase_1_authorization.sql`, `supabase/tests/run-phase-1-local.mjs` | Actor matrix and isolated replay across three privilege baselines. |
| `src/lib/supabase/config.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/client.ts`, `src/middleware.ts` | Publishable/legacy key compatibility and fixture-mode detection. |
| `src/lib/auth/admin-operations.ts` | Server-side staff command adapter that uses the request identity. |
| `src/lib/data/services/account-bookings.ts`, `src/lib/data/services/booking-actions.ts`, `src/lib/data/services/public-facilities.ts` | Request session checks, scoped booking commands and explicit catalog DTO. |
| `src/app/[locale]/layout.tsx`, `src/app/[locale]/page.tsx`, `src/app/[locale]/facilities/[slug]/page.tsx` | Apply fixture boundaries to the provider, featured facilities, contact path and facility detail. |
| `src/app/[locale]/dashboard/page.tsx`, `src/app/[locale]/owner/dashboard/page.tsx`, `src/app/[locale]/admin/dashboard/page.tsx` | Render role-appropriate connected panels and retain fixture dashboards in demo mode. |
| `src/components/dashboards/ConnectedDashboard.tsx`, `src/components/dashboards/ContactRequestsPanel.tsx`, `src/components/dashboards/AdminDashboardContent.tsx` | Shared connected dashboard shell and shared contact panel. |
| `src/components/navigation/DashboardLayout.tsx`, `src/components/navigation/DashboardSidebar.tsx` | Limit connected navigation to implemented sections and hide the fixture facility picker. |
| `src/app/[locale]/players/page.tsx`, `src/app/[locale]/players/[username]/page.tsx`, `src/app/[locale]/matches/page.tsx`, `src/app/[locale]/matches/[matchId]/page.tsx`, `src/app/[locale]/matches/create/page.tsx` | Prevent fixture reads, fixture detail metadata and demo actions in connected mode. |
| `src/app/api/maps/places/route.ts` | Deduplicate Google Places candidates using the current mode's catalog. |
| `messages/en/admin.json`, `messages/bn/admin.json`, `messages/en/common.json`, `messages/bn/common.json` | Localized connected navigation and unavailable states. |
| `src/lib/__tests__/supabase-phase-1.test.ts` | Application-level environment and authorization boundary coverage. |
| `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`, `docs/SUPABASE_INTEGRATION_ROADMAP.md`, `docs/SUPABASE_PHASE_1_SECURITY_IMPLEMENTATION_REPORT.md` | Record scope, evidence, open gates and next steps. |

## Staging access and approval gates

1. **Read-only discovery.** Provide the explicitly identified staging project and an approved metadata-only connection or sanitized export. Verify deployed migration ledger, extension schemas and versions, exposed schemas, object owners, role memberships, table/column/function grants, default ACLs, RLS policies, Auth settings, Storage metadata and backup/restore readiness. Supply credentials via the approved secret channel. Keep service-role credentials out of the app and its logs. Reconcile any drift against 001–007 and review custom objects before submitting the drafts for approval.
2. **Staging test access.** Provide a staging publishable key through the approved environment, isolated test records and authorized test sessions for the actor matrix. Arrange access to an existing owner-controlled staging Super Admin or approve a separate provisioning procedure later. Confirm allowed test mailboxes and Auth callback URLs, then verify signup, login, confirmation, refresh, expiry, account status, store/network behavior, Data API schema refresh, Google provider behavior and browser-visible text in both locales.
3. **Separate approval for deployment.** Approve the exact 008 and 009 SQL files and checksums above, the named staging target and execution window, ledger reconciliation, backup verification and recovery plan. Applying 008 changes hosted grants and RLS and replaces the catalog and Tier 3 definitions. Applying 009 adds the staff command and audit access rules. Coordinate the staging app rollout and publishable-key setting with those migrations. The pre-Phase 1 app invokes the original reservation RPC, so the ACL change and app deployment require a coordinated cutover. Review a forward compensating migration with app rollback before any such window.
4. **Separate approval for staging mutations and configuration.** Creating or removing hosted test users and synthetic data, invoking staff or booking commands against staging records, changing hosted Auth, SMTP, Storage or API settings, and any Super Admin provisioning require individual scope approval. Production deployment requires its own authorization after staging verification. Booking and cancellation policy, match quorum, evidence publication, and Phase 2 module cutovers remain outside this increment.
