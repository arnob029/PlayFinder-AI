# PlayFinder AI · Phase 2C staging activation final gate review

**2026-12-12, Asia/Dhaka · Phase A — Staging Activation · NO-GO**

Target for a future approved run is `playfinder-ai-staging`, project reference `buoijjanorijrzdrpkcc`, at `https://buoijjanorijrzdrpkcc.supabase.co`. Native migration/ledger behavior and recovery remain unverified. The initial effective ACLs, extension placement and isolation controls still require authorized verification. The [operator checklist](PLAYFINDER_AI_PHASE_2C_OPERATOR_APPROVAL_CHECKLIST.md) identifies the evidence and approval needed.

## Verified local inventory

| Migration | SHA-256 |
|---|---|
+| `001_initial_schema.sql` | `8309e8f9f90caa265c72dc5ea3db52af83d3f4c6c7008d245b8a92d1aa186003` |
| `002_rls_policies.sql` | `9166f92c62ce52cbad5039c82e3ee9d5f299e60b22f4eb86e4b1d0b0ccf160fd` |
| `003_security_rls_fixes.sql` | `1f0d9ee1bebb3165f5c6dae99230db90e3f3d6cedac88c7927bc3b1141fd6d21` |
| `004_supported_roles_and_account_security.sql` | `855afd5ffc7bb98f77e3422f795138474d2444098b68251ca140c371b4d87514` |
| `005_contact_requests.sql` | `ce75a84041fe20014e5241e7b1ba70b9d8a5b44c9f534d7635267da771df6341` |
| `006_public_facility_catalog.sql` | `e563607f90d9a0b07449826302ffc3657b57de3198b04c684d835a187eee72cc` |
| `007_published_booking_slots.sql` | `0a4d05ba4ba85c155e8f8233f0cb1a733769bbf686af95ed0e7e96e8e551359a` |
| `008_data_api_authorization.sql` | `ad44fd4cfa4ea9da1e1fd466630b30616b878836dc47ca139b0daf383eb1f484` |
| `009_admin_authorization_commands.sql` | `85733b480eabc5144cc5680d08bb53b44106c7f4b1cba0e853090cc0ccfeafc0` |
| `010_owner_facility_persistence.sql` | `443084c4c33c0fa95ebc5b729dedc1a0a23e9f20403cc97376ca6e1e70edabe4` |

The inventory contains ten unique contiguous versions. All actual file bytes match the Phase 2A record for 001–009 and the Phase 2B fingerprint for 010. The local environment file is Git-ignored, points to the exact staging URL, and has a nonempty publishable-key entry with the expected prefix. The app selects the publishable variable ahead of the legacy anon key. Key acceptance was outside this review.

## SQL and application compatibility

- **001–007.** Migration 001 needs PostGIS, pgcrypto and btree_gist. Geography names and the UUID GiST operator class need to resolve on the migration session's actual search path. Migration 001 has no explicit RLS. 002 enables RLS on 18 named tables, and 003 adds protection for the lookup/join tables and Match private details. 004 pins account/security helpers, installs Auth provisioning and protected-field triggers, normalizes retired accounts, deletes unsupported roles and renames the moderation assignee column. An unexpected existing account, row or application relation stops the first installation pending reconciliation. 005 adds guarded contact intake. 006 is a security-invoker view and needs underlying relation access, which strict defaults do not provide until 008. 007 introduces the slot table and original reservation functions. Direct access must remain closed throughout these intermediate checkpoints.
- **008.** Catalogue and booking grants are explicitly scoped. Match access is split across public coarse fields, authenticated participation and private venue authorization. The invoker catalogue includes `active` and `under_construction` rows and excludes pending and suspended rows. Booking RPCs require `active`. The ACL sweep removes direct browser-role and PUBLIC privileges from the listed objects, including historical column grants. Effective inherited roles, creator defaults, and extension object ACLs need independent hosted inspection.
- **009.** The staff command uses `auth.uid()` and active Super Admin authorization, locks the target, and records one audit event in the same transaction. Audit visibility is staff-scoped and browser roles have no direct audit write. The hosted operator must confirm definer ownership and verify actual staff JWT attribution.
- **010.** Depends on base geography/taxonomy, account and protected-field triggers, 008's active-role helper and private schema, and the expected migration-owner context. Both functions pin search paths and grant EXECUTE to authenticated only. Create derives ownership from the session and stores `pending_verification`. Updates filter by ID and actor, preserve verification, slug and ownership, and replace only that facility's taxonomy associations within the save transaction. Reference inserts are conflict-safe. The server action validates Bangladesh area hierarchy, while SQL validates nonempty geography strings and coordinate bounds. Owner decisions on re-review after approved listing edits and optional media persistence remain open.
- **Commit and rollback.** Files 001–003 have no explicit outer transaction, while 004–010 include `BEGIN` and `COMMIT`. A SQL replay does not establish CLI commit/ledger coupling. Freeze both traffic and later pushes on any ambiguity, then inspect ledger and objects. Avoid blind replay, manual ledger rows, broad fallback grants, and legacy booking code after 008.

