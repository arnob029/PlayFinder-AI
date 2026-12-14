# PlayFinder AI — Phase 2E offline release seal

**2026-12-13, Asia/Dhaka.** Offline release sealed. Hosted preservation and activation remain **NO-GO**. Target identity for a later approved window is `playfinder-ai-staging`, ref `buoijjanorijrzdrpkcc`, branch `main`. The recorded `main PRODUCTION` badge referred to the staging project's main branch. Current target and branch readback remain pending. [Recorded staging identity](./SUPABASE_PHASE_1_5_STAGING_READ_ONLY_DISCOVERY_REPORT.md)

## Sealed release

- [Offline release directory](../dist/playfinder-ai-phase-2e-aa2b3804d5343549/) and [SEAL.sha256](../dist/playfinder-ai-phase-2e-aa2b3804d5343549/SEAL.sha256). Full seal SHA-256 is `aa2b3804d534354936d1c15a9afac6c77fb74f6eb903a297f3590716129a2357`.
- The 189 payload entries are exactly ten SQL files under `supabase/migrations/`, 172 source files under `website/`, the pinned Windows x64 CLI and its platform reference, two approved manifests, and three local build evidence files. The release excludes seeds, role scripts, migration test fixtures, environment files, CLI link/cache state, and deployment bundles.
- The verifier checked exact file membership and each digest twice, then PowerShell independently checked the seal hash and read-only flags on all 190 files. The content-addressed path and read-only file flags guard against routine modification. The full seal digest must be recorded independently in the approval record to detect replacement. Windows file flags can be changed by a privileged user. A signed or write-once store is a separate control.

