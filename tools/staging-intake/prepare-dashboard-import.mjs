import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const directory = 'dist/playfinder-ai-local-acceptance/manual-dashboard-intake-20';
const sourcePath = 'tools/staging-intake/appendix-a-facilities.json';
const readbackPath = 'dist/playfinder-ai-local-acceptance/appendix-a-20-20261214-155937-19796/verification-after-stop.json';
const read = path => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
const source = read(sourcePath);
const readback = read(readbackPath);
assert.equal(source.length, 20);
assert.equal(readback.length, 20);
assert.equal(new Set(source.map(row => row.slug)).size, 20);
assert.equal(readback.filter(row => row.decision === 'existing').length, 5);
assert.equal(readback.filter(row => row.decision === 'ready').length, 15);
for (const [index, row] of source.entries()) {
  assert.equal(row.ordinal, index + 1);
  assert.equal(readback[index].slug, row.slug);
  assert.equal(Boolean(row.previouslyStored), readback[index].decision === 'existing');
}

const quoted = value => value === null ? 'NULL' : "'" + value.replaceAll("'", "''") + "'";
const sports = list => 'ARRAY[' + list.map(quoted).join(',') + ']::text[]';
const sourceValues = source.map(row => `    (${row.ordinal}, ${quoted(row.slug)}, ${quoted(row.name)}, ${quoted(row.division)}, ${quoted(row.district)}, ${quoted(row.area)},
        ${quoted(row.address)}, ${quoted(row.phone)}, ${sports(row.sports.toSorted())}, ${Boolean(row.previouslyStored)}, ${quoted([9, 12, 18].includes(row.ordinal) ? 'other' : 'commercial_turf')})`).join(',\n');
const baselineValues = readback.filter(row => row.decision === 'existing').map(row =>
  `    (${quoted(row.slug)}, ${quoted(row.name)}, ${quoted(row.display_address)}, ${quoted(row.business_phone)}, ${sports(row.stored_sports)})`).join(',\n');

