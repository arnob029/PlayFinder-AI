# Supabase Phase 1.5 staging read-only database discovery

**2026-12-12 · Inspection completed at 18:20 Asia/Dhaka (UTC+06:00)**

**Verified cause of `404 PGRST205`** · The staging database has no `public.facility_catalog` relation and none of the seven relations used by its local definition. The Data API is enabled. The earlier publishable-key check succeeded, and the missing database object explains why the Data API could not resolve this request.

## 1. Target and scope

Before running SQL, the authenticated Supabase Dashboard showed both the project name `playfinder-ai-staging` and project reference `buoijjanorijrzdrpkcc`. Its project link, address bar and displayed Supabase endpoint matched that reference. The `main PRODUCTION` badge was on the main branch of this separately identified staging project. The separate Production project was outside the inspection.

The SQL Editor displayed a manual-save notice. Queries ran in an unsaved editor tab, and the draft was discarded on navigation without saving. Dashboard settings were observed without changes. The previous HTTP result is recorded in the [hosted connectivity report](SUPABASE_STAGING_HOSTED_CONNECTIVITY_REPORT.md).

## 2. Migration ledger

**Verified.** PostgreSQL returned no relation for `supabase_migrations.schema_migrations`. The `supabase_migrations` schema was also absent from the inspected schema inventory. The Dashboard migration page displayed “Run your first migration.” There are no hosted versions or names to list from the standard ledger. All nine local versions are missing from the hosted record. There are no extra ledger entries to compare. This evidence cannot exclude historic out-of-band changes. The catalog inspection independently confirmed the application schema is absent.

| Version | Local migration | Staging ledger |
|---|---|---|
| 001 | `001_initial_schema.sql` | Missing |
| 002 | `002_rls_policies.sql` | Missing |
| 003 | `003_security_rls_fixes.sql` | Missing |
| 004 | `004_supported_roles_and_account_security.sql` | Missing |
| 005 | `005_contact_requests.sql` | Missing |
| 006 | `006_public_facility_catalog.sql` | Missing |
| 007 | `007_published_booking_slots.sql` | Missing |
| 008 | `008_data_api_authorization.sql` | Missing |
| 009 | `009_admin_authorization_commands.sql` | Missing |

## 3. Installed extensions

| Extension | Version | Schema |
|---|---|---|
| `pg_stat_statements` | 1.11 | `extensions` |
| `pgcrypto` | 1.3 | `extensions` |
| `plpgsql` | 1.0 | `pg_catalog` |
| `supabase_vault` | 0.3.2 | `vault` |
| `uuid-ossp` | 1.1 | `extensions` |
| `postgis` | Not installed | — |
| `btree_gist` | Not installed | — |

## 4. Schemas, catalog and Data API

- The schema inventory outside PostgreSQL system schemas and `information_schema` was `auth`, `extensions`, `graphql`, `graphql_public`, `public`, `realtime`, `storage` and `vault`. `app_private` was absent.
- `public` contained no non-extension tables, partitioned tables, views, materialized views, foreign tables or sequences. `facility_catalog`, `facilities`, `facility_images`, `facility_sports`, `sports`, `facility_amenities`, `amenities` and `facility_slot_configs` were individually confirmed absent. Hosted relation type and `security_invoker` are inapplicable. Local 006 defines the catalog as a security-invoker view.
- The Dashboard showed that the Data API was enabled, automatic exposure of new tables was off, no tables were available to expose, and zero of one functions were exposed. The displayed extra search path was `public`, `extensions`.
- The Dashboard summarized exposed schemas as “2 of 2 schemas exposed.” The exact names were unverified. The `authenticator` role metadata returned no `pgrst.db_schemas` entry. The browser safety review rejected opening the schema selector because that control could change hosted access. The selector was left untouched. Reading the exact list through a separate metadata-only view or sanitized export would require an authorized access path.

## 5. Grants, RLS and functions

