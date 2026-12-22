#!/usr/bin/env node
// Applies every supabase/migrations/*.sql file, in order, to a disposable network-isolated local Supabase
// PostgreSQL and runs each SQL regression suite at the migration stage it was written for.
// Nothing here touches a hosted project: the database container has no network and uses synthetic data only.
//   node tools/migrations/rehearse.mjs [--keep]
// Requires Docker and the Supabase images listed below (override with PF_REHEARSAL_* variables).
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { migrationFiles, verifyManifest } from './manifest.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const image = {
  postgres: process.env.PF_REHEARSAL_POSTGRES_IMAGE ?? 'public.ecr.aws/supabase/postgres:17.12.0.006',
  auth: process.env.PF_REHEARSAL_AUTH_IMAGE ?? 'public.ecr.aws/supabase/gotrue:v2.199.0',
  storage: process.env.PF_REHEARSAL_STORAGE_IMAGE ?? 'public.ecr.aws/supabase/storage-api:v1.106.5',
};
const password = 'synthetic-local-only';
const container = `pf-migration-rehearsal-${process.pid}`;
const keep = process.argv.includes('--keep');
const read = (relative) => readFileSync(path.join(root, relative), 'utf8');

// Suites are historical regression snapshots: several assert the exact ledger or a policy that later
// migrations intentionally changed, so each one runs immediately after the migration it targets.
const suitesAfter = {
  '007': ['supabase/tests/account_and_privacy.sql'],
  '009': ['supabase/tests/phase_1_authorization.sql'],
  '010': ['supabase/tests/owner_facility_persistence.sql'],
  '011': ['supabase/tests/connected_community.sql'],
  '012': ['supabase/tests/booking_conflicts.sql'],
  '015': ['supabase/tests/community_preferences_invitations_events.sql'],
  '016': ['supabase/tests/owner_application_approval.sql'],
  '017': ['supabase/tests/pending_facility_previews.sql'],
  '022': ['supabase/tests/integration_019_022.sql'],
  '023': ['supabase/tests/player_availability_recommendations.sql', 'tools/staging-intake/test-player-recommendation-inputs.sql'],
  '024': ['supabase/tests/player_username_changes.sql'],
  '025': ['supabase/tests/registration_username_check.sql'],
  '026': ['supabase/tests/player_profile_activity.sql'],
  '027': ['supabase/tests/player_interactions.sql'],
  '028': ['supabase/tests/player_contact.sql'],
  '030': ['supabase/tests/booking_payments.sql'],
  '029': [
    { label: 'player_contact_provisioning.sql (1,454 generated players)', parts: ['supabase/tests/player_contact_fixtures.sql', 'supabase/tests/player_contact_provisioning.sql'] },
    { label: 'provision-generated-contacts.sql (first run, rehearsal report)', expectReport: true, parts: ['supabase/tests/player_contact_fixtures.sql', 'tools/player-contacts/provision-generated-contacts.sql'] },
    { label: 'provision-generated-contacts.sql (re-run after an earlier provisioning)', expectReport: true, parts: ['supabase/tests/player_contact_fixtures.sql', { sql: 'SELECT app_private.provision_generated_player_contacts();' }, 'tools/player-contacts/provision-generated-contacts.sql'] },
    { label: 'retire-generated-contacts.sql (after provisioning, rehearsal report)', expectReport: true, parts: ['supabase/tests/player_contact_fixtures.sql', { sql: 'SELECT app_private.provision_generated_player_contacts();' }, 'tools/player-contacts/retire-generated-contacts.sql'] },
  ],
};
// Application functions that anonymous visitors may execute by design; anything else is a regression.
const anonymousFunctions = [
  'app_private.active_role()',
  'public.list_verified_facility_pins(uuid[])',
  'public.check_username_availability(text)',
  'public.owner_registration_policy()',
  'public.submit_contact_request(text,text,text,text)',
  'public.submit_contact_request_v2(text,text,text,text,text,text)',
];
const authenticatedPrivateFunctions = ['active_role', 'can_read_avatar', 'owns_facility'];

