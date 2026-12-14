# PlayFinder AI — Migration 008 staging checkpoint preparation

**2026-12-14, Asia/Dhaka. Offline only. Hosted 008 is pending separate approval.**

## Basis and release

The saved staging evidence records exactly 001–007, the booking-slot table and three RPCs, six constraints, RLS and grants, and no browser booking INSERT. It does not list every live policy, effective membership or routine ACL required to clear 008. No staging connection was made to refresh those facts. [Staging 007 evidence](../dist/playfinder-ai-staging-checkpoint-007/single-session-20261213-191017-23520/verified-result.log) · [Postflight metadata](../dist/playfinder-ai-staging-checkpoint-007/single-session-20261213-191017-23520/postflight-results.log)

The new [001–008 release](../dist/playfinder-ai-migrations-001-008-85a5e71a9f60) and [prefix](../dist/playfinder-ai-prefix-001-008-85a5e71a9f60) preserve the exact applied 001–007 bytes and append the reviewed 008. The older 001–008 prefix uses the obsolete 006 hash starting with **e563607f**. The applied 006 begins **3b5e4acf**. The old prefix remains historical evidence. The [manifest](../dist/playfinder-ai-migrations-001-008-85a5e71a9f60/manifests/migrations.sha256) records all eight SQL hashes.

| Artifact | SHA-256 |
|---|---|
| Applied 006 | 3b5e4acfc4d46e5ab2981bf2569a8834bbb768e1b25614e21d8f1694006e6797 |
| Applied 007 | 0a4d05ba4ba85c155e8f8233f0cb1a733769bbf686af95ed0e7e96e8e551359a |
| Reviewed 008 | ad44fd4cfa4ea9da1e1fd466630b30616b878836dc47ca139b0daf383eb1f484 |
| Candidate manifest | 85a5e71a9f60b0b8e2023753bcd8436a328bb632d7bf905e15eaa30685cb952e |

008 uses the existing 29 public relations, the 31 policy names named in unconditional DROP statements, the reviewed 001–007 functions, PostGIS geography and geometry resolution, a security-invoker catalog with a stable projection, and a role capable of creating the private schema and changing involved objects. It closes broad relation and column grants, replaces policies and one existing view, changes selected definer settings, and adds narrower RPCs. It has no application-data backfill. [Reviewed SQL](../dist/playfinder-ai-prefix-001-008-85a5e71a9f60/supabase/migrations/008_data_api_authorization.sql) · [Prerequisite SQL](../dist/playfinder-ai-rehearsal-001-008-85a5e71a9f60/preflight.sql)

## Current frontend compatibility and regressions