**Verified for the inspected catalog.** `information_schema` returned zero visible grant rows in `public` for each of `anon` and `authenticated`, across tables, columns and routines. `pg_class` showed zero public tables, zero with RLS enabled and zero with RLS forced. `pg_policies` returned zero rows in each of `public`, `auth` and `storage`. There were no application objects on which to verify intended row or column access.

The only public routine was `rls_auto_enable()`, a `postgres`-owned SECURITY DEFINER function associated with the enabled `ensure_rls` event trigger on `ddl_command_end`. PostgreSQL reported effective EXECUTE for `anon` and `authenticated` through `has_function_privilege`. That measure differs from named grant rows in `information_schema` and from Data API exposure. The Dashboard reported zero exposed functions. No PlayFinder booking, match privacy, account, contact, or admin routines existed in `public`, and no application or platform RPC was invoked. Default ACLs, inherited role memberships and managed-schema object ACLs were outside the catalog review.

## 6. Auth, Storage and recovery

| Area | Verified Dashboard or catalog evidence | Unverified |
|---|---|---|
| Auth | Signups and email confirmation enabled. Email provider enabled. Manual account linking and anonymous Auth sign-ins disabled. The `auth` schema exists. | Redirect allowlists, SMTP delivery and secrets, other provider details, MFA, session behavior, and account provisioning. No users were inspected or tested. |
| Storage | The file-bucket page showed the empty state. The `storage` schema exists and the catalog listed no `storage` RLS policy rows. | Upload/download behavior, limits, and recovery of Storage objects. No file contents were opened. |
| Scheduled backups | Dashboard states that the project's Free Plan does not include scheduled project backups. | Any independent backups or evidence of a successful restore. |
| Point-in-time recovery | Dashboard presented PITR as a Pro Plan add-on. No recovery window was available in the inspected project. | Recovery readiness through an independent restore plan or drill. No backup or restore was initiated. |

## 7. Exact SELECT-only inspection

The first execution of the inventory query below used `c.relkind` without `::text` in the concatenation. It returned PostgreSQL error `42725` for ambiguous operator resolution. Adding the explicit cast resolved that error. These were the two successful statements. The ledger relation was absent, so a query against ledger rows was unnecessary.

```sql
SELECT 'ledger' AS category, coalesce(to_regclass('supabase_migrations.schema_migrations')::text, 'ABSENT') AS finding
UNION ALL
SELECT 'extensions', coalesce(string_agg(e.extname || ' ' || e.extversion || ' (' || n.nspname || ')', ', ' ORDER BY e.extname), 'NONE')
FROM pg_catalog.pg_extension e JOIN pg_catalog.pg_namespace n ON n.oid = e.extnamespace
UNION ALL
SELECT 'schemas', coalesce(string_agg(nspname, ', ' ORDER BY nspname), 'NONE')
FROM pg_catalog.pg_namespace WHERE nspname NOT LIKE 'pg_%' AND nspname <> 'information_schema'
UNION ALL
SELECT 'public application relations', coalesce(string_agg(c.relname || ' [' || c.relkind::text || ']', ', ' ORDER BY c.relname), 'NONE')
FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r','p','v','m','f','S')
  AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_depend d WHERE d.classid = 'pg_catalog.pg_class'::regclass AND d.objid = c.oid AND d.deptype = 'e')
UNION ALL
SELECT 'catalog and prerequisites', string_agg(name || '=' || coalesce(to_regclass('public.' || name)::text, 'ABSENT'), ', ' ORDER BY name)
FROM (VALUES ('facility_catalog'),('facilities'),('facility_images'),('facility_sports'),('sports'),('facility_amenities'),('amenities'),('facility_slot_configs')) AS names(name)
UNION ALL
SELECT 'catalog options', coalesce((SELECT coalesce(array_to_string(c.reloptions, ', '), 'DEFAULT') FROM pg_catalog.pg_class c WHERE c.oid = to_regclass('public.facility_catalog')), 'ABSENT')
UNION ALL
SELECT 'policies public/storage/auth', string_agg(schema_name || '=' || policy_count, ', ' ORDER BY schema_name)
FROM (SELECT s.schema_name, count(p.policyname) AS policy_count FROM (VALUES ('public'),('storage'),('auth')) AS s(schema_name) LEFT JOIN pg_catalog.pg_policies p ON p.schemaname = s.schema_name GROUP BY s.schema_name) counts
UNION ALL
SELECT 'public application routines', coalesce(string_agg(p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', ', ' ORDER BY p.proname), 'NONE')
FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_depend d WHERE d.classid = 'pg_catalog.pg_proc'::regclass AND d.objid = p.oid AND d.deptype = 'e')
UNION ALL
SELECT 'PostgREST schema setting (role metadata)', coalesce(string_agg(setting, ', ' ORDER BY setting), 'NOT SET IN ROLE METADATA')
FROM pg_catalog.pg_roles r CROSS JOIN LATERAL unnest(r.rolconfig) AS cfg(setting)
WHERE r.rolname = 'authenticator' AND setting LIKE 'pgrst.db_schemas=%';
```

