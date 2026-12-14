# Supabase Phase 2A pre-execution rehearsal

**2026-12-12 · Final deployment decision: NO-GO**

## Executive summary

The unchanged migrations 001–009 replayed successfully in three fresh in-memory PostgreSQL configurations. The existing SQL authorization suites, 19 targeted application tests, TypeScript and an offline production build passed. These checks establish local SQL and source compatibility. The build used fixture mode deliberately and provides no evidence of a connected staging deployment.

The critical blockers are the unavailable Supabase CLI and unverified native migration ledger behavior, unverified hosted extension placement and effective access, an unapproved isolation plan for the intermediate migrations, and an unapproved recovery choice and app cutover. This audit contacted neither hosted project and changed no hosted state.

## 1. Target and reviewed evidence

The only future target remains **`playfinder-ai-staging`**, reference **`buoijjanorijrzdrpkcc`**, URL `https://buoijjanorijrzdrpkcc.supabase.co`, Northeast Asia (Tokyo). Its identity comes from the staged Dashboard evidence collected in Phase 1.5. This rehearsal did not requery the Dashboard, database, or project API. The separate Production project was excluded.

All five requested documents were present and read. The older [Phase 1 staging identity report](SUPABASE_PHASE_1_STAGING_READ_ONLY_VERIFICATION_REPORT.md) describes an earlier target candidate. The [Phase 1.5 staging discovery](SUPABASE_PHASE_1_5_STAGING_READ_ONLY_DISCOVERY_REPORT.md) is the authoritative hosted snapshot for the new staging project. The [readiness report](SUPABASE_PHASE_2A_STAGING_MIGRATION_READINESS_REPORT.md), [proposed deployment runbook](SUPABASE_PHASE_2A_STAGING_DEPLOYMENT_RUNBOOK.md) and [Phase 1 security implementation report](SUPABASE_PHASE_1_SECURITY_IMPLEMENTATION_REPORT.md) provide the baseline and checksum manifest. Current migration and application source took precedence for behavior checked in this rehearsal.

## 2. Tooling and migration recognition

