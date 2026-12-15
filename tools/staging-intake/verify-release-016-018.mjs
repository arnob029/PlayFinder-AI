import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

process.loadEnvFile('.env.local');
const origin = 'https://buoijjanorijrzdrpkcc.supabase.co';
assert.equal(new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin, origin);
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
assert.ok(key);
const client = createClient(origin, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
const checks = [];
function pass(name, details = {}) { checks.push({ name, status: 'PASS', ...details }); console.log(`PASS: ${name}`); }
const policy = await client.rpc('owner_registration_policy');
assert.equal(policy.error, null);
assert.equal(policy.data, 'approval_required_v1');
pass('Real staging Owner registration policy is available through Supabase application client');
for (const [rpc, args] of [
  ['get_my_owner_application', {}], ['list_owner_applications', { p_limit: 25, p_after: null }],
  ['list_pending_facility_previews', { p_limit: 100, p_after: null, p_slug: null }],
  ['list_player_facility_catalog', { p_limit: 100, p_after: null, p_slug: null }],
]) {
  const result = await client.rpc(rpc, args);
  assert.equal(result.error?.code, '42501', `${rpc}: guest must be denied by the real installed routine/grant`);
  pass(`Guest denied by live ${rpc}`, { code: result.error.code });
}
const publicCatalog = await client.from('facility_catalog').select('slug');
assert.equal(publicCatalog.error, null);
assert.deepEqual(publicCatalog.data, []);
pass('Real public catalog excludes all pending facilities');
for (const table of ['owner_applications', 'player_facility_publications']) {
  const result = await client.from(table).select('*').limit(1);
  assert.equal(result.error?.code, '42501');
  pass(`Guest has no direct table read on ${table}`);
}
const settings = await fetch(`${origin}/auth/v1/settings`, { headers: { apikey: key }, signal: AbortSignal.timeout(15000) });
assert.equal(settings.status, 200);
const auth = await settings.json();
assert.equal(auth.external.email, true);
assert.equal(auth.mailer_autoconfirm, false);
pass('Staging email signup requires confirmation');

const site = process.env.PLAYFINDER_ACCEPTANCE_ORIGIN || 'http://127.0.0.1:3153';
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(site).hostname));
for (const locale of ['en', 'bn']) {
  for (const path of ['', '/about', '/login', '/register', '/auth/reset-password']) {
    const response = await fetch(`${site}/${locale}${path}`, { redirect: 'manual', signal: AbortSignal.timeout(20000) });
    assert.equal(response.status, 200, `${locale}${path}`);
    pass(`Live ${locale}${path || '/'} renders`);
  }
  for (const path of ['/discover?sport=cricket', '/players', '/matches', '/facilities/turf-nation-tejgaon', '/owner/dashboard', '/admin/dashboard', '/dashboard/matches']) {
    const response = await fetch(`${site}/${locale}${path}`, { redirect: 'manual', signal: AbortSignal.timeout(20000) });
    assert.equal(response.status, 307);
    const target = new URL(response.headers.get('location'), site);
    assert.equal(target.pathname, `/${locale}/login`);
    assert.equal(target.searchParams.get('next'), path);
    pass(`Live ${locale}${path} guest redirect preserves destination`);
  }
}
for (const [path, method] of [['/api/ai/synergy', 'POST'], ['/api/maps/places?q=Dhaka', 'GET'], ['/api/maps/geocode?q=Dhaka', 'GET'], ['/api/maps/routes', 'POST']]) {
  const response = await fetch(site + path, { method, ...(method === 'POST' ? { body: '{}' } : {}) });
  assert.equal(response.status, 401);
  pass(`Guest denied by actual application ${path}`);
}
const result = { target: origin, checks,
  limitations: ['No Player or Super Admin session was supplied to this process.', 'No signup or email request was submitted.', 'Authenticated Player catalog, Owner application persistence, and Super Admin interface acceptance require real sessions.'] };
writeFileSync('dist/playfinder-ai-release-016-018/application-independent-checks.json', JSON.stringify(result, null, 2));
console.log(`PASS: ${checks.length} live service and HTTP checks; authenticated acceptance is not claimed.`);
