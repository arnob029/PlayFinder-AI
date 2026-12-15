import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { rankFacilities } from '../../src/lib/data/facility-ranking.ts';

const cli = 'dist/playfinder-ai-phase-2e-aa2b3804d5343549/tools/supabase/windows-x64/supabase.exe';
assert.equal(createHash('sha256').update(readFileSync(cli)).digest('hex'), '3d6fa4ce6d9a7ad687ecc57d60694b2921170f06c87d796f444d9605b0e6d639');
// A read-only administrative snapshot, never an authenticated Player session.
const sql = `SELECT f.id,f.slug,f.name,f.division,f.district,f.area,f.facility_type,f.ground_type,f.verification_status,
 ARRAY(SELECT s.slug FROM public.facility_sports fs JOIN public.sports s ON s.id=fs.sport_id WHERE fs.facility_id=f.id ORDER BY s.slug) AS sports
 FROM public.facilities f JOIN public.player_facility_publications c ON c.facility_id=f.id ORDER BY f.id;`;
const text = execFileSync(cli, ['db','query','--remote=buoijjanorijrzdrpkcc','--workdir','dist/playfinder-ai-release-016-018/prefix','--read-only','--output-format','json', sql], { encoding: 'utf8', windowsHide: true, timeout: 30000, env: { ...process.env, DO_NOT_TRACK: '1' }, stdio: ['ignore','pipe','pipe'] });
const document = JSON.parse(text.replace(/^Target:.*\r?\n/gm, '').trim());
const rows = Array.isArray(document) ? document : document.rows;
assert.equal(rows.length,20);
const supplied = JSON.parse(readFileSync('tools/staging-intake/appendix-a-facilities.json', 'utf8'));
assert.deepEqual(rows.map((row) => row.slug).sort(), supplied.map((row) => row.slug).sort());
const sourceDifferences = [];
for(const row of rows) {
  const source = supplied.find((item) => item.slug === row.slug);
  for(const field of ['name','division','district','area']) {
    if(row[field] !== source[field]) sourceDifferences.push({ slug:row.slug,field,stored:row[field],supplied:source[field],previouslyStored:source.previouslyStored === true });
  }
  assert.deepEqual([...row.sports].sort(), [...source.sports].sort());
  assert.equal(row.verification_status, 'pending_verification');
}
const facilities = rows.map((row) => ({ facilityId: row.id, slug: row.slug, name: row.name, division: row.division, district: row.district,
  area: row.area, sports: row.sports, verifiedType: row.facility_type, groundType: row.ground_type ?? undefined,
  verificationStatus: row.verification_status, amenities: [], ownerId: null, ratingAvg: null, priceFrom: null, currency: 'BDT', imageUrl: null }));
const combinations = [
  [{},'ashrafpur-turf-swimming-zone-cumilla'],
  [{ sport:'cricket',division:'Dhaka' },'turf-nation-tejgaon'],
  [{ sport:'cricket',district:'Cumilla',area:'Ashrafpur' },'ashrafpur-turf-swimming-zone-cumilla'],
  [{ division:'Sylhet',district:'Habiganj',area:'Bahubal' },'doctors-sports-arena-bahubal'],
  [{ sport:'cricket',district:'Rajshahi' },'rajshahi-turf-chondrima'],
];
const rankings = combinations.map(([preferences, first]) => {
  const ranked = rankFacilities(facilities,preferences);
  assert.equal(ranked.length,20);
  assert.equal(ranked[0].facility.slug, first);
  assert.deepEqual(ranked.map((entry) => entry.rank),Array.from({length:20},(_,i) => i+1));
  assert.deepEqual(ranked.map((entry) => entry.matched),ranked.map((entry) => entry.matched).sort((a,b) => b-a));
  assert.deepEqual(rankFacilities([...facilities].reverse(),preferences),ranked);
  return { preferences, order: ranked.map(({facility,rank,matched,total}) => ({slug:facility.slug,rank,matched,total})) };
});
const searches = ['Turf Nation','Cumilla','Dhaka','Ashrafpur','cricket'].map((search) => {
  const matching = facilities.filter((f) => [f.name,f.division,f.district,f.area,...f.sports].some((value) => value.toLowerCase().includes(search.toLowerCase())));
  assert.ok(matching.length);
  return { search, slugs: matching.map((facility) => facility.slug) };
});
const before = JSON.parse(readFileSync('dist/playfinder-ai-release-016-018/execution-20261214-214833-21216/before-preservation.json','utf8').replace(/^\uFEFF/,''));
const after = JSON.parse(readFileSync('dist/playfinder-ai-release-016-018/execution-20261214-214833-21216/after-preservation.json','utf8').replace(/^\uFEFF/,''));
assert.deepEqual(after.data.facilities,before.data.facilities,'All existing facility fields must remain unchanged');
assert.deepEqual(after.data.facility_sports,before.data.facility_sports,'All existing sport associations must remain unchanged');
assert.equal(sourceDifferences.filter((difference) => !difference.previouslyStored).length,0,'Newly imported source rows must match the supplied fields');
writeFileSync('dist/playfinder-ai-release-016-018/live-ranking-checks.json',JSON.stringify({ evidenceType:'Read-only administrative staging data snapshot with actual ranking function; not authenticated Player service acceptance', rows,rankings,searches,sourceDifferences,baselinePreservation:'Full before/after facility and sport fingerprints match' },null,2));
console.log('PASS: all 20 live records retained; five actual-data preference combinations rank 1–20 deterministically; name/district/division/area/sport searches match. No authenticated Player acceptance claimed.');
console.log(JSON.stringify({preExistingSourceDifferences:sourceDifferences}));
