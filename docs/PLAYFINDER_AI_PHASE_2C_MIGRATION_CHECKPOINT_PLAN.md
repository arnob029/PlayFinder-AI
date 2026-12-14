# PlayFinder AI · Phase 2C migration checkpoint plan

**2026-12-12, Asia/Dhaka · `playfinder-ai-staging` · `buoijjanorijrzdrpkcc` · NO-GO**

Use the exact 001–010 filenames and SHA-256 manifest in the [final gate review](PLAYFINDER_AI_PHASE_2C_FINAL_GATE_REVIEW.md). The plan below is for a future separately authorized operator. The review executed only local reads, hash verification, CLI help, TypeScript and local tests. It executed no hosted SQL, dry-run, push, link, reset, repair, settings change or deployment.

## Sequence and evidence

1. Close the [operator checklist](PLAYFINDER_AI_PHASE_2C_OPERATOR_APPROVAL_CHECKLIST.md) through recovery and isolation. Verify target identity from the Dashboard and approved operator connection before enabling any command. Read managed baseline metadata before 001. Stop on unexpected ledger rows, app objects, unapproved existing data, an unknown migration owner or any inability to verify direct API and signup isolation.
2. Rehearse cumulative prefixes using the pinned native CLI on a disposable platform-equivalent stack and a secret-free workspace. Start with a blank ledger. Rehearse per-file commit and ledger recording with unchanged migration bytes. In a second throwaway test, use separate sacrificial migration files to test failure before commit and interruption between a commit and ledger confirmation. Record PostgreSQL version, extension versions/schema, runner role, effective defaults, SQLSTATE, actual ledger and catalogue afterward. Re-run a verified prefix to confirm the ledger yields no pending files. Confirm the approved recovery can restore a known baseline.
3. Prepare a fresh working directory per checkpoint containing only the approved cumulative prefix beneath `supabase/migrations`. Hash the staged files. Exclude unrelated config and assets, seeds, custom role scripts, Vault inputs and link metadata. Keep the app, Data API, signup and writers closed for all ten checkpoints when staging the Owner pilot. Use secure staging-only operator credentials. Move to the next checkpoint only after reviewing both the exact new ledger version/name and that checkpoint's expected objects and privileges.

### Future operator commands

The [standing owner authorization policy](./PLAYFINDER_AI_OWNER_AUTHORIZATION_POLICY.md) applies to each checkpoint and separately authorized phase. Validate the exact owner apply scope with the shared local check before these commands. Preserve the checkpoint-specific dry run, recovery plan, and postflight.