| Check | Status | Evidence |
|---|---|---|
| Available runtimes | **VERIFIED LOCALLY** | Node v26.13.1, npm 11.20.0, pre-existing `@electric-sql/pglite` 0.6.3 and `@electric-sql/pglite-postgis` 0.3.3. PGlite reported PostgreSQL 19.0. No `psql`, `postgres`, Docker or Podman found on PATH. No `C:\Program Files\PostgreSQL` directory found. |
| Supabase CLI binary/version | **BLOCKED** | No `supabase` executable on PATH, no `node_modules/.bin/supabase` or `supabase.cmd`, and no Supabase CLI package/script declared in the root manifest. The SDK versions do not establish a CLI version. |
| Local CLI configuration | **VERIFIED LOCALLY** | SQL files are in `supabase/migrations`. No `supabase/config.toml`, `supabase/config.jsonc` or `supabase/.temp/project-ref` found. No CLI config matching this workspace could be validated. |
| Naming, ordering and integrity | **VERIFIED LOCALLY** | Nine unique numeric prefixes, `001` through `009`, each followed by an underscore and name. Sorted order is contiguous. The local runner loaded all nine files. Every SHA-256 matched the previous manifest. |
| CLI migration recognition | **NOT VERIFIED** | No installed CLI recognized or parsed the short numeric filenames in this rehearsal. Static ordering and PGlite recognition are independent evidence. |
| Runbook syntax | **VERIFIED FROM SOURCE** for the runbook and its documented CLI v3 interface. **NOT VERIFIED** for an installed binary. | The runbook explicitly targets the staging reference, documents `--remote=<project-ref>`, `--dry-run` and `--skip-vault`, and avoids linking. The chosen pinned binary must recognize every filename and support those options before relying on the runbook. No `supabase db push` command ran. [Supabase CLI reference](https://supabase.com/docs/reference/cli/supabase-db-remote) |

## 3. Disposable local migration replay

**VERIFIED LOCALLY.** The checked-in `supabase/tests/run-phase-1-local.mjs` passed three cases. It ran `phase_1_authorization.sql` after 001–009 under strict grants, ran it again after broad starting grants plus historical column grants, and ran `account_and_privacy.sql` after the legacy 001–007 chain. The actor checks used synthetic rows, a stub `auth.users` table, and a session-claim implementation of `auth.uid()`.

A separate inline Node catalog probe loaded the exact files in order, captured metadata after every prefix, and passed three independent full replays.

| Local replay | Result |
|---|---|
| Strict table-grant baseline | 001–009 applied cleanly. With 008/009 in place, an anonymous SQL role read an approved synthetic facility through the invoker catalog. It received the expected coordinates and a null `owner_id`. |
| Broad creator defaults | 001–009 applied cleanly with default browser SELECT, INSERT, UPDATE and DELETE on new public tables. The final catalog probe passed. Interim ACL differences are recorded in the prefix matrix. |
| Dedicated extension schema | The same files replayed after preloading the required extensions into `rehearsal_extensions`, granting schema USAGE to browser roles, and including the schema in the migration search path. The final anonymous invoker view returned the synthetic coordinates. This is a local placement experiment. It is not a decision to place hosted extensions in that schema. |

The final catalog contained 28 application tables with RLS enabled and 41 public policies. `facility_catalog` had `security_invoker=true`. The GiST constraint was present. `save_published_slot` was SECURITY DEFINER. The staff RPC was owned by the local `postgres` role with `pg_catalog, pg_temp` pinned. Authenticated had no USAGE on `app_private`. The final public application definers used the expected pinned path in the inspected chain.

**NOT VERIFIED — REQUIRES SEPARATE AUTHORIZATION.** The fixture runtime does not reproduce managed Supabase Auth, JWT issuance, SMTP, the PostgREST schema cache and role flow, the hosted migration actor, the hosted automatic RLS event trigger, or the managed extension package and permissions. Hosted behavior cannot be inferred from the structural and actor checks.

### Extension and transaction findings

| Item | Locally verified evidence | Deployment implication |
|---|---|---|
| `postgis`, `pgcrypto`, `btree_gist`, `plpgsql` | Local versions were PostGIS 3.7.0, pgcrypto 1.4, btree_gist 1.9 and PL/pgSQL 1.0. 001 installed the first three into `public` with the baseline session. The dedicated schema variant retained its explicitly preloaded placement. The earlier hosted snapshot recorded pgcrypto 1.3 in `extensions`, PL/pgSQL 1.0, and neither PostGIS nor btree_gist. | Hosted install permission, placement, owner, extension-member ACLs and operator visibility remain **NOT VERIFIED — REQUIRES SEPARATE AUTHORIZATION**. The local extension versions and owner are synthetic. |
| Migration search path | With PostGIS preloaded into a schema excluded from the migration search path, 001 stopped with `42704` and no partial app base tables. Including that schema in the path allowed the chain to advance. | Gate on the actual migration session path and privileges. The prior Dashboard's extra API search path does not establish the migration session path. |
| Confirmed booking exclusion | A synthetic overlapping confirmed booking was rejected with `23P01`. An adjacent confirmed booking and an overlapping pending booking were accepted. | This confirms the local UUID/range exclusion behavior and its confirmed-only scope. Hosted operator classes, isolation behavior and concurrency still need an authorized test. |
| Invoker grant dependency | The strict baseline's anonymous view query after 006 failed with `42501` despite the view grant. The final view query with 008 grants passed. | A created view does not establish catalog access. Isolate the intermediate versions. |
| Failure before commit | In a separate scratch database, an implicit DDL batch with a deliberate later error rolled back its test table. Running unchanged 008 out of order in a separate empty setup failed because its prerequisites were absent. After rollback, neither `app_private` nor its objects remained. | This measures PostgreSQL behavior with the local runner, without certifying how a chosen CLI sends its statements. |
| Failure after explicit commit | A separate synthetic `BEGIN`/DDL/`COMMIT` unit retained the committed test table after a later deliberate error. No CLI ledger was present or created. | An exit failure can coexist with committed objects. No Supabase CLI ledger behavior was emulated or verified. A production-grade runner rehearsal must cover interrupted execution and a potential object/ledger split. |

## 4. Prefix security exposure

Counts are **VERIFIED LOCALLY** through metadata and illustrate the tested grant baselines. An ACL alone does not bypass RLS. The risk column combines observed privileges with policy and function behavior **VERIFIED FROM SOURCE**. Local data was synthetic and the platform automatic RLS event trigger was absent from the shim. This is an isolation matrix, not a claim that staging currently exposes records.

| Migration prefix | Exposure or risk | Who could access it | Required isolation | Severity |
|---|---|---|---|---|
| 001 | 25 tables, none with migration-defined RLS. Broad defaults made all 25 readable to anon, including private profile, match, payment and audit columns if records exist. Strict defaults gave no browser table read. | Guest/authenticated under broad grants. | Block ordinary app and direct API traffic before the first file. Keep external signup and data entry out during preload. | Critical |
| 001–002 | RLS on 18/25 tables and 21 policies. Broad defaults left 7 tables readable to anon without RLS. Public raw player/position policies permit more fields where grants exist. Earlier match and booking policies are insufficient for the final contract. `current_user_role` has default effective EXECUTE and no pinned function-local path. | Browser roles under their grants, with staff/owner paths still immature. | Keep the entire intermediate API closed. | Critical |
| 001–003 | RLS on 26/26 and 59 policies. Direct match exact-venue grants narrowed in the tested baselines. Public match description may contain venue text. Earlier definer role, organizer, member and owner helpers retain browser EXECUTE and a broader path. Tier 3 staff paths and broad profile/table ACLs differ from 008. | Guest can access public projections and the early helpers. Earlier authenticated and staff policies may allow broader access. | Keep isolated. No imported venue, user or booking data. | High |
| 001–004 | Active-role checks and provisioning guards improve caller scoping. Checked grants still retain raw player details and match description under applicable policies. Old per-table mutations remain possible where granted. The booking trigger still uses its legacy definer path. | Public readers and authenticated actors under intermediate policy/grant rules. | Continue isolation and keep unapproved signup out. | High |
| 001–005 | 27/27 tables with RLS and 60 policies. Deliberately public contact submission starts here, with validation and email-based throttling. Inbox is staff-filtered through authenticated table SELECT. Prior prefix risks remain. | Guest/authenticated can submit if the API is open. Active staff can read. | Keep isolated. No unsolicited hosted contact submissions. | High |
| 001–006 | Catalog projected owner identifier and raw image paths. Under strict grants the anonymous invoker view failed. Under broader grants row rules can permit catalog access before final minimization. | Browser roles with qualifying grants and rows. | Do not publish the catalog during this interval. | High |
| 001–007 | 28/28 tables with RLS and 60 policies. Availability becomes public. Authenticated receives the original booking-row reservation RPC; active Player checks apply. Owner/admin slot-table CRUD and older application contracts still exist under policy. | Guest for availability, eligible Players for reservation, scoped authenticated Owner/admin for slot access. | Keep legacy and current app traffic off until security and compatible app cutover. | High |
| 001–008 | 28/28 with RLS and 41 policies. Old booking-row reservation EXECUTE removed. Minimized projections and scoped booking/slot APIs enabled by the final allowlist. Contact intake and public Player list remain intentional. The list can include an active profile before email confirmation because its predicate does not check confirmation. | Guest limited public interfaces, signed-in active roles as authorized. | Keep isolated through 009 and effective-grant checks. Decide public Player listing behavior before any real identities. | High for cutover |
| 001–009 | 28/28 with RLS and 41 policies. Staff command is callable through authenticated EXECUTE and checks active Super Admin before writing. No direct browser audit mutation in the test. Custom-role/default and extension ACLs remain separate trust assumptions. | Active Super Admin only for successful command writes. Read-only audit projection for active staff. | Open only approved test access after role, API and recovery gates. | High until hosted acceptance |

In the final local chain, anon retained EXECUTE for `list_bookable_slots`, `list_public_players` and `submit_contact_request`. Authenticated additionally had the authorized match, owner and summary-reservation RPCs, and in 009 the guarded staff command. The catalog still exposes authorized media-path columns through its RLS. Staff contact email reads remain RLS-filtered. Browser ACL revocation for enumerated objects does not reconcile inherited custom roles, future default ACLs or objects owned by extensions. [Supabase Data API security](https://supabase.com/docs/guides/api/securing-your-api)

## 5. Application compatibility after 008

**VERIFIED FROM SOURCE.** No active application call site invokes the old `reserve_published_slot` RPC. The remaining old-name calls are internal SQL delegation in [008, line 185](../supabase/migrations/008_data_api_authorization.sql#L185) and the **legacy SQL test** in [account_and_privacy.sql, line 111](../supabase/tests/account_and_privacy.sql#L111), which runs after 001–007. No incompatible current application call site was found.

| Connected flow | Exact call site | Finding |
|---|---|---|
| Player booking | [FacilityDetailsPageContent.tsx, line 109](../src/components/facility/FacilityDetailsPageContent.tsx#L109) → [booking-actions.ts, line 34](../src/lib/data/services/booking-actions.ts#L34) | The UI calls the server action, which checks the role and calls `reserve_published_slot_summary`. The application consumes booking ID and status. The targeted mock checks and local SQL actor suite cover the corresponding contract. |
| Public availability | [FacilityDetailsPageContent.tsx, line 66](../src/components/facility/FacilityDetailsPageContent.tsx#L66) → [booking-actions.ts, line 18](../src/lib/data/services/booking-actions.ts#L18) | Calls the retained `list_bookable_slots` RPC. Connected errors cannot be validated by demo rows. |
| Owner facilities and slots | [Owner dashboard page, line 49](<../src/app/[locale]/owner/dashboard/page.tsx#L49>), [PublishedSlotsPanel.tsx, line 23](../src/components/dashboards/PublishedSlotsPanel.tsx#L23) and [booking-actions.ts, line 54](../src/lib/data/services/booking-actions.ts#L54) | Uses `list_own_published_slot_facilities` and retained `save_published_slot`. The dashboard consumes the owned-facility array and the scoped booking service. |
| Booking history and catalog | [account-bookings.ts, line 15](../src/lib/data/services/account-bookings.ts#L15) and [public-facilities.ts, line 112](../src/lib/data/services/public-facilities.ts#L112) | Uses explicit allowed fields and facility FK embedding. The local invoker view test confirms SQL-layer access. Hosted PostgREST relationship/result behavior and hidden-facility metadata are still to be checked. |

**VERIFIED LOCALLY.** The current source builds and the post-008 SQL interfaces function locally. The build had the three Supabase inputs explicitly empty in its child process after an offline preflight. It exercised compilation, TypeScript and static route generation. It did not exercise a connected build or use fixtures as evidence of a live call. The connected Player and Match routes remain deliberately unavailable where unwired. The older, separately built app is incompatible across the 008 boundary because its original RPC EXECUTE is revoked. Treat app and schema as a compatible pair before opening staging.

## 6. Migration 009 administrative security

**VERIFIED FROM SOURCE.** The `admin_apply_operation(text,uuid,text,text)` definer derives the actor from Auth, requires an active Super Admin, checks the target and permitted state, locks target rows, validates facility/owner association before promotion approval, and writes a derived audit record in the domain transaction. Promotion removal can handle a stale owner association. Facility activation/suspension, Player/Owner suspension/reactivation, report resolution/dismissal and promotion approval/removal remain the defined operations. Staff provisioning and connected dashboard mutation controls are outside the implemented path. The adapter at [admin-operations.ts, line 16](../src/lib/auth/admin-operations.ts#L16) has no live UI caller.

**VERIFIED LOCALLY.** The existing SQL suite denied unauthorized actors and raw audit writes, checked scoped success and attribution, rejected a mismatched promotion approval, and demonstrated domain rollback when audit insertion failed. The public-grants sample did not test every possible inherited role or privileged service path. Hosted ownership/search path, real staff provisioning, JWT roles, direct PostgREST denial, linked grants and audit durability remain **NOT VERIFIED — REQUIRES SEPARATE AUTHORIZATION**. Review promotion timing and facility/owner status rules and which operations require reasons before inviting real staff or using real moderation data.

## 7. Recovery and rollback readiness

**REQUIRES OWNER APPROVAL.** The earlier staging inspection showed no application relations or buckets and no scheduled backups or PITR on its Free Plan. That does not establish that all managed data/settings can be discarded. The owner must classify staging as disposable or non-disposable before deployment.

- **Disposable.** Record explicit permission to abandon or rebuild that exact staging target, acceptable downtime, and a reproducible staging-only baseline. Even an empty rebuild must account for authentication settings, roles, allowed redirects, and migration provenance. Any hosted recreation needs a separate approval and target check.
- **Non-disposable.** Require an approved encrypted and access-controlled logical export of the database schema/data and evidence that required role/ACL and migration metadata are captured. Record relevant platform, Auth and Storage configuration through approved redacted channels, including needed Auth metadata in the authorized backup boundary. When buckets exist, back up object bytes separately and document policy/metadata recovery. Set retention, verification hashes, recovery time and recovery-point limits, and custodian responsibility.
- **Both cases.** Rehearse restoration on a separate disposable environment before relying on it. Verify schema/ledger agreement and checksums, role-specific RLS/column grants, catalog and booking RPC behavior, staff/audit isolation, Auth callback/refresh, and applicable Storage access. Neither a logical export nor a restore rehearsal was performed here.
- **On failure.** Freeze writes and compare actual catalog and ledger before any retry. 008 changes compatibility through revocation. Rolling back only application code can restore the obsolete reservation caller and break booking. Re-isolate until a compatible app or an approved forward correction is ready. Preserve 009 audit events and use reviewed compensation for legitimate reversals. Do not manually mark migrations applied. [Supabase backup scope](https://supabase.com/docs/guides/platform/backups)

## 8. Commands and test evidence

| Actual command or local operation | Result |
|---|---|
| PowerShell `Get-Content`, `Get-ChildItem`, `Get-Command`, `Test-Path`, `Select-Object`; `rg -n`; `git check-ignore -v -- .env.local`; `git ls-files -- .env.local`; targeted `git status --short` | Read required documents, migration/package sources, available tooling and exact RPC call sites. `.env.local` remained ignored and untracked. No key values were read to output or copied. |
| Inline Python `python -` | Verified the required documents and all nine migration SHA-256 hashes against the manifest. Verified report references and deliverable integrity. |
| `node --version`, `npm.cmd --version`, and local Node package metadata inspection | Reported local tool versions without contacting package registries. |
| `node supabase/tests/run-phase-1-local.mjs` | Three local SQL replay/authorization cases passed. |
| Two inline `node -` PGlite diagnostics | The first captured prefix ACLs/RLS, three fresh final schemas and failure/commit behavior. The second exercised missing PostGIS search-path visibility, strict 006 denial, and the booking exclusion. Expected negative assertions passed. The literal migration files were read without transformation. No ad hoc test script was added to source. |
| `npm.cmd test -- src/lib/__tests__/supabase-phase-1.test.ts src/lib/__tests__/security-regression.test.tsx --reporter=dot` | **19 passed in 2 files.** Existing fixtures and stubs only. |
| `node_modules/.bin/tsc.cmd --noEmit --incremental false` | Passed. |
| Inline Node offline preflight and `node <resolved Next.js CLI> build` with empty child Supabase settings | Passed. 29 static pages generated. Existing Next.js middleware deprecation warning. The connected artifact and browser E2E were outside this check. |

## 9. Outstanding gates and final decision

1. **BLOCKED.** The approved CLI and its local configuration were unavailable. Exact filename recognition, flag support, durable ledger recording, transaction handling and interrupted-file recovery must be rehearsed with a pinned compatible binary.
2. **NOT VERIFIED — REQUIRES SEPARATE AUTHORIZATION.** Hosted PostgreSQL and extension availability, migration schema/search path, managed trigger interaction, effective custom/default grants and Data API exposed schema names must be reconciled for the actual staging project.
3. **REQUIRES OWNER APPROVAL.** Approve direct API and signup isolation through 009, the coordinated app/schema cutover and the exact reopen plan. Review whether public Player visibility before email confirmation is acceptable before adding real accounts.
4. **REQUIRES OWNER APPROVAL.** Choose disposable or non-disposable staging and approve the corresponding tested recovery prerequisites. Separately authorize synthetic actors, secure staff access and any hosted integration tests. No access credentials are requested by this report.

**Final decision: NO-GO.** Critical deployment safety remains unverified. No hosted Supabase resource was contacted or changed. No CLI push, dry run, installation, migration on staging, ledger edit, settings change or Phase 2B operation occurred. Application source, migrations 001–009 and `.env.local` were left unchanged.