| Function or relation | Actual caller and validated contract |
|---|---|
| `list_owned_facilities()` → JSON array | `owner-facilities.ts` uses no argument and checks array shape. The Owner dashboard loads it for an Owner session. |
| `save_owned_facility(p_facility_id uuid, p_details jsonb)` → UUID | `owner-facility-actions.ts` sends both named inputs and checks the returned UUID. |
| `facility_catalog` | `public-facilities.ts` selects its named projection. The 008 view preserves the expected columns and returns null for `owner_id`. |
| `admin_apply_operation(p_operation text, p_target_id uuid, p_state text, p_reason text)` → void | `admin-operations.ts` passes all named arguments and checks the RPC error. `facility-review-actions.ts` selects the operation and states. |
| `list_bookable_slots(p_facility_id uuid, p_date date, p_duration_min integer)` → table | `booking-actions.ts` maps returned slot ID, formatted times, price and state. |
| `reserve_published_slot_summary(p_slot_id uuid, p_notes text)` → JSON object | Same service consumes `id` and `status`. No current app caller uses the revoked full-row reservation routine. |
| `save_published_slot(p_facility_id uuid, p_local_start timestamp, p_duration_min integer, p_price_paisa integer, p_slot_id uuid)` → UUID | Owner action sends the exact keys and checks the RPC error. |
| `list_own_published_slot_facilities()` → table | Owner dashboard consumes `id`, `name`, `iana_timezone` and nested `facility_booking_slots`. |
| `auth.users` provisioning trigger and profile reads | Registration uses `registration_role`, `display_name` and `account_name`. 004 provisions the Player/Owner and 008 limits profile access to the active caller. Hosted email confirmation and durable provisioning remain unverified. |

Source review found no signature mismatch in the scoped callers. Reviewed evidence includes the [Phase 2A rehearsal](SUPABASE_PHASE_2A_PRE_EXECUTION_REHEARSAL_REPORT.md), [Phase 2A runbook](SUPABASE_PHASE_2A_STAGING_DEPLOYMENT_RUNBOOK.md), [Phase 2B implementation](PLAYFINDER_AI_PHASE_2B_IMPLEMENTATION_REPORT.md), [Phase 2B readiness](PLAYFINDER_AI_PHASE_2B_STAGING_ACTIVATION_READINESS.md), [pilot plan](PLAYFINDER_AI_NEXT_IMPLEMENTATION_PLAN.md), [completion audit](PLAYFINDER_AI_FULL_PROJECT_COMPLETION_AUDIT.md), architecture and status documents, current source, and the [historical staging snapshot](SUPABASE_PHASE_1_5_STAGING_READ_ONLY_DISCOVERY_REPORT.md).

## Execution evidence

| Level | Evidence |
|---|---|
| PGlite SQL replay | **VERIFIED.** `node supabase/tests/run-phase-1-local.mjs` passed seven suite runs covering strict and inherited grants, historical schema and dedicated extension placement. |
| CLI help and file recognition | **VERIFIED.** Local Windows x64 CLI 3.6.0 and binary SHA-256 `3d6fa4ce6d9a7ad687ecc57d60694b2921170f06c87d796f444d9605b0e6d639`. Installed help confirms `--remote` and `--workdir` and push's `--dry-run` and `--skip-vault`. Phase 2B recorded loopback CLI recognition of 001–010 against empty history. [CLI database reference](https://supabase.com/docs/reference/cli/supabase-db-remote) |
| Native disposable execution | **BLOCKED.** Docker, Podman, PostgreSQL and psql were unavailable on PATH or in the checked standard locations. WSL reports uninstalled. The workspace has no `supabase/config.toml`, `supabase/config.jsonc` or local link marker. |
| Hosted remote dry-run | **NOT VERIFIED.** No hosted connection. |
| Hosted application of migrations | **NOT VERIFIED.** No hosted connection. |

Commands executed included document/source reads, `rg` inventory, a Node SHA-256 comparison and redacted environment check, `git check-ignore .env.local node_modules/.playfinder-cli`, `Get-FileHash`, `Get-Command`, `Test-Path`, `wsl.exe --list --quiet`, CLI `--version` and `migration list --help`, `node node_modules/typescript/bin/tsc --noEmit` (pass) and `npm.cmd test -- --reporter=dot` (128 passed across 15 files). The CLI `help db push` spelling returned top-level help with exit 1. The supported `db push --help` spelling printed command help and exited 0 without executing a push.

No push, dry-run operation, link, repair/reset, hosted SQL, hosted settings change, Auth or Storage mutation, or deployment ran. Neither hosted project was contacted. Application source, migrations and `.env.local` were outside this document-only change.

**NO-GO.** Native evidence, effective staging permissions, isolation, and a recovery drill are required. The owner should designate a disposable native Supabase rehearsal environment and operator so the exact chain and ledger failure handling can be verified before any hosted action. See the [checkpoint plan](PLAYFINDER_AI_PHASE_2C_MIGRATION_CHECKPOINT_PLAN.md).