const results = [];
const record = (ok, label, detail = '') => { results.push({ ok, label }); console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${detail ? ` — ${detail}` : ''}`); };

function docker(args, input) {
  return spawnSync('docker', args, { input, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: { ...process.env, MSYS_NO_PATHCONV: '1' } });
}
function psql(sql, { quiet = true } = {}) {
  const result = docker(['exec', '-i', '-e', `PGPASSWORD=${password}`, container, 'psql', '-h', '127.0.0.1', '-U', 'postgres',
    '-v', 'ON_ERROR_STOP=1', ...(quiet ? ['-q'] : []), '-A', '-t', '-f', '-'], sql);
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
  return { ok: result.status === 0, output: output.trim(), lines: output.trim().split('\n').filter(Boolean) };
}
function failureLine(output) {
  return output.split('\n').find((line) => /ERROR|assert/i.test(line))?.slice(0, 220) ?? output.slice(-220);
}
function sleep(ms) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); }

function start() {
  const run = docker(['run', '-d', '--name', container, '--label', 'purpose=playfinder-local-rehearsal', '--network', 'none',
    '--pull', 'never', '-e', `POSTGRES_PASSWORD=${password}`, image.postgres]);
  if (run.status !== 0) throw new Error(`Could not start ${image.postgres} (is it pulled locally?): ${run.stderr.trim()}`);
  for (let attempt = 0; attempt < 90; attempt += 1) {
    if (docker(['exec', container, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres']).status === 0) break;
    sleep(2000);
  }
  sleep(8000); // the Supabase image restarts PostgreSQL once after initialisation
  const vendorEnv = ['--rm', '--pull', 'never', '--network', `container:${container}`];
  const auth = docker(['run', ...vendorEnv, '-e', `DATABASE_URL=postgres://supabase_auth_admin:${password}@127.0.0.1:5432/postgres`,
    '-e', 'GOTRUE_DB_DRIVER=postgres', '-e', 'GOTRUE_JWT_SECRET=synthetic-disposable-only-0123456789abcdef',
    '-e', 'GOTRUE_SITE_URL=http://127.0.0.1', '-e', 'API_EXTERNAL_URL=http://127.0.0.1', image.auth, 'auth', 'migrate']);
  record(auth.status === 0, 'vendor Auth schema migrated', auth.status === 0 ? '' : auth.stderr.slice(-200));
  const storage = docker(['run', ...vendorEnv, '-e', `DATABASE_URL=postgresql://supabase_storage_admin:${password}@127.0.0.1:5432/postgres`,
    '-e', 'PGRST_JWT_SECRET=x', '-e', 'AUTH_JWT_SECRET=x', '-e', 'ANON_KEY=x', '-e', 'SERVICE_KEY=x',
    '-e', 'POSTGREST_URL=http://127.0.0.1:3000', '-e', 'STORAGE_BACKEND=file', '--entrypoint', 'node', image.storage, 'dist/scripts/migrate-call.js']);
  record(storage.status === 0, 'vendor Storage schema migrated', storage.status === 0 ? '' : storage.stderr.slice(-200));
  const ledger = psql('CREATE SCHEMA IF NOT EXISTS supabase_migrations; CREATE TABLE IF NOT EXISTS supabase_migrations.schema_migrations(version text PRIMARY KEY, statements text[], name text);');
  if (!ledger.ok) throw new Error(`Could not create the migration ledger: ${ledger.output}`);
}

