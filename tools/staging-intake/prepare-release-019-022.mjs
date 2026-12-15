import {readFileSync,writeFileSync,mkdirSync,copyFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
const release='dist/playfinder-ai-release-019-022';
if(existsSync(release))throw new Error('Release already prepared; preserve its evidence');
const hash=v=>createHash('sha256').update(v).digest('hex');
const previous='dist/playfinder-ai-release-016-018';
const old=readFileSync(`${previous}/migrations.sha256`,'utf8');
const added=['019_owner_self_registration.sql','020_player_facility_contact_details.sql','021_private_profile_avatars.sql','022_dashboard_contact_and_guest_boundaries.sql'];
const entries=[...old.trim().split(/\r?\n/).map(v=>[v.slice(66),v.slice(0,64)]),...added.map(f=>[f,hash(readFileSync(`supabase/migrations/${f}`))])];
for(const [file,digest] of entries)if(hash(readFileSync(`supabase/migrations/${file}`))!==digest)throw new Error('Migration bytes changed: '+file);
const rehearsal='dist/playfinder-ai-rehearsal-001-008-85a5e71a9f60/local-run-Uf5ak7Re';
if(!readFileSync(`${rehearsal}/integration-019-022.log`,'utf8').trim().endsWith('ROLLBACK')||!readFileSync(`${rehearsal}/cleanup.log`,'utf8').includes('Run exit: 0'))throw new Error('Native rehearsal did not pass');
mkdirSync(`${release}/prefix/supabase/migrations`,{recursive:true});
for(const [file] of entries)copyFileSync(`supabase/migrations/${file}`,`${release}/prefix/supabase/migrations/${file}`);
const write=(file,value)=>writeFileSync(`${release}/${file}`,typeof value==='string'?value:JSON.stringify(value,null,2)+'\n');
const manifest=entries.map(([f,h])=>`${h}  ${f}\n`).join('');write('migrations.sha256',manifest);
const cli='dist/playfinder-ai-phase-2e-aa2b3804d5343549/tools/supabase/windows-x64/supabase.exe';
const cliSha256='3d6fa4ce6d9a7ad687ecc57d60694b2921170f06c87d796f444d9605b0e6d639';
if(hash(readFileSync(cli))!==cliSha256)throw new Error('CLI hash differs');
const source='C:/Users/User/.codex/attachments/f04e6042-d07a-409b-8fe1-d72da499e4d9/Pasted text.txt';
const sourceSha256=hash(readFileSync(source));
const ownerOperator=JSON.parse(readFileSync(`${previous}/019-authorization.json`.replace('/019-','/016-'),'utf8')).ownerOperator;
const now=new Date(),stamp=d=>d.toISOString().replace(/\.\d{3}Z$/,'Z');
for(const [file,migrationSha256] of entries.slice(18)){
 const scope={project:'PlayFinder AI',operation:'migration-apply',workItem:file,migration:file,projectName:'playfinder-ai-staging',projectRef:'buoijjanorijrzdrpkcc',branch:'main',region:'ap-northeast-1',endpoint:'https://buoijjanorijrzdrpkcc.supabase.co/',pooler:'postgresql://postgres.buoijjanorijrzdrpkcc@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres?sslmode=require',manifestSha256:hash(manifest),migrationSha256,cliSha256};
 write(`${file.slice(0,3)}-scope.json`,scope);
 write(`${file.slice(0,3)}-authorization.json`,{schema:'playfinder-owner-authorization-v1',actorRole:'project-owner',ownerOperator,authorized:true,windowStart:stamp(now),windowEnd:stamp(new Date(now.getTime()+1800000)),attestedAt:stamp(now),scope});
}
write('authorization-source.json',{source,sha256:sourceSha256,recordedAt:stamp(now),basis:'Explicit current owner instruction to actually apply 019-022 after passing gates; staging only',rehearsal});
copyFileSync(`${previous}/ledger.sql`,`${release}/ledger.sql`);
let preservation=readFileSync(`${previous}/preservation.sql`,'utf8');
preservation=preservation.replace("jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text)::text,'[]'))) FROM public.contact_requests", "jsonb_agg(to_jsonb(t)-ARRAY['subject','sender_phone','status'] ORDER BY (to_jsonb(t)-ARRAY['subject','sender_phone','status'])::text)::text,'[]'))) FROM public.contact_requests");
preservation=preservation.replace("'audit_logs',(SELECT", "'auth_users',(SELECT jsonb_build_object('count',count(*),'digest',md5(coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text)::text,'[]'))) FROM auth.users t),'other_storage_buckets',(SELECT jsonb_build_object('count',count(*),'digest',md5(coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text)::text,'[]'))) FROM storage.buckets t WHERE id<>'profile-avatars'),'storage_objects',(SELECT jsonb_build_object('count',count(*),'digest',md5(coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text)::text,'[]'))) FROM storage.objects t),'audit_logs',(SELECT");
write('preservation.sql',preservation);
const routines=new Map();
for(const file of added)for(const m of readFileSync(`supabase/migrations/${file}`,'utf8').matchAll(/CREATE (?:OR REPLACE )?FUNCTION ([\w.]+)\([\s\S]*?\bAS \$\$([\s\S]*?)\$\$;/g))routines.set(m[1],createHash('md5').update(m[2]).digest('hex'));
const publicAnon=['public.owner_registration_policy','public.submit_contact_request','public.submit_contact_request_v2','app_private.active_role'];
const noAuth=['public.provision_account_profile','public.protect_profile_identity','app_private.activate_registered_owner'];
write('postflight.sql',`WITH expected(name,digest,anon_execute,auth_execute) AS (VALUES ${[...routines].map(([n,h])=>`('${n}','${h}',${publicAnon.includes(n)},${!noAuth.includes(n)})`).join(',')}), failures AS (
 SELECT 'routine source/ACL/search_path: '||e.name AS reason FROM expected e WHERE NOT EXISTS(SELECT FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname||'.'||p.proname=e.name AND md5(p.prosrc)=e.digest AND (p.prosecdef OR p.proname='owner_registration_policy') AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp'] AND has_function_privilege('anon',p.oid,'EXECUTE')=e.anon_execute AND has_function_privilege('authenticated',p.oid,'EXECUTE')=e.auth_execute AND NOT EXISTS(SELECT FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE'))
 UNION ALL SELECT 'avatar bucket' WHERE NOT EXISTS(SELECT FROM storage.buckets WHERE id='profile-avatars' AND NOT public AND file_size_limit=2097152 AND allowed_mime_types=ARRAY['image/jpeg','image/png','image/webp'])
 UNION ALL SELECT 'avatar policies' WHERE (SELECT count(*) FROM pg_policy WHERE polrelid='storage.objects'::regclass AND polname IN ('profile_avatar_read','profile_avatar_insert','profile_avatar_delete'))<>3
 UNION ALL SELECT 'Owner confirmation trigger' WHERE NOT EXISTS(SELECT FROM pg_trigger WHERE tgrelid='auth.users'::regclass AND tgname='activate_registered_owner' AND tgenabled='O')
 UNION ALL SELECT 'Owner constraints' WHERE (SELECT count(*) FROM pg_constraint WHERE conrelid='public.owner_applications'::regclass AND contype='c' AND convalidated)<>5
 UNION ALL SELECT 'contact columns/grants' WHERE (SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='contact_requests' AND column_name IN ('subject','sender_phone','status'))<>3 OR NOT has_column_privilege('authenticated','public.contact_requests','status','SELECT') OR has_table_privilege('anon','public.contact_requests','SELECT')
 UNION ALL SELECT 'guest match access' WHERE has_table_privilege('anon','public.matches','SELECT') OR has_any_column_privilege('anon','public.matches','SELECT')
 UNION ALL SELECT 'guest community RPC' WHERE has_function_privilege('anon','public.list_public_players(integer)','EXECUTE') OR has_function_privilege('anon','public.list_community_events()','EXECUTE')
 ) SELECT (SELECT count(*) FROM expected) AS routine_count,count(*) AS failure_count,jsonb_agg(reason) AS failures FROM failures;`);
const files=['migrations.sha256','preservation.sql','ledger.sql','postflight.sql',...added.flatMap(f=>[`${f.slice(0,3)}-scope.json`,`${f.slice(0,3)}-authorization.json`])];
write('release-pins.json',{manifestSha256:hash(manifest),cliSha256,sourceSha256,routineCount:routines.size,files:files.map(file=>({file,sha256:hash(readFileSync(`${release}/${file}`))}))});
console.log(JSON.stringify({release,routines:routines.size,migrations:entries.slice(18),rehearsal}));
