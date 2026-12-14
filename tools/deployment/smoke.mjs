import assert from 'node:assert/strict';

const [address, target] = process.argv.slice(2);
assert.ok(address && (target === 'staging' || target === 'production'), 'Usage: node tools/deployment/smoke.mjs <website-origin> <staging|production>');
const site = new URL(address);
const local = ['localhost', '127.0.0.1', '[::1]'].includes(site.hostname);
assert.ok((site.protocol === 'https:' || (local && site.protocol === 'http:' && target === 'staging')) &&
  site.pathname === '/' && !site.username && !site.password && !site.search && !site.hash, 'Enter a clean website origin.');

async function request(path, options = {}) {
  const response = await fetch(new URL(path, site), { ...options, redirect: 'manual', signal: AbortSignal.timeout(38000) });
  assert.equal(response.headers.get('x-playfinder-target'), target, `Unexpected deployment target at ${path}`);
  return response;
}

for (const language of ['en', 'bn']) {
  for (const route of ['', '/discover', '/players', '/matches', '/login']) {
    const path = `/${language}${route}`;
    const response = await request(path);
    assert.equal(response.status, 200, path);
    assert.match(await response.text(), new RegExp(`<html\\b[^>]*lang="${language}"`, 'i'), path);
  }
}
console.log('PASS: 10 public website routes and the expected deployment target.');

const features = {
  sport: 'football', position_pair: 'defender__forward', playing_style_pair: 'attacking__balanced', skill_gap: 1,
  experience_gap_years: 3, availability_overlap_ratio: 0.5, distance_km: 8, previous_shared_matches: 0,
  prior_teamwork_rating: null, average_reliability_score: 0.9,
};
const score = await request('/api/ai/synergy', {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ features }),
});
assert.equal(score.status, 200, 'Model request must succeed');
const prediction = await score.json();
assert.equal(prediction.source, 'fastapi');
assert.equal(prediction.modelVersion, 'player-synergy-rf-prototype-1.0.0');
assert.equal(prediction.compatibilityScore, 45);
const invalid = await request('/api/ai/synergy', {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ features: { sport: 'football' } }),
});
assert.equal(invalid.status, 400);
console.log('PASS: actual model score and invalid request rejection from the website gateway.');