function applyMigration(name) {
  const version = name.slice(0, 3);
  const applied = psql(read(`supabase/migrations/${name}`));
  if (!applied.ok) { record(false, `apply ${name}`, failureLine(applied.output)); return false; }
  const ledger = psql(`INSERT INTO supabase_migrations.schema_migrations(version,name) VALUES('${version}','${name.slice(4, -4).replace(/'/g, "''")}')`);
  if (!ledger.ok) { record(false, `ledger ${name}`, failureLine(ledger.output)); return false; }
  record(true, `apply ${name}`);
  return true;
}
function runSuite(entry) {
  if (typeof entry === 'object') return runComposedSuite(entry);
  const outcome = psql(read(entry));
  record(outcome.ok, `suite ${path.basename(entry)}`, outcome.ok ? '' : failureLine(outcome.output));
  return outcome.ok;
}

// A composed suite runs shared fixtures (and optional inline setup) before a suite or data script, inside one
// transaction that is always rolled back. A data script in rehearsal mode ends with a REHEARSAL_REPORT exception by
// design (the hosted CLI only shows the last result or error), so that exact error is the expected, passing outcome
// and its JSON report is printed. Any other error, including a failed assertion, fails the suite.
function runComposedSuite({ label, parts, expectReport = false }) {
  const body = parts.map((part) => (typeof part === 'string' ? read(part) : part.sql).replace(/^BEGIN;\r?$/m, '')).join('\n');
  const outcome = psql(`BEGIN;\n${body}\nROLLBACK;`);
  const report = /REHEARSAL_REPORT \(rolled back, nothing saved\): (\{.*\})/.exec(outcome.output);
  const ok = expectReport ? !outcome.ok && Boolean(report) && !/assert|ASSERT/.test(outcome.output.replace(report[0], '')) : outcome.ok;
  record(ok, `suite ${label}`, ok ? (report ? `report ${report[1].slice(0, 700)}` : '') : failureLine(outcome.output));
  return ok;
}

// 018 publishes the 20 owner-supplied facilities, which a separate reviewed import creates in a real
// database. Prove it fails atomically without them, passes its assertions with them, then seed and apply.
function catalogStage(name) {
  const body = read(`supabase/migrations/${name}`).replace(/^BEGIN;\r?$/m, '').replace(/^COMMIT;\r?$/m, '');
  const withoutSource = psql(`BEGIN;\n${body}\nROLLBACK;`);
  const atomic = !withoutSource.ok && /All 20 original supplied facilities must exist/.test(withoutSource.output)
    && psql("SELECT to_regclass('public.player_facility_publications') IS NULL").lines.at(-1) === 't';
  record(atomic, '018 refuses to publish without the 20 source facilities and leaves no partial state');
  const assertions = psql(`BEGIN;\nSET LOCAL plpgsql.check_asserts = on;\n${read('supabase/tests/initial_player_catalog.sql')}\n${body}\n${read('supabase/tests/initial_player_catalog_assertions.sql')}\nROLLBACK;`);
  record(assertions.ok, 'suite initial_player_catalog_assertions.sql', assertions.ok ? '' : failureLine(assertions.output));
  const seeded = psql(read('supabase/tests/initial_player_catalog.sql'));
  record(seeded.ok, 'seed synthetic copies of the 20 source facilities', seeded.ok ? '' : failureLine(seeded.output));
  return seeded.ok && applyMigration(name);
}