For a renewed window at checkpoint 008, 009–012, or a later migration, use the [owner window refresh procedure](./PLAYFINDER_AI_OWNER_AUTHORIZATION_POLICY.md#refreshing-an-approved-migration-window). Validate with the original and refreshed pins as well as the reviewed expected scope before any hosted command.

The local 3.6.0 help verified the flags. These are proposed commands for use after the relevant approvals only. Consult the [CLI database reference](https://supabase.com/docs/reference/cli/supabase-db-remote).

```powershell
# Assign $playfinderCli and $playfinderApprovedPrefix to the verified local paths.
# Use the owner record and trusted expected scope for this one checkpoint.
& .\tools\governance\Test-OwnerAuthorization.ps1 -EvidencePath $playfinderOwnerEvidence -ExpectedScopePath $playfinderTrustedScope
& $playfinderCli migration list --workdir $playfinderApprovedPrefix --remote=buoijjanorijrzdrpkcc
& $playfinderCli db push --workdir $playfinderApprovedPrefix --remote=buoijjanorijrzdrpkcc --dry-run --skip-vault
# Stop if any file other than the next approved version is pending.
# An authorized human operator reviews the plan and confirms execution.
& $playfinderCli db push --workdir $playfinderApprovedPrefix --remote=buoijjanorijrzdrpkcc --skip-vault
& $playfinderCli migration list --workdir $playfinderApprovedPrefix --remote=buoijjanorijrzdrpkcc
```

No `--include-all`, `--include-roles` or `--include-seed`. Use the ledger relation and version/name metadata from the native rehearsal. If the relation does not exist before 001, record its absence and cross-check that the app schema is empty. Store hashes outside the ledger, which records versions and names and does not independently certify these local digests. If CLI displays no names, verify them using the separate authorized catalogue query after checking the ledger columns.

### Checkpoint expectations

All rows require the same approved isolation and effective-role checks. Establish PostGIS, pgcrypto and btree_gist by 001 and confirm their expected placement, visibility and ACLs at subsequent checkpoints, especially PostGIS dependencies at 006, 008 and 010. Each row's stop triggers the recovery procedure below.

| Prefix | Objects and expected RLS | Privileges and function expectations | Evidence / stop condition |
|---|---|---|---|
| 001 | Base app tables include profiles, facilities, sports, bookings, matches and audit. The file does not explicitly enable RLS. Platform auto-RLS may apply. | Actual creator defaults apply until later ACL work. | Verify extensions, operator class, booking GiST exclusion and table ownership. Stop on missing extension paths, unreviewed defaults/ownership or failed isolation. |
| 002 | RLS enabled on 18 named app tables, historical policies and role helper. | Creator defaults may still expose residual relations and routine execution. | Compare relation RLS and policy names with 002; require isolation. Stop on a missing policy or unexpectedly privileged actor. |
| 003 | RLS on seven additional lookup/join tables and new `match_private_details`. Booking invariant trigger and Match Tier 3 protections. | Scoped Match columns and Tier 3 EXECUTE replace historical access. Some transitional definer paths use `public, pg_temp`. | Verify new relation/policies, trigger, grants and helper paths against 003. Stop on recursive policy, exposed exact venue, or missing booking invariants. |
| 004 | Supported role guard, Auth and identity triggers, active-account helpers and renamed moderation assignee. RLS policies revised. | Role helpers pin `pg_catalog, pg_temp`. Only Player/Owner can be publicly provisioned after approval to reopen Auth. | Verify triggers including on `auth.users`, role constraint and zero unexpected role/account changes. Stop on provisioning conflict, surprise data normalization, or owner mismatch. |
| 005 | `contact_requests`, index, RLS and staff policy. | Guarded contact RPC executable by both browser roles. Authenticated SELECT is staff-filtered. | Verify index, policy, stable expected ACLs and definer owner/path. Stop on exposed sender rows or direct browser write. |
| 006 | `facility_catalog` is an invoker view with spatial, pricing, image and taxonomy dependencies. RLS remains on underlying tables. | View SELECT is granted to the browser roles. Strict defaults may deny its invoker reads until 008. | Check dependencies and `security_invoker=true`. Stop if the view cannot resolve its columns or geometry functions. Hold access closed even if reads happen to work. |
| 007 | Published slots table, RLS, slot/config identity FK and three RPCs. | Historical owner/staff slot policy and authenticated writes remain until 008. Direct booking insert grant is revoked. Original reservation executable by authenticated at this prefix only. | Verify signature/return types, constraint, role execution and RLS. Stop on booking concurrency guard or ACL drift. |
| 008 | `app_private`, final catalogue, scoped booking/profile/contact policies, coarse and private Match surfaces plus new summary RPCs. | Confirm narrow column and EXECUTE grants, no browser direct slot/facility writes and no browser execution of old reservation. Definer owners/search paths match. | Compare effective, not just explicit, ACLs. Verify private schema not exposed, minimized projection and role permissions. Stop on denied expected reads or unexpected protected access. |
| 009 | Staff command and staff-only audit policy. | Authenticated may call the guarded command. Only active Super Admin can succeed and read scoped audit projection. Direct browser audit inserts remain denied. | Verify exact signature/owner/path, effective EXECUTE and both audit ACL and policy. Defer hosted actor mutations to an approved synthetic test window. Stop on any direct audit write or unexpected callable path. |
| 010 | Private Owner detail view and two RPCs. Existing facility RLS and public catalogue policy remain. | Only authenticated can execute. Active Owner checks and per-row ownership remain enforced. No direct writes to facility/joins. | Verify private view ACL/dependencies, result/argument shapes, taxonomy conflict behavior and preserved publication state. Stop on unexpected namespace access, actor-scope failure, or changed public visibility. |

### Migration 007 owner/operator identity evidence

For previously recorded 007 evidence, use the [historical P01 amendment](./PLAYFINDER_AI_PHASE_2H_1_PRESERVATION_EVIDENCE_RECONCILIATION.md#owner-approved-p01-amendment-for-staging-migration-007) for this single checkpoint. Make a local copy of the [evidence template](../dist/playfinder-ai-staging-checkpoint-007/identity-evidence.template.json). Fill in the operator and actual execution window, using timestamps with seconds and an explicit offset (for example, `YYYY-MM-DDTHH:MM:SS+06:00`) or UTC `Z`. During that window, record the authenticated Dashboard URL and actual observation time and fill in the target fields from that observation. Use the exact endpoint spelling in the approved template. Set `authorized` to `true` and record `attestedAt` only after confirming the identity, pinned hashes and metadata-only access for this execution.

When a second approved reference is available, append a second entry with `kind` set to `approved-connection-metadata`, a distinct non-secret source citation, its actual observation time, and the same five target fields. Leave the unavailability reason empty. If no current second reference is available, keep the Dashboard entry alone and explain the reason in `secondReferenceUnavailableReason`. Each observation must be within the execution window and no later than the attestation. Keep credentials out of the evidence file. Supply it with `-IdentityEvidencePath` to the single-session runner. The runner verifies the evidence before the password prompt, records its hash, and rechecks the same evidence immediately before any push. The CLI must still confirm ledger 001–006 and list only 007 in the dry run. A separate read-only catalog and ledger query verifies the result.

### Metadata queries for an authorized operator

These are proposed SELECTs only. Run the same sanitized extracts on the native rehearsal and the staging checkpoint only when authorized. Compare against the manifest and baseline; keep identifiers and credentials of actual users out of evidence.

```sql
SELECT current_setting('server_version') AS version,
       current_setting('search_path') AS migration_search_path, current_user AS migration_role,
       to_regclass('supabase_migrations.schema_migrations') AS ledger;
-- Only when the ledger exists and the native rehearsal confirms these columns:
SELECT version, name FROM supabase_migrations.schema_migrations ORDER BY version;

SELECT e.extname, e.extversion, n.nspname, pg_get_userbyid(e.extowner) AS owner
FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
WHERE e.extname IN ('postgis', 'pgcrypto', 'btree_gist') ORDER BY e.extname;
SELECT conname, pg_get_constraintdef(oid) AS definition
FROM pg_constraint WHERE conrelid = to_regclass('public.bookings') AND contype = 'x';

SELECT n.nspname, c.relname, c.relkind, pg_get_userbyid(c.relowner) AS owner,
       c.relrowsecurity, c.relforcerowsecurity, c.reloptions,
       has_table_privilege('anon', c.oid, 'SELECT') AS anon_table_select,
       has_table_privilege('authenticated', c.oid, 'INSERT,UPDATE,DELETE') AS authenticated_can_write
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname IN ('public','app_private') AND c.relkind IN ('r','p','v','m') ORDER BY 1,2;
SELECT schemaname, tablename, policyname, roles, cmd, qual, with_check
FROM pg_policies WHERE schemaname IN ('public','app_private') ORDER BY 1,2,3;
SELECT n.nspname, c.relname, a.attname, r.rolname,
       has_column_privilege(r.oid, c.oid, a.attnum, 'SELECT') AS can_select,
       has_column_privilege(r.oid, c.oid, a.attnum, 'UPDATE') AS can_update
FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid
JOIN pg_namespace n ON n.oid = c.relnamespace CROSS JOIN pg_roles r
WHERE n.nspname IN ('public','app_private') AND c.relkind IN ('r','p','v','m')
  AND r.rolname IN ('anon','authenticated') AND a.attnum > 0 AND NOT a.attisdropped
ORDER BY 1,2,3,4;
SELECT n.nspname, p.proname, pg_get_function_arguments(p.oid) AS arguments,
       pg_get_function_result(p.oid) AS result, pg_get_userbyid(p.proowner) AS owner,
       p.prosecdef, p.proconfig, has_function_privilege('anon',p.oid,'EXECUTE') AS anon_exec,
       has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated_exec
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname IN ('public','app_private') ORDER BY 1,2,3;
SELECT r.rolname, n.nspname, d.defaclobjtype, d.defaclacl
FROM pg_default_acl d JOIN pg_roles r ON r.oid = d.defaclrole
LEFT JOIN pg_namespace n ON n.oid = d.defaclnamespace ORDER BY 1,2,3;
SELECT member.rolname AS member, granted.rolname AS granted_role, m.admin_option, m.inherit_option, m.set_option
FROM pg_auth_members m JOIN pg_roles member ON member.oid = m.member
JOIN pg_roles granted ON granted.oid = m.roleid ORDER BY 1,2;
SELECT event_object_schema, event_object_table, trigger_name, action_timing, event_manipulation
FROM information_schema.triggers WHERE event_object_schema IN ('public','auth') ORDER BY 1,2,3,5;
SELECT schemaname, viewname, definition FROM pg_views
WHERE (schemaname,viewname) IN (('public','facility_catalog'),('app_private','owner_facility_details'));
```

Supplement with effective schema USAGE, sequence/function ACLs, column grants and creator privileges as relevant. Confirm the actual migration connection's search path separately from the Data API extra search path. The Dashboard exposed schema allowlist needs its own authorized readback.

### Stop and recover

Stop at the first unexpected file, ledger divergence, ACL drift, object collision, error or traffic exposure. Preserve isolation, stdout sanitized of secrets, last validated prefix and actual catalogue/ledger evidence. If the transaction fully rolled back and the ledger confirms no advancement, require an authorized correction and a rehearsed retry. If any commit or ledger record is ambiguous, hold both app and migration activity while reviewing an approved forward correction or the selected recovery route. A disposable replacement requires a fresh identity and approvals. Never fabricate ledger records, apply all files blindly, or loosen RLS to restore compatibility.

After all approved checkpoints, run the approved actor matrix against the correct artifact and reference. Open traffic in the sequence defined by the [operator checklist](PLAYFINDER_AI_PHASE_2C_OPERATOR_APPROVAL_CHECKLIST.md).
