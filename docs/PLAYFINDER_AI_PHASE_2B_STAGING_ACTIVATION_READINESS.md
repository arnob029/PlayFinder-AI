# PlayFinder AI · Phase 2B staging activation readiness

**2026-12-12 · NO-GO for hosted execution pending owner approval**

Authorized staging target for a future approved run is `playfinder-ai-staging`, reference `buoijjanorijrzdrpkcc`, URL `https://buoijjanorijrzdrpkcc.supabase.co`. Identity and metadata below come from the [Phase 1.5 Dashboard discovery](SUPABASE_PHASE_1_5_STAGING_READ_ONLY_DISCOVERY_REPORT.md) and the [hosted connectivity check](SUPABASE_STAGING_HOSTED_CONNECTIVITY_REPORT.md). No hosted endpoint was queried during this increment. Recheck the identity, ledger and baseline immediately before any approved action.

## CLI and migration fingerprints

The pinned Supabase CLI **3.6.0** was installed project-locally in ignored dependency space. Initial sandbox execution hit CLI home-directory initialization, and approved execution then confirmed `--version` and `migration list --help`. The Windows x64 binary SHA-256 was `3d6fa4ce6d9a7ad687ecc57d60694b2921170f06c87d796f444d9605b0e6d639`. Root manifests and lockfiles were outside this installation. [Supabase CLI v3 migration guide](https://supabase.com/docs/guides/local-development/cli/migrating-to-v3) · [Pinned npm package](https://www.npmjs.com/package/supabase/v/3.6.0)

```powershell
npm.cmd install --prefix node_modules/.playfinder-cli --no-save --package-lock=false --registry=https://registry.npmjs.org supabase@3.6.0
$playfinderCli = (Resolve-Path 'node_modules/.playfinder-cli/node_modules/@supabase/cli-windows-x64/bin/supabase.exe').Path
Get-FileHash -Algorithm SHA256 -LiteralPath $playfinderCli
& $playfinderCli --version
& $playfinderCli migration list --help
```

The installed binary listed every actual workspace file, **001 through 010 in order**, against an empty in-memory PGlite database over `127.0.0.1`. The output reported ten local entries and an empty target history. This verifies CLI filename recognition and the list interface. The SQL regression harness applied the chain separately, without native push or ledger creation. Native push commit/ledger behavior, failure after a file commit, managed-role privileges and hosted extension placement remain unverified.

| Order | Exact file | SHA-256 | Expected checkpoint |
|---|---|---|---|
| 001 | `001_initial_schema.sql` | `8309e8f9f90caa265c72dc5ea3db52af83d3f4c6c7008d245b8a92d1aa186003` | Base relations and extensions |
| 002 | `002_rls_policies.sql` | `9166f92c62ce52cbad5039c82e3ee9d5f299e60b22f4eb86e4b1d0b0ccf160fd` | Initial row security and policies |
| 003 | `003_security_rls_fixes.sql` | `1f0d9ee1bebb3165f5c6dae99230db90e3f3d6cedac88c7927bc3b1141fd6d21` | Historical security fixes |
| 004 | `004_supported_roles_and_account_security.sql` | `855afd5ffc7bb98f77e3422f795138474d2444098b68251ca140c371b4d87514` | Supported roles, account provisioning and match boundaries |
| 005 | `005_contact_requests.sql` | `ce75a84041fe20014e5241e7b1ba70b9d8a5b44c9f534d7635267da771df6341` | Contact intake |
| 006 | `006_public_facility_catalog.sql` | `e563607f90d9a0b07449826302ffc3657b57de3198b04c684d835a187eee72cc` | Facility catalogue |
| 007 | `007_published_booking_slots.sql` | `0a4d05ba4ba85c155e8f8233f0cb1a733769bbf686af95ed0e7e96e8e551359a` | Published slots, reservation and overlap protection |
| 008 | `008_data_api_authorization.sql` | `ad44fd4cfa4ea9da1e1fd466630b30616b878836dc47ca139b0daf383eb1f484` | Explicit grants and RLS, private helpers, minimized DTOs and reservation summary |
| 009 | `009_admin_authorization_commands.sql` | `85733b480eabc5144cc5680d08bb53b44106c7f4b1cba0e853090cc0ccfeafc0` | Active staff command and atomic audit event |
| 010 | `010_owner_facility_persistence.sql` | `443084c4c33c0fa95ebc5b729dedc1a0a23e9f20403cc97376ca6e1e70edabe4` | Private Owner details and guarded create/edit RPCs plus reference labels |

Checksums for 001–009 match the reviewed [Phase 2A runbook](SUPABASE_PHASE_2A_STAGING_DEPLOYMENT_RUNBOOK.md). The last hosted snapshot showed no app relations or migration ledger, with pgcrypto in `extensions` and PostGIS and btree_gist absent. That baseline explains the previous `PGRST205` catalogue result. Tool-generated ledger entries only follow successful execution. Compare each applied version/name and actual objects against its checkpoint. A ledger version alone does not verify file contents.

## Required isolation, permissions and cutover

1. **Verify prerequisites and choose recovery.** Verify the same staging reference in the Dashboard and confirm the actual migration-role permissions, available PostGIS, pgcrypto and btree_gist versions, extension ownership/schema and visibility to the migration session, access to Auth objects, and UUID GiST operator-class resolution. Both public and dedicated extension placement passed locally with the matching search path. Confirm browser-role memberships, inherited grants, default ACLs and exposed schemas from the hosted baseline. Confirm the dedicated private schema stays outside the Data API. Use an approved disposable local platform-equivalent runner for native ledger and interrupted migration rehearsal before approving execution.
2. **Isolate staging before 001.** Verify targeted closure of the direct staging Data API and signup, plus maintenance for frontend and workers. The staging publishable key previously reached the Auth settings endpoint. Web maintenance alone cannot isolate direct API requests. The local inherited-defaults variant shows why 001 warrants full isolation before RLS and final grants are present. Keep isolation through verified 008 and 009, and through 010 if the Owner editor is in this cutover. Record settings and read back the effective controls with the owner.
3. **Advance one approved cumulative prefix at a time.** Verify prerequisites and compare actual RLS, object owners, ACLs, function grants/search paths and ledger after each checkpoint. Stop on any mismatch. Migration 006 alone is insufficient under strict defaults. 008 establishes the final public catalogue grants and removes browser execution of `reserve_published_slot`. The current app calls `reserve_published_slot_summary` and `list_own_published_slot_facilities`; verify `list_bookable_slots` and `save_published_slot` with their existing app signatures and the expected callers. 009 supplies staff review. 010 must pass before the new Owner editor is opened. Never reopen legacy booking traffic against the 008 boundary.
4. **Pair the app and schema, then reopen in steps.** Authorize the staging app deployment independently, setting the build's public Supabase variables to this staging reference. Verify the anonymous empty catalogue and negative permission cases, then proceed to authorized synthetic actor tests, then invited real participants. Verify Owner submit → pending → staff review and audit → approved Discover → slot publish → Player booking and durable history in both locales.

## Recovery and exact proposed commands

The last Dashboard check found no scheduled backup or PITR on the Free plan. Require an explicit owner decision that this target is disposable, or an approved, restore-tested recovery artefact covering the database and any required Auth/Storage data and settings. On a failed file or ambiguous commit, preserve isolation, compare actual changes and ledger, and escalate a reviewed forward correction or approved recovery. Avoid retries against an uncertain ledger.

For a later approved operator only. Run from an isolated, checksum-verified working directory containing every already-applied file plus only the next approved file. Obtain staging-only credentials through the approved secret channel. The local inventory verified `migration list` syntax; push flags are documented and were not exercised. [Supabase CLI database commands](https://supabase.com/docs/reference/cli/supabase-db-remote)

```powershell
& $playfinderCli migration list --workdir $playfinderApprovedPrefix --remote=buoijjanorijrzdrpkcc
& $playfinderCli db push --workdir $playfinderApprovedPrefix --remote=buoijjanorijrzdrpkcc --dry-run --skip-vault
# Require exactly the next approved version and explicit operator approval before continuing.
& $playfinderCli db push --workdir $playfinderApprovedPrefix --remote=buoijjanorijrzdrpkcc --skip-vault
& $playfinderCli migration list --workdir $playfinderApprovedPrefix --remote=buoijjanorijrzdrpkcc
```

Approval is required for the exact migration prefix including separate acceptance of 010, any staging Auth/Data API isolation and reopening settings, extension prerequisites, recovery plan, native push rehearsal, privileged staff testing, test data, and application cutover. The operator must stop if the selected prefix, target, permissions or recovery evidence changes. No push, hosted SQL, linking, repair, reset, project mutation or deployment ran during Phase 2B.
