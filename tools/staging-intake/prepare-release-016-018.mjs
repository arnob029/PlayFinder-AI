import { readFileSync, mkdirSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';

const root = process.cwd();
const release = path.join(root, 'dist/playfinder-ai-release-016-018');
if (existsSync(release)) throw new Error('Release directory already exists; do not overwrite release evidence.');
const baseline = path.join(root, 'dist/playfinder-ai-migrations-001-015-05c9ac551483/manifests/migrations.sha256');
const digest = (value) => createHash('sha256').update(value).digest('hex');
if (digest(readFileSync(baseline)) !== '05c9ac5514831ae01399b053a83576a3edc9ce28555dfd70f216b6d6df72366c') throw new Error('Baseline manifest mismatch');
const expected = [
  ['016_owner_application_approval.sql', '566193157426432b1cd30025697c757b485339743d9b811e443ce283e36ded6d'],
  ['017_authenticated_pending_facility_previews.sql', 'a1a3b568fce62a0e4b68b171208e1a0ac5dc6c6ef632792ca671969359ab3905'],
  ['018_initial_player_facility_catalog.sql', '5d0c94a838711eac3bb9612088fc9eedefecd880fd6751d9194016591c394468'],
];
const baselineEntries = readFileSync(baseline, 'utf8').trim().split(/\r?\n/).map((line) => {
  const match = /^([a-f0-9]{64})  (\d{3}_[a-z_]+\.sql)$/.exec(line);
  if (!match) throw new Error('Invalid baseline entry');
  return [match[2], match[1]];
});
const entries = [...baselineEntries, ...expected];
for (const [file, hash] of entries) {
  if (digest(readFileSync(path.join(root, 'supabase/migrations', file))) !== hash) throw new Error(`Candidate bytes differ: ${file}`);
}
mkdirSync(path.join(release, 'prefix/supabase/migrations'), { recursive: true });
for (const [file] of entries) copyFileSync(path.join(root, 'supabase/migrations', file), path.join(release, 'prefix/supabase/migrations', file));
const manifest = entries.map(([file, hash]) => `${hash}  ${file}\n`).join('');
writeFileSync(path.join(release, 'migrations.sha256'), manifest);
const source = 'C:/Users/User/.codex/attachments/38351f03-7f22-42bf-9254-ae02d0066d5b/Pasted text.txt';
const cli = 'dist/playfinder-ai-phase-2e-aa2b3804d5343549/tools/supabase/windows-x64/supabase.exe';
const cliHash = '3d6fa4ce6d9a7ad687ecc57d60694b2921170f06c87d796f444d9605b0e6d639';
if (digest(readFileSync(cli)) !== cliHash) throw new Error('Pinned CLI mismatch');
const sourceHash = digest(readFileSync(source));
const owner = JSON.parse(readFileSync('dist/playfinder-ai-staging-checkpoint-012/owner-012-apply-authorization.json', 'utf8').replace(/^\uFEFF/, '')).ownerOperator;
const now = new Date();
const stamp = (date) => date.toISOString().replace(/\.\d{3}Z$/, 'Z');
for (const [file, hash] of expected) {
  const scope = { project: 'PlayFinder AI', operation: 'migration-apply', workItem: file, migration: file,
    projectName: 'playfinder-ai-staging', projectRef: 'buoijjanorijrzdrpkcc', branch: 'main', region: 'ap-northeast-1',
    endpoint: 'https://buoijjanorijrzdrpkcc.supabase.co/', pooler: 'postgresql://postgres.buoijjanorijrzdrpkcc@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres?sslmode=require',
    manifestSha256: digest(manifest), migrationSha256: hash, cliSha256: cliHash };
  writeFileSync(path.join(release, `${file.slice(0, 3)}-scope.json`), JSON.stringify(scope, null, 2));
  writeFileSync(path.join(release, `${file.slice(0, 3)}-authorization.json`), JSON.stringify({ schema: 'playfinder-owner-authorization-v1', actorRole: 'project-owner', ownerOperator: owner, authorized: true,
    windowStart: stamp(now), windowEnd: stamp(new Date(now.getTime() + 30 * 60 * 1000)), attestedAt: stamp(now), scope }, null, 2));
}
writeFileSync(path.join(release, 'authorization-source.json'), JSON.stringify({ source, sha256: sourceHash, recordedAt: stamp(now), basis: 'Current explicit owner authorization for controlled staging release 016 → 017 → 018; no authorization inferred from old windows.' }, null, 2));

const tables = ['facilities','facility_sports','facility_amenities','facility_images','facility_slot_configs','facility_booking_slots','facility_blocked_slots','bookings','profiles','player_profiles','player_sport_positions','owners','matches','match_members','match_invitations','notifications','reviews','post_match_ai_feedback','promotions_events','contact_requests','audit_logs'];
const sourceRows = JSON.parse(readFileSync('tools/staging-intake/appendix-a-facilities.json', 'utf8'));
const slugs = sourceRows.map((row) => `'${row.slug}'`).join(',');
const preservation = `SELECT (SELECT count(*) FROM public.facilities WHERE slug IN (${slugs})) AS expected_facilities,
 (SELECT count(DISTINCT slug) FROM public.facilities) AS distinct_facilities,
 (SELECT count(*) FROM public.facilities) AS total_facilities,
 (SELECT count(*) FROM public.facility_catalog) AS public_facilities,
 (SELECT count(*) FROM public.facility_booking_slots) AS booking_slots,
 (SELECT count(*) FROM public.facilities WHERE location IS NOT NULL) AS coordinates,
 jsonb_build_object(${tables.map((table) => `'${table}',(SELECT jsonb_build_object('count',count(*),'digest',md5(coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text)::text,'[]'))) FROM public.${table} t)`).join(',')}) AS data;`;