const sql = `-- PlayFinder AI -- MANUAL DASHBOARD PENDING INTAKE
-- Target selected by the owner in Dashboard: playfinder-ai-staging / buoijjanorijrzdrpkcc.
-- Confirm the project ref in the Dashboard URL before running this complete file as postgres.
-- First execution expects 5 existing, 15 inserted, 20 matched, 0 duplicate identities.
-- A completed rerun expects 20 existing, 0 inserted, 20 matched, 0 duplicates.
-- Temporary tables are dropped on commit. Only facilities and new facility_sports rows are inserted.
-- Existing facilities, sport links, publication, owner assignment, locations, slots and the ledger are preserved.
-- If any statement fails, the transaction rolls back. Use ROLLBACK in the same editor session if needed.
-- Save the result grids and Messages after execution. Pending import is complete only after readback PASS.

-- A. Read-only schema preflight. Retain the column/default, constraint and index result grids.
SELECT current_database() AS database_name, current_user AS database_role,
    version AS migration_version, name AS migration_name
FROM supabase_migrations.schema_migrations ORDER BY version COLLATE "C";

SELECT c.relname AS table_name, a.attnum AS ordinal, a.attname AS column_name,
    format_type(a.atttypid,a.atttypmod) AS column_type, a.attnotnull AS not_null,
    pg_get_expr(d.adbin,d.adrelid) AS default_expression
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
JOIN pg_catalog.pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
LEFT JOIN pg_catalog.pg_attrdef d ON d.adrelid = c.oid AND d.adnum = a.attnum
WHERE n.nspname = 'public' AND c.relname IN ('facilities','facility_sports','sports')
ORDER BY c.relname,a.attnum;

SELECT c.conrelid::regclass::text AS table_name, c.conname, c.contype, c.convalidated,
    pg_get_constraintdef(c.oid) AS definition
FROM pg_catalog.pg_constraint c
WHERE c.conrelid IN ('public.facilities'::regclass,'public.facility_sports'::regclass,'public.sports'::regclass)
ORDER BY table_name,c.conname;

SELECT i.indrelid::regclass::text AS table_name, i.indexrelid::regclass::text AS index_name,
    i.indisunique, i.indisvalid, pg_get_indexdef(i.indexrelid) AS definition
FROM pg_catalog.pg_index i
WHERE i.indrelid IN ('public.facilities'::regclass,'public.facility_sports'::regclass,'public.sports'::regclass)
ORDER BY table_name,index_name;

-- B. Transactional reconciliation and pending import.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
LOCK TABLE public.facilities, public.facility_sports IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE public.sports, supabase_migrations.schema_migrations IN SHARE MODE;

CREATE TEMP TABLE dashboard_intake_source (
    ordinal integer PRIMARY KEY, slug text UNIQUE NOT NULL, name text NOT NULL,
    division text NOT NULL, district text NOT NULL, area text NOT NULL,
    address text NOT NULL, phone text, sports text[] NOT NULL,
    previously_stored boolean NOT NULL, facility_type text NOT NULL
) ON COMMIT DROP;
INSERT INTO pg_temp.dashboard_intake_source VALUES
${sourceValues};

CREATE TEMP TABLE dashboard_intake_baseline (
    slug text PRIMARY KEY, name text NOT NULL, address text NOT NULL, phone text, sports text[] NOT NULL
) ON COMMIT DROP;
INSERT INTO pg_temp.dashboard_intake_baseline VALUES
${baselineValues};

-- Snapshot every existing facility and sport link, including rows outside this batch.
CREATE TEMP TABLE dashboard_facilities_before ON COMMIT DROP AS
    SELECT id,to_jsonb(f) AS row_value FROM public.facilities f;
CREATE TEMP TABLE dashboard_sports_before ON COMMIT DROP AS SELECT * FROM public.facility_sports;
CREATE TEMP TABLE dashboard_ledger_before ON COMMIT DROP AS
    SELECT coalesce(jsonb_agg(to_jsonb(m) ORDER BY version COLLATE "C"),'[]'::jsonb) AS value
    FROM supabase_migrations.schema_migrations m;
CREATE TEMP TABLE dashboard_inserted (id uuid PRIMARY KEY, slug text UNIQUE NOT NULL) ON COMMIT DROP;

DO $preflight$
DECLARE entries text[];
DECLARE existing_count integer;
BEGIN
    IF current_database() <> 'postgres' OR current_user <> 'postgres' THEN
        RAISE EXCEPTION 'STOP: select the staging postgres database and postgres role.';
    END IF;
    SELECT array_agg(version || '/' || coalesce(name,'') ORDER BY version COLLATE "C") INTO entries
    FROM supabase_migrations.schema_migrations;
    IF entries IS DISTINCT FROM ARRAY[
        '001/initial_schema','002/rls_policies','003/security_rls_fixes','004/supported_roles_and_account_security',
        '005/contact_requests','006/public_facility_catalog','007/published_booking_slots','008/data_api_authorization',
        '009/admin_authorization_commands','010/owner_facility_persistence','011/connected_community','012/public_player_email_confirmation']
        OR (SELECT md5(jsonb_agg(to_jsonb(m) ORDER BY version)::text)
            FROM supabase_migrations.schema_migrations m WHERE version <= '011') IS DISTINCT FROM '06bbd890413fe61cb2742ad54aee4b6d' THEN
        RAISE EXCEPTION 'STOP: ledger or saved 001-011 staging fingerprint differs. Import was cancelled.';
    END IF;

    -- Confirm the actual nondeferrable unique slug constraint before ON CONFLICT (slug).
    IF NOT EXISTS (
        SELECT FROM pg_catalog.pg_constraint c
        JOIN pg_catalog.pg_attribute a ON a.attrelid = c.conrelid AND a.attname = 'slug'
        JOIN pg_catalog.pg_index i ON i.indexrelid = c.conindid
        WHERE c.conrelid = 'public.facilities'::regclass AND c.contype = 'u'
            AND c.conkey = ARRAY[a.attnum] AND c.convalidated AND NOT c.condeferrable
            AND i.indisunique AND i.indisvalid AND i.indisready AND i.indpred IS NULL AND i.indexprs IS NULL
    ) THEN RAISE EXCEPTION 'STOP: the expected actual unique slug constraint is missing.'; END IF;

    IF EXISTS (
        SELECT FROM (VALUES ('id','uuid'),('slug','text'),('owner_id','uuid'),('name','text'),('division','text'),
            ('district','text'),('area','text'),('display_address','text'),('business_phone','text'),
            ('facility_type','text'),('verification_status','text'),('booking_mode','text'),('iana_timezone','text')) wanted(name,type)
        WHERE NOT EXISTS (SELECT FROM pg_catalog.pg_attribute a JOIN pg_catalog.pg_type t ON t.oid = a.atttypid
            WHERE a.attrelid = 'public.facilities'::regclass AND a.attname = wanted.name AND NOT a.attisdropped
                AND t.typname = wanted.type)
    ) OR NOT EXISTS (SELECT FROM pg_catalog.pg_attribute a JOIN pg_catalog.pg_type t ON t.oid = a.atttypid
        WHERE a.attrelid = 'public.facilities'::regclass AND a.attname = 'location' AND NOT a.attisdropped
            AND NOT a.attnotnull AND t.typname = 'geography')
    OR EXISTS (SELECT FROM pg_catalog.pg_constraint c WHERE c.conrelid IN
        ('public.facilities'::regclass,'public.facility_sports'::regclass) AND NOT c.convalidated) THEN
        RAISE EXCEPTION 'STOP: the reviewed facility schema differs.';
    END IF;
    IF (SELECT count(*) FROM public.sports WHERE slug IN ('football','cricket')) <> 2 THEN
        RAISE EXCEPTION 'STOP: required sports taxonomy is missing.';
    END IF;
    IF (SELECT count(*) FROM pg_temp.dashboard_intake_source) <> 20 OR
        (SELECT count(*) FROM pg_temp.dashboard_intake_source WHERE previously_stored) <> 5 THEN
        RAISE EXCEPTION 'STOP: incomplete or edited source dataset.';
    END IF;

    IF EXISTS (
        SELECT FROM pg_temp.dashboard_intake_baseline b LEFT JOIN public.facilities f USING (slug)
        WHERE f.id IS NULL OR f.name IS DISTINCT FROM b.name OR f.display_address IS DISTINCT FROM b.address
            OR f.business_phone IS DISTINCT FROM b.phone
            OR ARRAY(SELECT s.slug FROM public.facility_sports fs JOIN public.sports s ON s.id = fs.sport_id
                WHERE fs.facility_id = f.id ORDER BY s.slug) IS DISTINCT FROM b.sports
    ) THEN RAISE EXCEPTION 'STOP: a preserved original facility differs from the saved staging readback.'; END IF;

    IF EXISTS (
        SELECT FROM pg_temp.dashboard_intake_source c JOIN public.facilities f ON f.slug <> c.slug AND (
            (lower(f.district) = lower(c.district) AND regexp_replace(lower(f.name),'[^[:alnum:]]','','g') =
                regexp_replace(lower(c.name),'[^[:alnum:]]','','g'))
            OR (c.phone IS NOT NULL AND right(regexp_replace(f.business_phone,'[^0-9]','','g'),10) = right(c.phone,10)))
    ) THEN RAISE EXCEPTION 'STOP: name/district or phone matches a different stored slug. Resolve the identity.'; END IF;

    SELECT count(*) INTO existing_count FROM public.facilities f JOIN pg_temp.dashboard_intake_source c USING (slug);
    IF existing_count NOT IN (5,20) THEN
        RAISE EXCEPTION 'STOP: expected 5 original records or a completed 20-record rerun. Found %.',existing_count;
    END IF;
    IF EXISTS (
        SELECT FROM pg_temp.dashboard_intake_source c JOIN public.facilities f USING (slug)
        WHERE f.name IS DISTINCT FROM c.name OR f.verification_status <> 'pending_verification'
            OR f.owner_id IS NOT NULL OR f.location IS NOT NULL
            OR EXISTS (SELECT FROM public.facility_booking_slots slot WHERE slot.facility_id = f.id)
            OR EXISTS (SELECT FROM public.facility_catalog listing WHERE listing.id = f.id)
            OR (NOT c.previously_stored AND (f.display_address IS DISTINCT FROM c.address OR f.business_phone IS DISTINCT FROM c.phone
                OR f.facility_type IS DISTINCT FROM c.facility_type
                OR ARRAY(SELECT s.slug FROM public.facility_sports fs JOIN public.sports s ON s.id = fs.sport_id
                    WHERE fs.facility_id = f.id ORDER BY s.slug) IS DISTINCT FROM c.sports))
    ) THEN RAISE EXCEPTION 'STOP: an existing candidate differs from the expected pending import scope.'; END IF;
END;
$preflight$;

SELECT 'PREFLIGHT PASS' AS result,
    (SELECT count(*) FROM public.facilities f JOIN pg_temp.dashboard_intake_source c USING (slug)) AS existing_before,
    (SELECT count(*) FROM pg_temp.dashboard_intake_source c WHERE NOT EXISTS
        (SELECT FROM public.facilities f WHERE f.slug = c.slug)) AS expected_inserts,
    20 AS expected_total, 0 AS duplicate_identities;

-- Only the 15 rows marked as missing in the saved source can be inserted.
WITH inserted AS (
    INSERT INTO public.facilities (id,slug,name,division,district,area,display_address,business_phone,
        facility_type,verification_status,booking_mode,iana_timezone,owner_id,location)
    SELECT gen_random_uuid(),c.slug,c.name,c.division,c.district,c.area,c.address,c.phone,
        c.facility_type,'pending_verification','request','Asia/Dhaka',NULL,NULL
    FROM pg_temp.dashboard_intake_source c
    WHERE NOT c.previously_stored AND NOT EXISTS (SELECT FROM public.facilities f WHERE f.slug = c.slug)
    ON CONFLICT (slug) DO NOTHING RETURNING id,slug
)
INSERT INTO pg_temp.dashboard_inserted SELECT id,slug FROM inserted;

INSERT INTO public.facility_sports (facility_id,sport_id)
SELECT i.id,s.id FROM pg_temp.dashboard_inserted i JOIN pg_temp.dashboard_intake_source c USING (slug)
JOIN public.sports s ON s.slug = ANY(c.sports);

DO $postflight$
DECLARE before_count integer;
DECLARE inserted_count integer;
BEGIN
    SELECT count(*) INTO before_count FROM pg_temp.dashboard_facilities_before f
        JOIN pg_temp.dashboard_intake_source c ON c.slug = f.row_value->>'slug';
    SELECT count(*) INTO inserted_count FROM pg_temp.dashboard_inserted;
    IF inserted_count <> 20 - before_count OR
        (SELECT count(*) FROM public.facilities f JOIN pg_temp.dashboard_intake_source c USING (slug)) <> 20 THEN
        RAISE EXCEPTION 'STOP: incorrect insert/readback count. Entire intake rolled back.';
    END IF;
    IF EXISTS (SELECT FROM pg_temp.dashboard_facilities_before b LEFT JOIN public.facilities f ON f.id = b.id
        WHERE to_jsonb(f) IS DISTINCT FROM b.row_value)
        OR EXISTS (SELECT * FROM pg_temp.dashboard_sports_before EXCEPT SELECT * FROM public.facility_sports)
        OR EXISTS (SELECT fs.* FROM public.facility_sports fs JOIN pg_temp.dashboard_facilities_before b ON b.id = fs.facility_id
            EXCEPT SELECT * FROM pg_temp.dashboard_sports_before)
        OR (SELECT value FROM pg_temp.dashboard_ledger_before) IS DISTINCT FROM
            (SELECT coalesce(jsonb_agg(to_jsonb(m) ORDER BY version COLLATE "C"),'[]'::jsonb)
                FROM supabase_migrations.schema_migrations m) THEN
        RAISE EXCEPTION 'STOP: an existing record, sport link or migration ledger changed. Entire intake rolled back.';
    END IF;
    IF EXISTS (
        SELECT FROM pg_temp.dashboard_intake_source c JOIN public.facilities f USING (slug)
        WHERE f.verification_status <> 'pending_verification' OR f.owner_id IS NOT NULL OR f.location IS NOT NULL
            OR EXISTS (SELECT FROM public.facility_booking_slots slot WHERE slot.facility_id = f.id)
            OR EXISTS (SELECT FROM public.facility_catalog listing WHERE listing.id = f.id)
            OR (NOT c.previously_stored AND (f.name IS DISTINCT FROM c.name OR f.division IS DISTINCT FROM c.division
                OR f.district IS DISTINCT FROM c.district OR f.area IS DISTINCT FROM c.area
                OR f.display_address IS DISTINCT FROM c.address OR f.business_phone IS DISTINCT FROM c.phone
                OR f.facility_type IS DISTINCT FROM c.facility_type OR f.booking_mode <> 'request' OR f.iana_timezone <> 'Asia/Dhaka'
                OR ARRAY(SELECT s.slug FROM public.facility_sports fs JOIN public.sports s ON s.id = fs.sport_id
                    WHERE fs.facility_id = f.id ORDER BY s.slug) IS DISTINCT FROM c.sports))
    ) THEN RAISE EXCEPTION 'STOP: postflight data or visibility differs. Entire intake rolled back.'; END IF;
    RAISE NOTICE 'PASS: % existing, % inserted, 20 matched, 0 duplicates, 0 published, 0 map pins, 0 bookable slots. Existing rows preserved.',
        before_count,inserted_count;
END;
$postflight$;

SELECT 'TRANSACTION PASS' AS result,
    (SELECT count(*) FROM pg_temp.dashboard_facilities_before f JOIN pg_temp.dashboard_intake_source c ON c.slug = f.row_value->>'slug') AS existing_before,
    (SELECT count(*) FROM pg_temp.dashboard_inserted) AS inserted_this_run,
    20 AS total_matched, 0 AS duplicate_identities, 0 AS published, 0 AS map_pins, 0 AS bookable_slots;
COMMIT;

-- C. Independent post-commit readback. Export this final 20-row grid as import evidence.
WITH expected(ordinal,slug) AS (VALUES
${source.map(row => `    (${row.ordinal}, ${quoted(row.slug)})`).join(',\n')}
), readback AS (
    SELECT e.ordinal,e.slug,f.id,f.name,f.display_address,f.business_phone,f.verification_status,
        f.owner_id IS NULL AS unassigned, f.location IS NULL AS no_map_pin,
        NOT EXISTS (SELECT FROM public.facility_booking_slots slot WHERE slot.facility_id = f.id) AS no_bookable_slots,
        NOT EXISTS (SELECT FROM public.facility_catalog listing WHERE listing.id = f.id) AS hidden_from_catalog,
        ARRAY(SELECT s.slug FROM public.facility_sports fs JOIN public.sports s ON s.id = fs.sport_id
            WHERE fs.facility_id = f.id ORDER BY s.slug) AS sports
    FROM expected e LEFT JOIN public.facilities f USING (slug)
)
SELECT r.*, count(id) OVER () AS total_matched,
    CASE WHEN count(id) OVER () = 20 AND bool_and(verification_status = 'pending_verification' AND unassigned
        AND no_map_pin AND no_bookable_slots AND hidden_from_catalog) OVER ()
        THEN 'READBACK PASS' ELSE 'READBACK FAIL' END AS readback_result
FROM readback r ORDER BY ordinal;
`;

mkdirSync(directory, { recursive: true });
writeFileSync(`${directory}/import-15-missing-facilities.sql`, sql);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
writeFileSync(`${directory}/source-hashes.json`, JSON.stringify({
  dataset: { path: sourcePath, sha256: digest(readFileSync(sourcePath)) },
  stagingReadback: { path: readbackPath, sha256: digest(readFileSync(readbackPath)) },
  sql: { path: `${directory}/import-15-missing-facilities.sql`, sha256: digest(sql) },
}, null, 2) + '\n');
console.log(`${directory}/import-15-missing-facilities.sql`);
console.log(`SHA-256 ${digest(sql)}`);
