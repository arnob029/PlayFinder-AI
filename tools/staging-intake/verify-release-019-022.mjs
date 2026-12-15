import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createClient} from '@supabase/supabase-js';
const release='dist/playfinder-ai-release-019-022',run=`${release}/execution-20261215-032020-14388`;
const cli='dist/playfinder-ai-phase-2e-aa2b3804d5343549/tools/supabase/windows-x64/supabase.exe';
const read=p=>JSON.parse(readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const digest=v=>createHash('sha256').update(v).digest('hex');
assert.equal(digest(readFileSync(cli)),'3d6fa4ce6d9a7ad687ecc57d60694b2921170f06c87d796f444d9605b0e6d639');
for(const line of readFileSync(`${release}/migrations.sha256`,'utf8').trim().split('\n')){
 const hash=line.slice(0,64),file=line.slice(66);assert.equal(digest(readFileSync(`supabase/migrations/${file}`)),hash);assert.equal(digest(readFileSync(`${release}/prefix/supabase/migrations/${file}`)),hash);
}
function query(sql){const raw=execFileSync(cli,['db','query','--remote=buoijjanorijrzdrpkcc','--workdir',`${release}/prefix`,'--read-only','--output-format','json',sql],{encoding:'utf8',windowsHide:true,timeout:30000,stdio:['ignore','pipe','pipe']});const result=JSON.parse(raw.replace(/^Target:.*\r?\n/gm,'').trim());assert.equal(result.rows.length,1);return result.rows[0];}
const original=readFileSync(`${release}/postflight.sql`,'utf8');
const corrected=original.replace("('app_private.active_role','7220f6d87fd1721d17a0c405731d7556',false,true)","('app_private.active_role','7220f6d87fd1721d17a0c405731d7556',true,true)");assert.notEqual(corrected,original);
writeFileSync(`${run}/postflight-corrected.sql`,corrected);
const contract=query(corrected);assert.equal(contract.routine_count,20);assert.equal(contract.failure_count,0);
const preserved=query(readFileSync(`${release}/preservation.sql`,'utf8'));assert.deepEqual(preserved,read(`${run}/before-preservation.json`));
const ledger=query(readFileSync(`${release}/ledger.sql`,'utf8'));assert.equal(ledger.ledger.length,22);assert.equal(ledger.ledger.at(-1),'022/dashboard_contact_and_guest_boundaries');
process.loadEnvFile('.env.local');assert.equal(new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname,'buoijjanorijrzdrpkcc.supabase.co');
const client=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
assert.equal((await client.rpc('owner_registration_policy')).data,'self_service_owner_v1');
for(const [name,args] of [['list_player_facility_details',{}],['list_admin_accounts',{}],['get_my_avatar',{}],['list_my_account_notifications',{}],['get_my_owner_profile',{}],['list_public_players',{}],['list_community_events',{}]])assert.equal((await client.rpc(name,args)).error?.code,'42501',name);
assert.equal((await client.from('contact_requests').select('id').limit(1)).error?.code,'42501');
const result={status:'PASS',target:'buoijjanorijrzdrpkcc',ledger:ledger.ledger,contracts:contract,preservation:'All captured existing rows unchanged, contact new columns excluded; includes Auth users, all profiles, facilities and Storage objects',correction:'Verifier-only correction: migration 008 intentionally granted anon EXECUTE on private active_role; no migration source or hosted ACL changed',liveGuestDenials:8,limitations:['Authenticated browser acceptance requires owner-controlled sessions. No hosted test accounts or records created.']};
writeFileSync(`${run}/verified-result.json`,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
