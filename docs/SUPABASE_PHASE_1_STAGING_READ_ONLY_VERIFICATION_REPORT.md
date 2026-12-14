# Supabase Phase 1 staging read-only verification

**Inspection timestamp** · 2026-12-12 17:48 Asia/Dhaka (UTC+06:00)  
**Outcome** · **BLOCKED** after Dashboard identity verification

## Project identity and inspection boundary

| Status | Evidence |
|---|---|
| **VERIFIED** | An existing authenticated Supabase Dashboard session showed the project `playfinder-ai`, reference `rylgyfhwhqkzfijqhpgj`, and endpoint `https://rylgyfhwhqkzfijqhpgj.supabase.co`. These match the owner-supplied identity in [Phase 0](SUPABASE_PHASE_0_STAGING_DISCOVERY_REPORT.md). The Dashboard displayed the branch label **`main PRODUCTION`**. |
| **NOT VERIFIED** | A separate staging branch or project reference and its authorized use. The overview showed “No branches” in its recent-branch card. That card is not a complete branch inventory. The `PRODUCTION` label alone does not establish how the owner uses the environment. |
| **BLOCKED** | Authorization covers staging only. The Dashboard label could not be reconciled with that scope. Inspection stopped on the overview. The workspace exposed no configured Supabase connection, metadata export, linked CLI target, or Supabase connector. The available Dashboard session established identity only. |

Hosted observation was limited to the project overview. No hosted SQL or RPC was executed, and no user record, app row, or Storage file was read. No migrations, settings, grants, roles, or objects were changed. Local review covered 001–009, the Phase 0 and Phase 1 reports, and the connected booking call sites. The two SQL drafts were left untouched.

## Migration ledger comparison

**VERIFIED** locally. All nine SHA-256 checksums match the [Phase 1 implementation report](SUPABASE_PHASE_1_SECURITY_IMPLEMENTATION_REPORT.md). **NOT VERIFIED** on the hosted side. The Dashboard overview displayed “No migrations” in the last-migration card. The ledger was not opened or queried. The card cannot establish whether individual versions are present or whether SQL was installed outside the ledger.

| Local version | Expected baseline | Hosted ledger and object parity |
|---|---|---|
| 001 | Initial relations, constraints and extensions | **NOT VERIFIED** |
| 002 | Initial row-level security policies | **NOT VERIFIED** |
| 003 | RLS fixes, private match details and transition guards | **NOT VERIFIED** |
| 004 | Supported account roles, provisioning and current authorization helpers | **NOT VERIFIED** |
| 005 | Contact request intake | **NOT VERIFIED** |
| 006 | Invoker facility catalog | **NOT VERIFIED** |
| 007 | Published slots, reservation and slot editor RPCs | **NOT VERIFIED** |

## Hosted metadata findings

