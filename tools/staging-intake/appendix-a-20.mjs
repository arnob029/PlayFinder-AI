import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const rows = JSON.parse(readFileSync(new URL('./appendix-a-facilities.json', import.meta.url), 'utf8'));
const mode = process.argv[2];
assert.ok(mode === 'read' || mode === 'write');
assert.equal(rows.length, 20);
assert.equal(new Set(rows.map(row => row.slug)).size, rows.length);
assert.equal(new Set(rows.map(row => row.phone).filter(Boolean)).size, rows.filter(row => row.phone).length);
assert.equal(rows.filter(row => row.previouslyStored).length, 5);
for (const [index, row] of rows.entries()) {
  assert.equal(row.ordinal, index + 1);
  assert.match(row.slug, /^[a-z0-9-]+$/);
  assert.ok(row.name && row.address && row.division && row.district && row.area);
  assert.ok(row.phone === null || /^\+8801[0-9]{9}$/.test(row.phone));
  assert.ok(row.sports.length && new Set(row.sports).size === row.sports.length && row.sports.every(sport => ['football', 'cricket'].includes(sport)));
}

const data = JSON.stringify(rows).replace(/[^\x20-\x7E]/g, char => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`).replaceAll("'", "''");
const common = `WITH candidates AS (
  SELECT * FROM jsonb_to_recordset('${data}'::jsonb)
    AS c(ordinal integer, slug text, name text, division text, district text, area text,
         address text, phone text, sports text[], "previouslyStored" boolean)
), baseline AS (
  SELECT current_database() = 'postgres' AND current_user = 'postgres' AND
    array_agg(version || '/' || coalesce(name,'') ORDER BY version COLLATE "C") = ARRAY[
      '001/initial_schema','002/rls_policies','003/security_rls_fixes','004/supported_roles_and_account_security',
      '005/contact_requests','006/public_facility_catalog','007/published_booking_slots','008/data_api_authorization',
      '009/admin_authorization_commands','010/owner_facility_persistence','011/connected_community','012/public_player_email_confirmation']
    AND md5((jsonb_agg(to_jsonb(m) ORDER BY version) FILTER (WHERE version <= '011'))::text) = '06bbd890413fe61cb2742ad54aee4b6d'
    AND (SELECT count(*) FROM public.sports WHERE slug IN ('football','cricket')) = 2 AS ok
  FROM supabase_migrations.schema_migrations m
), resolved AS (
  SELECT c.*, f.id, f.verification_status, f.display_address, f.business_phone, f.owner_id,
    f.location IS NOT NULL AS has_coordinates,
    EXISTS (SELECT FROM public.facility_booking_slots slot WHERE slot.facility_id = f.id) AS has_slots,
    EXISTS (SELECT FROM public.facility_catalog listing WHERE listing.id = f.id) AS published,
    ARRAY(SELECT s.slug FROM public.facility_sports fs JOIN public.sports s ON s.id = fs.sport_id
      WHERE fs.facility_id = f.id ORDER BY s.slug) AS stored_sports,
    CASE
      WHEN NOT (SELECT ok IS TRUE FROM baseline) THEN 'blocked_baseline'
      WHEN EXISTS (SELECT FROM public.facilities other WHERE other.slug <> c.slug AND (
        (lower(other.district) = lower(c.district) AND regexp_replace(lower(other.name),'[^[:alnum:]]','','g') =
          regexp_replace(lower(c.name),'[^[:alnum:]]','','g')) OR
        (c.phone IS NOT NULL AND right(regexp_replace(other.business_phone,'[^0-9]','','g'),10) = right(c.phone,10))))
        THEN 'blocked_identity_collision'
      WHEN f.id IS NOT NULL AND (lower(f.district) <> lower(c.district) OR regexp_replace(lower(f.name),'[^[:alnum:]]','','g') <>
        regexp_replace(lower(c.name),'[^[:alnum:]]','','g')) THEN 'blocked_slug_mismatch'
      WHEN f.id IS NOT NULL THEN 'existing'
      WHEN c."previouslyStored" THEN 'blocked_missing_previous'
      ELSE 'ready'
    END AS decision
  FROM candidates c LEFT JOIN public.facilities f ON f.slug = c.slug
)`;

const read = `
SELECT ordinal, slug, name, decision, verification_status, display_address, business_phone,
  id IS NOT NULL AND owner_id IS NULL AS unassigned, has_coordinates, has_slots, published, stored_sports
FROM resolved ORDER BY ordinal;`;

const write = `,
inserted AS (
  INSERT INTO public.facilities (slug,name,division,district,area,display_address,business_phone,facility_type,verification_status)
  SELECT r.slug,r.name,r.division,r.district,r.area,r.address,r.phone,
    CASE WHEN r.ordinal IN (9,12,18) THEN 'other' ELSE 'commercial_turf' END,'pending_verification'
  FROM resolved r WHERE r.decision = 'ready' AND NOT EXISTS (SELECT FROM resolved WHERE decision LIKE 'blocked_%')
  ON CONFLICT (slug) DO NOTHING RETURNING id,slug
), tagged AS (
  INSERT INTO public.facility_sports (facility_id,sport_id)
  SELECT i.id,s.id FROM inserted i JOIN resolved c USING (slug) JOIN public.sports s ON s.slug = ANY(c.sports)
  RETURNING facility_id
)
SELECT c.ordinal, c.slug,
  CASE WHEN i.id IS NOT NULL THEN 'inserted_pending'
    WHEN c.decision = 'existing' THEN 'skipped_existing'
    WHEN c.decision = 'ready' THEN CASE WHEN EXISTS (SELECT FROM resolved WHERE decision LIKE 'blocked_%')
        THEN 'blocked_batch' ELSE 'concurrent_conflict' END ELSE c.decision END AS result,
  (SELECT count(*) FROM tagged t WHERE t.facility_id = i.id) AS sports_inserted
FROM resolved c LEFT JOIN inserted i USING (slug) ORDER BY c.ordinal;`;

process.stdout.write(common + (mode === 'read' ? read : write) + '\n');