```sql
SELECT 'extension · ' || e.extname || ' ' || e.extversion || ' · ' || n.nspname AS finding
FROM pg_catalog.pg_extension e JOIN pg_catalog.pg_namespace n ON n.oid = e.extnamespace
UNION ALL
SELECT 'schema · ' || nspname FROM pg_catalog.pg_namespace WHERE nspname NOT LIKE 'pg_%' AND nspname <> 'information_schema'
UNION ALL
SELECT 'required relation · ' || name || ' · ' || coalesce(to_regclass('public.' || name)::text, 'ABSENT')
FROM (VALUES ('facility_catalog'),('facilities'),('facility_images'),('facility_sports'),('sports'),('facility_amenities'),('amenities'),('facility_slot_configs')) AS names(name)
UNION ALL
SELECT 'public role grants · ' || role_name || ' · table=' ||
  (SELECT count(*) FROM information_schema.table_privileges g WHERE g.table_schema='public' AND g.grantee = role_name) || ', column=' ||
  (SELECT count(*) FROM information_schema.column_privileges g WHERE g.table_schema='public' AND g.grantee = role_name) || ', routine=' ||
  (SELECT count(*) FROM information_schema.routine_privileges g WHERE g.routine_schema='public' AND g.grantee = role_name)
FROM (VALUES ('anon'), ('authenticated')) AS roles(role_name)
UNION ALL
SELECT 'public RLS · ' || count(*) || ' table(s), ' || count(*) FILTER (WHERE c.relrowsecurity) || ' enabled, ' || count(*) FILTER (WHERE c.relforcerowsecurity) || ' forced'
FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p')
UNION ALL
SELECT 'routine · ' || p.proname || ' · owner=' || pg_get_userbyid(p.proowner) || ', definer=' || p.prosecdef || ', anon=' || has_function_privilege('anon',p.oid,'EXECUTE') || ', auth=' || has_function_privilege('authenticated',p.oid,'EXECUTE')
FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'
UNION ALL
SELECT 'event trigger · ' || e.evtname || ' · ' || e.evtevent || ', enabled=' || e.evtenabled::text
FROM pg_catalog.pg_event_trigger e JOIN pg_catalog.pg_proc p ON p.oid=e.evtfoid JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'
UNION ALL
SELECT 'PostgREST schema setting · ' || coalesce(string_agg(setting, ', ' ORDER BY setting), 'NOT SET IN ROLE METADATA')
FROM pg_catalog.pg_roles r CROSS JOIN LATERAL unnest(r.rolconfig) AS cfg(setting) WHERE r.rolname = 'authenticator' AND setting LIKE 'pgrst.db_schemas=%'
ORDER BY finding;
```

## 8. Stop condition

No hosted state was changed. No migrations were applied, no configuration was changed, and no PostgREST cache refresh, production access, deployment, or Phase 2 work occurred. Application source, migrations and `.env.local` were unchanged. Provisioning the staging schema or deciding how to meet recovery readiness remains outside this read-only authorization.