// Structural audit of the final schema. Extension-owned objects (PostGIS) are excluded.
const audit = `
WITH own_functions AS (
  SELECT p.oid, n.nspname, p.proname, p.prosecdef, p.proconfig, p.proacl,
         n.nspname||'.'||p.proname||'('||replace(oidvectortypes(p.proargtypes), ' ', '')||')' AS signature
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname IN ('public','app_private') AND p.prokind = 'f'
    AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e')
)
SELECT 'audit.rls_disabled|'||coalesce(string_agg(c.relname, ','), '') FROM pg_class c
  WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r','p') AND NOT c.relrowsecurity
    AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = c.oid AND d.deptype = 'e')
UNION ALL SELECT 'audit.definer_without_search_path|'||coalesce(string_agg(signature, ','), '') FROM own_functions
  WHERE prosecdef AND NOT EXISTS (SELECT 1 FROM unnest(coalesce(proconfig, '{}')) cfg WHERE cfg LIKE 'search_path=%')
UNION ALL SELECT 'audit.unexpected_anonymous_execute|'||coalesce(string_agg(signature, ','), '') FROM own_functions
  WHERE has_function_privilege('anon', oid, 'EXECUTE') AND signature <> ALL (ARRAY[${anonymousFunctions.map((value) => `'${value}'`).join(',')}])
UNION ALL SELECT 'audit.default_public_execute|'||coalesce(string_agg(signature, ','), '') FROM own_functions WHERE proacl IS NULL
UNION ALL SELECT 'audit.unexpected_authenticated_app_private|'||coalesce(string_agg(proname, ','), '') FROM own_functions
  WHERE nspname = 'app_private' AND has_function_privilege('authenticated', oid, 'EXECUTE') AND proname <> ALL (ARRAY[${authenticatedPrivateFunctions.map((value) => `'${value}'`).join(',')}])
UNION ALL SELECT 'audit.anonymous_table_writes|'||coalesce(string_agg(c.relname, ','), '') FROM pg_class c
  WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r','p','v','m')
    AND has_table_privilege('anon', c.oid, 'INSERT,UPDATE,DELETE,TRUNCATE')
    AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = c.oid AND d.deptype = 'e')
UNION ALL SELECT 'audit.policies_on_unknown_tables|'||coalesce(string_agg(p.tablename, ','), '') FROM pg_policies p
  WHERE p.schemaname = 'public' AND NOT EXISTS (SELECT 1 FROM pg_tables t WHERE t.schemaname = 'public' AND t.tablename = p.tablename)
UNION ALL SELECT 'audit.invalid_indexes|'||coalesce(string_agg(i.indexrelid::regclass::text, ','), '') FROM pg_index i WHERE NOT i.indisvalid
UNION ALL SELECT 'audit.ledger_gaps|'||coalesce(string_agg(v, ','), '') FROM (
  SELECT lpad(g::text, 3, '0') AS v FROM generate_series(1, ${migrationFiles().length}) g
  WHERE NOT EXISTS (SELECT 1 FROM supabase_migrations.schema_migrations m WHERE m.version = lpad(g::text, 3, '0'))) gaps;`;

function finalAudit() {
  const outcome = psql(audit);
  if (!outcome.ok) { record(false, 'final schema audit', failureLine(outcome.output)); return; }
  for (const line of outcome.lines) {
    const [name, value] = line.split('|');
    record(!value, name, value);
  }
  const counts = psql(`SELECT (SELECT count(*) FROM pg_tables WHERE schemaname='public' AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid=(quote_ident(schemaname)||'.'||quote_ident(tablename))::regclass AND d.deptype='e'))||' tables, '||
    (SELECT count(*) FROM pg_policies WHERE schemaname='public')||' policies, '||(SELECT count(*) FROM pg_indexes WHERE schemaname='public')||' indexes'`);
  console.log(`     schema: ${counts.lines.at(-1)}`);
}

function main() {
  const manifest = verifyManifest();
  record(manifest.problems.length === 0, `manifest covers ${manifest.names.length} migrations byte for byte`, manifest.problems[0]);
  if (manifest.problems.length) return;
  start();
  for (const name of migrationFiles()) {
    const version = name.slice(0, 3);
    if (version === '018') { if (!catalogStage(name)) return; } else if (!applyMigration(name)) return;
    for (const suite of suitesAfter[version] ?? []) if (!runSuite(suite)) return;
  }
  finalAudit();
}

let crashed = false;
try { main(); } catch (error) { crashed = true; console.error(`ERROR ${error.message}`); } finally {
  if (!keep) docker(['rm', '-f', container]);
}
const failed = results.filter((entry) => !entry.ok).length;
console.log(`\n${results.length - failed} passed, ${failed} failed${keep ? ` (container ${container} kept)` : ''}`);
process.exit(failed || crashed ? 1 : 0);