| Surface | Expected at checkpoint 008 |
|---|---|
| Facility catalog, Home, Discover, facility detail | Current select fields fit the replacement view. Browser visibility remains active and under construction only, with a null owner UUID. The catalog relies on image RLS to hide non-HTTPS and known Supabase signed/authenticated image paths. A caller with BYPASSRLS can see paths the browser policy filters, including relative paths that the 007 view itself omitted. Test the public catalog with actual browser roles and keep privileged callers off the public route. [Catalog consumer](../src/lib/data/services/public-facilities.ts#L8) |
| Booking, profile settings and Player dashboard | The accessible slot-list RPC stays in place. The current booking UI gains its reservation-summary RPC. The old booking-row RPC loses browser EXECUTE. Active self-profile reads and the two allowed update columns fit the current settings code. Player booking reads/cancels and restrictive Owner responses are expected to work. Verify the booking-history PostgREST embedding of facility name and slug on the HTTP path. [Booking actions](../src/lib/data/services/booking-actions.ts#L30) · [Booking history](../src/lib/data/services/account-bookings.ts#L15) · [Profile settings](../src/lib/auth/profile-actions.ts#L20) |
| Player discovery and Matches | 008's new public legacy Player RPC is separate from the current directory/profile RPCs introduced by 011. It makes active player usernames, display names and skill levels available without the email-confirmation condition added by 012. Accept or contain that exposure before reopening the Data API. 008 provides coarse public Match reads and the two protected read projections. Current Match writes and organizer requests depend on 011. [Player reads](../src/lib/data/services/connected-players.ts#L41) · [Match reads](../src/lib/data/services/connected-matches.ts#L88) |
| Owner | The slot panel gains its list RPC and uses the reviewed definer slot command for writes. Direct slot and facility mutations lose browser grants. Owner facility listing, create and edit still require the 010 RPCs. [Owner dashboard](../src/app/%5Blocale%5D/owner/dashboard/page.tsx#L52) · [Owner facility data](../src/lib/data/services/owner-facilities.ts#L6) |
| Super Admin and public contact | 008 provides scoped contact inbox, pending facilities and booking reads, and retains public contact intake. Approval/rejection and other audited mutations require 009. The current server client uses the publishable key with the caller's session. It has no service-role fallback for these routes. [Super Admin dashboard](../src/app/%5Blocale%5D/admin/dashboard/page.tsx#L50) · [Admin calls](../src/lib/auth/admin-operations.ts#L16) · [Server client](../src/lib/supabase/server.ts#L9) |

Existing integrations using the old reservation RPC, direct slot/facility writes, raw player or match rows, or wider booking/profile columns can regress immediately. Current staging integration usage and deployed web artifact identity were outside this offline review. Inventory those callers before a hosted application or reopening.

## Offline rehearsal results

The final complete run used PostgreSQL 17.12 and the pinned native Supabase CLI 3.6.0 in a disposable container with network mode `none` and no published ports. Before each apply, the staged container files matched the manifest. The run restored only the blank local platform baseline, replayed 001–007, and passed the dependency gate and existing `account_and_privacy.sql` regression at that checkpoint. The next CLI invocation applied **008 alone** and recorded the exact 001–008 ledger. The repeat reported no pending migrations. [Final run evidence](../dist/playfinder-ai-rehearsal-001-008-85a5e71a9f60/local-run-ihvjeuW2) · [Local harness](../dist/playfinder-ai-rehearsal-001-008-85a5e71a9f60/rehearse.sh)

- The complete prior 001–007 ledger-row fingerprint and the synthetic pre-existing Owner profile, facility and image fingerprint were identical across the 008 apply. This verifies representative preserved rows in the disposable run. No current hosted rows were inspected.
- Read-only SQL passed the exact ledger, catalog and overlap-guard checks, expected RLS policy names/commands/roles, and the effective browser ACL and definer boundaries. The 008-only synthetic actor suite passed and rolled back its fixtures. The existing Phase 1 authorization suite and Owner persistence suite require later migrations and were outside the 008-only run.
- The local service role kept all measured effective permissions on existing tables, columns and routines. It had EXECUTE on the four new public RPCs via the native defaults. It had neither USAGE on the new private schema nor EXECUTE on its helpers. This snapshot does not establish the staging defaults. [Service-role comparison](../dist/playfinder-ai-rehearsal-001-008-85a5e71a9f60/local-run-ihvjeuW2/service-role.diff)
- The seven selected source suites passed all **61 tests**. These cover source-level account, authorization, Owner, discovery and connected client contracts. They do not verify a deployed build or live PostgREST. [Frontend test log](../dist/playfinder-ai-rehearsal-001-008-85a5e71a9f60/frontend-tests-20261214.log)
- Cleanup exited 0 with no disposable containers or volumes remaining. The source platform baseline and earlier rehearsal logs were preserved. [Cleanup evidence](../dist/playfinder-ai-rehearsal-001-008-85a5e71a9f60/local-run-ihvjeuW2/cleanup.log)

## Acceptance checklist

1. **Read-only preflight.** Bind the connection to the approved staging identity and exact 001–007 ledger. Verify the reviewed release hashes, relation and routine ownership, named policies, extensions and search path, booking overlap guard, default ACLs, inherited grants, API exposure, and operational isolation. Reuse the completed staging evidence for this candidate.
2. **Execution evidence.** Validate Gate J against the existing owner approval for 008 and its execution window under the [standing owner authorization policy](./PLAYFINDER_AI_OWNER_AUTHORIZATION_POLICY.md). Require a pinned CLI dry run containing exactly 008. Record successful application of exactly 008, with no role, seed or Vault action. Stop on discrepancies. Follow the reviewed checkpoint procedure and retain the 007 baseline. [Checkpoint plan](./PLAYFINDER_AI_PHASE_2C_MIGRATION_CHECKPOINT_PLAN.md)
3. **Read-only postflight.** Require ledger 001–008 with the expected names and unchanged full prior ledger rows. Compare the read-only outputs against the reviewed 008 definitions. The [postflight SQL](../dist/playfinder-ai-rehearsal-001-008-85a5e71a9f60/postflight.sql) checks the invoker catalog and exclusion guard, exact effective browser table and column rights and grant options, eight public RPC contracts, denied legacy routes, the private schema boundary, and routine owner/search paths. Review policy expressions and the effective [service-role metadata](../dist/playfinder-ai-rehearsal-001-008-85a5e71a9f60/service-role.sql) before and after. Verify role memberships and the API schema allowlist using separately authorized metadata access.
4. **Acceptance before reopening.** In an authorized read-only window, verify current Home/Discover/detail in both locales against the intended artifact, public catalog shapes and image filtering, coarse Match reads, active-account and scoped dashboard reads, and expected absence of later RPCs. Confirm the legacy Player RPC exposure decision. Verify the current booking history relationship over PostgREST. Local synthetic tests cover the underlying PostgreSQL boundary. Hosted actor writes, production cutover and settings changes remain separate decisions. [Rollback-only actor tests](../dist/playfinder-ai-rehearsal-001-008-85a5e71a9f60/synthetic-actors.sql)

**Current record:** The owner authorized only 008 on the pinned staging target. The staged baseline and [ACL evidence](../dist/playfinder-ai-staging-checkpoint-008/metadata-comparison-20261214-041254-671-bdt/staging-acl-only.json) and [owner-reported Data API isolation](../dist/playfinder-ai-staging-checkpoint-008/metadata-comparison-20261214-041254-671-bdt/owner-data-api-isolation-attestation.json) are retained. Reuse the existing owner decision when recording its apply scope and execution window. No hosted operation ran during the local governance repair.

## Owner procedure for read-only 008 identity

Use the [standing policy](./PLAYFINDER_AI_OWNER_AUTHORIZATION_POLICY.md) for current evidence. The checkpoint's v2 identity template records the actor as project owner. Fill in the name, five freshly observed Dashboard identity values, actual observation and attestation times, and a window of at most 30 minutes. Confirm the approved Session Pooler and pinned candidate before setting `authorized` to JSON boolean `true`. Existing v1 records are accepted within their original read-only scope and window.

From the repository root, validate offline during that window:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\dist\playfinder-ai-staging-checkpoint-008\run-read-only-comparison.ps1 -IdentityEvidencePath .\dist\playfinder-ai-staging-checkpoint-008\identity-evidence.json -ValidateOnly
```

For the Gate J check, use `-ValidateOnly -ApplyApprovalPath` with the canonical owner authorization record for operation `migration-apply` and work item `008_data_api_authorization.sql`. The runner binds that record to the actual pinned target and hashes and validates it locally. The apply authorization check uses its own execution window. The read-only identity file remains evidence for the completed comparison.

When the original apply window expires, follow the [shared refresh procedure](./PLAYFINDER_AI_OWNER_AUTHORIZATION_POLICY.md#refreshing-an-approved-migration-window) for the saved 008 apply approval. From the repository root, open an interactive Windows PowerShell session and keep the returned pin in that session:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -NoExit -Command { $refreshedSha256 = & .\tools\governance\Refresh-OwnerAuthorization.ps1 -EvidencePath .\dist\playfinder-ai-staging-checkpoint-008\metadata-comparison-20261214-041254-671-bdt\owner-migration-008-apply-authorization.json -ExpectedSha256 6914F80733DAF4B7E96CD51B41AEB3809FE4EE68D5D2AB5B5EE9BB44CBD33C4A }
```

In that same session, validate Gate J and the pinned local preflight:

```powershell
& .\dist\playfinder-ai-staging-checkpoint-008\run-apply-008.ps1 -ValidateOnly -RefreshedApprovalSha256 $refreshedSha256
```

For the separately initiated live comparison, omit `-ValidateOnly` to begin with the fixed catalog probe. It checks the read-only session, exact 001–007 ledger, saved scoped fingerprints, booking overlap guard, absence of direct browser booking INSERT, slot RLS and grants, and slot routine count. The pinned 007 catalog SELECT and shared process helper are reused. The password prompt is masked and the password is passed in the child environment. The runner reports a sanitized result. Full 008 acceptance still requires the remaining schema, effective grants and API exposure comparisons outlined above. Application requires separate approval.

## After a successful 007 baseline probe

Reuse the recorded ledger, catalog fingerprint and booking checks. In a current owner-attested window, run the same runner with `-RemainingMetadata` in place of `-ValidateOnly` to select the pinned [supplemental catalog query](../dist/playfinder-ai-staging-checkpoint-008/remaining-metadata.sql). It checks the affected objects and migration-role access, policy prerequisites, extensions and catalog projection. It captures role membership, explicit default ACL entries, effective schema/table/column/routine privileges and grant options, and the current absence of the legacy Player RPC. Review the ACL results against the disposable 007 baseline and the planned 008 revokes, including rights inherited through other roles and built-in defaults where explicit entries are absent.

For the same target and window, record the current Dashboard Data API enablement, exposed schemas and extra search path. Confirm the intended exposure of `public` and the exclusion of `app_private` from exposed schemas and the extra search path. Record operational isolation for API access, signup and external writers against the checkpoint plan. SQL role capability alone cannot establish the gateway configuration or application access. If the Data API serves `public`, record the owner's disposition before approval for the 008 legacy Player RPC, which can return active usernames, display names and skill levels without email confirmation. Use already permitted read surfaces for any needed HTTP evidence and keep user rows and tokens out of the record. Catalog image filtering and booking-history embedding require a separate HTTP check when the reviewed schema and artifact are in use.