writeFileSync(path.join(release, 'preservation.sql'), preservation);
writeFileSync(path.join(release, 'ledger.sql'), `SELECT jsonb_agg(version||'/'||name ORDER BY version) AS ledger,
 md5((jsonb_agg(to_jsonb(m) ORDER BY version) FILTER(WHERE version <= '015'))::text) AS baseline_digest,
 current_database() AS database_name,current_user AS database_role FROM supabase_migrations.schema_migrations m;`);
const routines = [];
for (const [file] of expected) {
  const sql = readFileSync(path.join(root, 'supabase/migrations', file), 'utf8');
  for (const match of sql.matchAll(/CREATE (?:OR REPLACE )?FUNCTION ([\w.]+)\([\s\S]*?\bAS \$\$([\s\S]*?)\$\$;/g)) {
    routines.push([match[1], createHash('md5').update(match[2]).digest('hex')]);
  }
}
if (routines.length !== 8) throw new Error('Expected exactly eight reviewed routines');
writeFileSync(path.join(release, 'postflight.sql'), `WITH expected(name,digest) AS (VALUES ${routines.map(([name, hash]) => `('${name}','${hash}')`).join(',')}), failures AS (
 SELECT 'routine source/security/grant: '||e.name AS reason FROM expected e WHERE NOT EXISTS (
 SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname||'.'||p.proname=e.name AND md5(p.prosrc)=e.digest
 AND (p.prosecdef OR p.proname='owner_registration_policy') AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp']
 AND NOT EXISTS(SELECT FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE')
 AND has_function_privilege('authenticated',p.oid,'EXECUTE') = (p.proname NOT IN ('provision_account_profile','protect_profile_identity'))
 AND has_function_privilege('anon',p.oid,'EXECUTE') = (p.proname='owner_registration_policy'))
 UNION ALL SELECT 'private table RLS/grants/primary index: '||e.name FROM (VALUES('owner_applications'),('player_facility_publications')) e(name)
 LEFT JOIN pg_class c ON c.oid=to_regclass('public.'||e.name) WHERE c.oid IS NULL OR NOT c.relrowsecurity
 OR has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE') OR has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE')
 OR EXISTS(SELECT FROM pg_policy p WHERE p.polrelid=c.oid)
 OR NOT EXISTS(SELECT FROM pg_index i WHERE i.indrelid=c.oid AND i.indisprimary AND i.indisvalid)
 UNION ALL SELECT 'publication scope differs' WHERE (SELECT count(*) FROM public.player_facility_publications)<>20
 OR EXISTS(SELECT FROM public.player_facility_publications p JOIN public.facilities f ON f.id=p.facility_id WHERE f.slug NOT IN (${slugs}) OR p.publication_scope<>'initial_owner_supplied_20')
 UNION ALL SELECT 'owner constraints differ' WHERE (SELECT count(*) FROM pg_constraint WHERE conrelid='public.owner_applications'::regclass AND contype='f' AND convalidated)<>2
 OR (SELECT count(*) FROM pg_constraint WHERE conrelid='public.owner_applications'::regclass AND contype='c' AND convalidated)<>5
 UNION ALL SELECT 'publication constraints differ' WHERE (SELECT count(*) FROM pg_constraint WHERE conrelid='public.player_facility_publications'::regclass AND contype='f' AND convalidated)<>1
 OR (SELECT count(*) FROM pg_constraint WHERE conrelid='public.player_facility_publications'::regclass AND contype='c' AND convalidated)<>1
 ) SELECT (SELECT count(*) FROM expected) AS routine_count,count(*) AS failure_count,jsonb_agg(reason) AS failures FROM failures;`);
writeFileSync(path.join(release, 'release-pins.json'), JSON.stringify({ manifestSha256: digest(manifest), cliSha256: cliHash, sourceSha256: sourceHash,
  files: ['migrations.sha256','preservation.sql','ledger.sql','postflight.sql',...expected.flatMap(([file]) => [`${file.slice(0,3)}-scope.json`,`${file.slice(0,3)}-authorization.json`])].map((file) => ({ file, sha256: digest(readFileSync(path.join(release,file))) })) }, null, 2));
console.log(JSON.stringify({ prepared: release, migrations: expected.map(([file]) => file), manifestSha256: digest(manifest), reviewedRoutines: routines.length }));