| Input | Verified identity |
|---|---|
| Migration payload | Exactly 001–010. Each filename and hash matches the [Phase 2C manifest](./PLAYFINDER_AI_PHASE_2C_FINAL_GATE_REVIEW.md#verified-local-inventory). The original [migrations.sha256](../dist/playfinder-ai-phase-2e-aa2b3804d5343549/manifests/migrations.sha256) was copied byte-for-byte. Its SHA-256 is `ffb80dc2f89c27c01a305bffb4c264240c8149a4d8e6dbee741506be2e837dc6`. |
| Supabase CLI | Included Windows x64 3.6.0 binary, SHA-256 `3d6fa4ce6d9a7ad687ecc57d60694b2921170f06c87d796f444d9605b0e6d639`. The [CLI reference](../dist/playfinder-ai-phase-2e-aa2b3804d5343549/tools/supabase/cli-reference.json) pins the previously verified Linux x64 3.6.0 binary to `3451936986c6d57470abe8237dbb8cfc4e7bf503aa37be23dc1ee2c672c6da5b`. Linux operators must verify their binary against that digest before use. |
| Website source | Base commit `4940fc1a321983cf88c6653fcefdf4a48635bf72` plus the exact 172-file working-tree snapshot recorded by the original [website.sha256](../dist/playfinder-ai-phase-2e-aa2b3804d5343549/manifests/website.sha256). Both the repository files and pre-existing same-drive Phase 2D build source matched `e98c5dedd4395ebb81b1a27c6d2ad8121f9ee264c966d3c510e623c8b06f8f1e`. The sealed copy came from that verified build source. A checkout of the commit alone omits the candidate changes. |
| Local build evidence | Copied the exact [Phase 2D report](../dist/playfinder-ai-phase-2e-aa2b3804d5343549/evidence/phase-2d-preservation-release-readiness.md) and its surviving fixture-build `BUILD_ID` and app-route manifest. Report SHA-256 `4d7332941fc177f06c082ddd0f5a5d8f35a176d797d72e4c0f878e31170d3a87`. Fixture build ID `SZQ1v8YLShhj_GGb7-wOc`. The evidence-file hashes were recorded at seal time. Phase 2D verified TypeScript, 130 tests, lint, and an offline Webpack fixture build. No build was rerun here. |

The fixture build ID identifies the local compilation. Deployment parity requires the approved, production-configured build digest and an independently verified digest or artifact attestation for the deployed staging website. Both remain open. The release contains source and evidence for that comparison.

## Future preservation inventory — metadata-only

**NOT YET VERIFIED.** The operator must obtain written approval for this read-only window, confirm the Dashboard and database target identify the same project and branch, and use an existing authorized aggregate/metadata access path. If that path is unavailable, stop for a separate access decision. Use the owner's approved secret manager or connection broker, with time-limited staging-only access and an operator-local PostgreSQL service alias `playfinder-staging-inventory`. Keep credentials out of commands, chat, reports, and the release. Capture sanitized counts and settings metadata only. No diagnostic output should include user records, identity payloads, object names, policy bodies, job definitions, or secret values.

**Proposed command for the approved operator. It was not executed in Phase 2E.**

```sh
psql -X -v ON_ERROR_STOP=1 'service=playfinder-staging-inventory' <<'SQL'
BEGIN READ ONLY;
SET LOCAL statement_timeout = '30s';
SET LOCAL lock_timeout = '2s';

SELECT current_setting('server_version') AS server_version,
       to_regclass('public.facilities') AS facilities,
       to_regclass('public.facility_catalog') AS facility_catalog,
       to_regclass('supabase_migrations.schema_migrations') AS application_ledger;
SELECT to_regclass('supabase_migrations.schema_migrations') IS NOT NULL AS has_app_ledger \gset
\if :has_app_ledger
SELECT version, name FROM supabase_migrations.schema_migrations ORDER BY version;
\endif
SELECT count(*) AS non_extension_application_relations
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname IN ('public','app_private')
  AND c.relkind IN ('r','p','v','m','f','S')
  AND NOT EXISTS (
    SELECT 1 FROM pg_depend d
    WHERE d.classid = 'pg_class'::regclass AND d.objid = c.oid
      AND d.objsubid = 0 AND d.deptype = 'e'
  );

SELECT count(*) AS auth_users FROM auth.users;
SELECT count(*) AS auth_identities FROM auth.identities;
SELECT count(*) AS storage_buckets FROM storage.buckets;
SELECT count(*) AS storage_objects FROM storage.objects;

SELECT c.relname AS relation, c.relrowsecurity AS rls_enabled,
       count(policy.oid) AS policy_count
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
LEFT JOIN pg_policy policy ON policy.polrelid = c.oid
WHERE n.nspname = 'storage' AND c.relname IN ('buckets','objects')
GROUP BY c.relname, c.relrowsecurity
ORDER BY c.relname;

SELECT tablename, cmd, permissive, count(*) AS policy_count
FROM pg_policies
WHERE schemaname = 'storage'
GROUP BY tablename, cmd, permissive
ORDER BY tablename, cmd, permissive;

SELECT to_regclass('cron.job') IS NOT NULL AS has_cron_jobs \gset
\if :has_cron_jobs
SELECT count(*) AS scheduled_jobs, count(*) FILTER (WHERE active) AS active_jobs
FROM cron.job;
\endif
COMMIT;
SQL
```

Use authorized read-only Dashboard or control-plane views for the following. Missing visibility or query denial means **unknown**, and a successful aggregate count of zero applies only to the verified target and scope.

- **Auth.** Record enabled provider types, signup/invitation/confirmation flags, and sanitized redirect origins or route labels. Keep provider secrets, email credentials, tokens, and query strings out of evidence.
- **Storage.** Record policy coverage and intended actor roles from approved metadata, plus recovery coverage for objects if present. Keep filenames, content, signed URLs, and policy bodies out of the report.
- **Integrations.** Record aggregate job, queue and webhook counts, enabled states, dependencies by label, and the responsible pause/resume owner. Include Realtime, direct writers, and any separately exposed gateway. Exclude payloads, endpoints with tokens, and definitions. Verify backup and PITR availability from current records.

## Operator approvals and execution gates

- [ ] **Preservation.** Approve the named read-only operator, target and branch, aggregate scope, credential channel, and retention of sanitized evidence. Confirm the expected empty application baseline and classify managed Auth, Storage, integrations, and settings for preservation.
- [ ] **Recovery.** Either expressly classify staging as disposable and approve a rehearsed recreation route, or verify an encrypted, restore-tested backup covering required database and ledger state, managed Auth, Storage metadata and object bytes, privileges, and settings. A replacement project needs fresh identity approval.
- [ ] **Maintenance.** Approve an execution operator and window. Verify direct Data API and other enabled gateway isolation, suspend Auth provisioning, pause the frontend and previews, drain background writers, and record the controls for reopening. Check managed extension placement, the real migration role, and effective privileges before 001.
- [ ] **Migrations.** Approve the full seal digest and the exact 001–010 sequence. Keep traffic closed through 010. Apply one reviewed prefix at a time with the native CLI, matching each actual ledger row to its objects and effective grants. Reference [Phase 2C checkpoint commands](./PLAYFINDER_AI_PHASE_2C_MIGRATION_CHECKPOINT_PLAN.md).
- [ ] **Interruption.** Any failure, unexpected baseline or privilege, isolation loss, or ledger/object mismatch stops advancement. The 010 rehearsal showed that a cancelled ledger insert can leave the Owner routine and taxonomy committed while the ledger ends at 009. Freeze activity and compare the ledger against the views, both Owner RPCs, grants, and taxonomy baseline before considering recovery. A split requires the approved recovery path. A retry requires independent confirmation that both schema and ledger remain at the prior approved checkpoint and explicit operator approval.
- [ ] **Bounded verification.** Approve the compatible connected build and its digest. Reopen only the intended API for anonymous verification of `facility_catalog`, then test Home and Discover at `/bn`, `/en`, `/bn/discover`, and `/en/discover`. Require HTTP 200 and a localized catalog or empty state without catalog errors. An empty catalog is sufficient for initial restoration. Any synthetic publication, broader role/booking checks, and further reopening require approved scope. [Reopening checklist](./PLAYFINDER_AI_PHASE_2C_OPERATOR_APPROVAL_CHECKLIST.md)

**Next action.** Obtain owner approval for the **metadata-only preservation inventory** on the named staging branch. Keep writes, migration application, settings changes, and cutover outside that approval. Once preservation, recovery, and isolation are accepted, request the separate 001–010 and bounded smoke-test approval. This is the shortest path to restoring connected Home and Discover.

## Commands executed and decision

```powershell
Get-Content -Encoding UTF8 docs/PLAYFINDER_AI_PHASE_2D_PRESERVATION_RELEASE_READINESS_REPORT.md -TotalCount 65
Get-Content -Encoding UTF8 docs/PLAYFINDER_AI_PHASE_2C_FINAL_GATE_REVIEW.md -TotalCount 28
git --no-optional-locks rev-parse HEAD
git --no-optional-locks status --short --ignored -- dist .next
git --no-optional-locks -c core.safecrlf=false diff --check
node 'C:\Users\User\AppData\Local\Temp\playfinder-phase2e-a3mcxvn4.rty\seal.cjs' create
node 'C:\Users\User\AppData\Local\Temp\playfinder-phase2e-a3mcxvn4.rty\seal.cjs' verify 'D:\Playfinder_AI\dist\playfinder-ai-phase-2e-aa2b3804d5343549' 'aa2b3804d534354936d1c15a9afac6c77fb74f6eb903a297f3590716129a2357'
Get-FileHash -Algorithm SHA256 -LiteralPath 'D:\Playfinder_AI\dist\playfinder-ai-phase-2e-aa2b3804d5343549\SEAL.sha256'
$all = @(Get-ChildItem -LiteralPath 'D:\Playfinder_AI\dist\playfinder-ai-phase-2e-aa2b3804d5343549' -Recurse -File -Force)
$all.Count
@($all | Where-Object IsReadOnly).Count
```

The creation script used Node file hashing and exclusive writes, checked the Phase 2C rows and Phase 2D manifests before copying, set each file read-only, and verified the complete directory before publication by local rename. Read-only PowerShell probes also hashed the retained Phase 2D manifests and fixture metadata and the pinned Windows executable before sealing. No hosted connection, SQL, CLI execution, migration, deployment, environment-file or secret access, source or SQL edit, or Git mutation occurred.

**GO** for the sealed offline release and review of the metadata-only inventory request. **NO-GO** for hosted execution or declaring deployed website parity.