| Area | Status and needed evidence |
|---|---|
| Extensions, schemas, object owners and Data API exposure | **BLOCKED.** Need Postgres version, extension versions and schemas, object owners, schema privileges, and the effective Data API schema list and search path. |
| Table, column, sequence and function grants | **BLOCKED.** Need explicit ACLs and effective permissions for `anon`, `authenticated`, `PUBLIC` and inherited custom roles. Include grants on objects outside the draft's list where their schemas are exposed. |
| Default privileges and custom memberships | **BLOCKED.** Need default ACLs by creator role and schema, membership edges and inheritance, and privileged role attributes relevant to RLS. |
| RLS | **BLOCKED.** Need enabled/forced flags, policies with command and roles, `USING` and `WITH CHECK` predicates, and documented ownership or bypass behavior. |
| SECURITY DEFINER and callable RPCs | **BLOCKED.** Need function identity and named arguments, output shape, owners, definer/invoker mode, effective EXECUTE ACLs, function-local `search_path`, and dependencies. Include legacy overloads and trigger attachments. |
| Catalog and match privacy dependencies | **BLOCKED.** Need the hosted `facility_catalog` definition and dependency graph, and definitions of the match privacy functions, participant policies, private data relations and any additional exposed projections. |
| Auth | **BLOCKED.** Need sanitized values or status for signup and email confirmation, site URL and redirect rules, email delivery configuration, session lifetime and refresh, provider enablement, MFA controls, and the installed profile provisioning trigger. No Auth users or configuration secrets are needed for this review. |
| Storage | **BLOCKED.** Need bucket visibility and configuration limits, and the policy definitions and role grants for `storage.buckets` and `storage.objects`. File contents, object listings, signed URLs and access tokens are outside the inspection scope. |
| Backups and restore | **VERIFIED** overview observation only. The card displayed “No backups.” **NOT VERIFIED** for actual backup inventory, last successful backup, retention, PITR window or recovery readiness. A scoped metadata export can establish backup records and PITR flags. Evidence of a restore drill and separate Storage object recovery is needed to establish recoverability. [Supabase backup metadata](https://supabase.com/docs/reference/api/v1-list-all-backups) · [Database and Storage backup coverage](https://supabase.com/docs/guides/platform/backups) |

## P0 assessment

The draft behavior below is **VERIFIED** from local source and the recorded Phase 1 tests. Effective hosted behavior and drift for all five blockers are **NOT VERIFIED**.

| P0 | Local finding | Hosted comparison blocked on |
|---|---|---|
| Explicit Data API grants | 008 revokes relation and column grants on the enumerated objects and grants back specific columns and RPCs. It leaves default privileges and custom-role grants outside that list. | Effective permissions through inherited roles and PUBLIC, sequence and extension ACLs, exposed schemas, and any additional RPCs or views. |
| Active-account, role and ownership | 008 scopes self-service profiles, bookings, and owner slot operations. 009 rechecks the active Super Admin inside the command. | Actual role/status constraints, role resolution, function owners, RLS and ownership policies, Auth provisioning, and hosted session behavior. |
| Match privacy and private venues | 008 grants coarse public columns, adds a participation summary, and gates Tier 3 to active Players who are confirmed participants or organizers. The function retains the authorized fallback to legacy venue fields. | Hosted helper signatures and bodies, match and roster dependencies, legacy or parallel endpoints, and effective access across all privacy tiers. |
| Public DTO and protected fields | 008 keeps the public catalog's `owner_id` column shape and returns null for that field. It narrows raw grants and exposes only reservation ID and status through the wrapper. | View column types, policies for all catalog inputs, custom projections, existing media publication rules, and effective permissions on protected fields. |
| Administrative operations and audit integrity | 009 adds a role-checked command with transactional audit. The migration creates the command. Invoking it later is what updates records and writes audit events. | Hosted report fields and state constraints, associated promotion ownership, command and table ownership, audit triggers and privileges, and any alternative write paths through existing functions or custom roles. |

## Deployment compatibility of 008 and 009

| Status | Assessment |
|---|---|
| **VERIFIED** locally | 008 expects the 001–007 objects and policy names to exist. Its unconditional `DROP POLICY` statements and relation ACL loop can fail on missing or renamed objects. Its new helper and RPC names can conflict with existing objects. Hosted missing objects, conflicts, grant and RLS drift, or signature mismatches are **NOT VERIFIED**. |
| **VERIFIED** locally | The invoker catalog depends on `facilities`, `facility_images`, `facility_sports`, `sports`, `facility_amenities`, `amenities`, `facility_slot_configs`, and PostGIS geometry symbols. Confirm hosted column order and types, the PostGIS schema and migration search path, invoker base grants, policies, and downstream read contracts. Existing consumers that require non-null `owner_id` must be identified before cutover. |
| **VERIFIED** locally | Local 007 defines `list_bookable_slots(uuid,date,integer)` with EXECUTE for anonymous and authenticated callers and `reserve_published_slot(uuid,text)` with authenticated EXECUTE and a booking-row result. 008 keeps availability but revokes browser access to the original reservation RPC. The Phase 1 app calls the new `reserve_published_slot_summary(uuid,text)`. The prior app requires the original RPC, and the Phase 1 app requires the new wrapper. A staged cutover and recovery plan must account for both dependencies and the new owner facility projection. |
| **VERIFIED** locally | 008 retains authenticated EXECUTE on `save_published_slot(uuid,timestamp without time zone,integer,integer,uuid)` and changes the function to SECURITY DEFINER. Confirm the hosted function body still checks current ownership, that its owner has exactly the intended access, and that its search path and dependencies match the draft's assumptions. |
| **VERIFIED** locally | The Tier 3 replacement keeps `get_match_tier3_details(uuid)` and its known output shape. Compare hosted request parameter names, return layout, ownership and ACLs before relying on `CREATE OR REPLACE FUNCTION`. Check the current role helper, organizer and confirmed participant helpers, and the relation and legacy booking dependencies. |
| **VERIFIED** locally | 009 depends on 008's active-role helper, the named audit read policy, and the expected public tables and columns including `misconduct_reports.assigned_admin_id` from 004. Inspect hosted constraints, triggers and existing staff RPCs. Direct staff/audit entry privileges and alternate call paths require separate comparison. |
| **VERIFIED** locally | Neither draft drops data or rewrites existing rows at apply time. Both do change live access contracts if applied. 008 revokes grants, replaces policy and projection definitions, and changes execution context. 009 replaces the audit read policy and adds a mutation command. Reverting application code alone cannot restore those SQL contracts. |
| **NOT VERIFIED** | Whether hosted drift calls for a forward-only corrective migration. Reconcile the actual object and ACL inventory first. If differences affect application or authorization contracts, submit a separate forward correction and a tested recovery sequence for owner review. Preserve the published migration history and the current drafts. |

## Owner decisions and approval gates

1. **REQUIRES OWNER APPROVAL** · Identify the exact staging project or branch reference. If the named `main PRODUCTION` branch is intentionally used for staging, explicitly authorize a read-only audit of that exact branch with the Dashboard labeling understood.
2. **BLOCKED** · Provide an authorized metadata-only connection for that target or a sanitized catalog export from a trusted operator, plus Dashboard or management metadata for project identity, Data API, Auth, Storage and backups. Use an existing approved secret channel for any credential. A publishable key does not grant this metadata access. [Supabase fine-grained access guidance](https://supabase.com/docs/guides/platform/personal-access-tokens)
3. **REQUIRES OWNER APPROVAL** · Review the completed drift comparison, recovery readiness and exact target before approving any forward correction, applying 008 or 009, or deploying the matching app. Approve the rollout and recovery order for booking and owner-slot compatibility.
4. **REQUIRES OWNER APPROVAL** · Separately authorize any hosted test data, staff provisioning, configuration changes, restore drill, or application rollout. No Phase 2 action was taken.
