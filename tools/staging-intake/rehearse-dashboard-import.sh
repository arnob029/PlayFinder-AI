#!/usr/bin/env bash
set -Eeuo pipefail

intake_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source "$intake_dir/rehearse-local.sh"
dashboard_dir="$repo/dist/playfinder-ai-local-acceptance/manual-dashboard-intake-20"
dashboard_sql="$dashboard_dir/import-15-missing-facilities.sql"
sha256sum "$dashboard_sql" > "$evidence/dashboard-script.sha256"

snapshot_existing() {
    psql_local -At -c "SELECT md5(jsonb_agg(to_jsonb(f) ORDER BY f.id)::text) FROM public.facilities f
        WHERE slug IN ('turf-nation-tejgaon','jaff-arena-bashundhara','oxygen-sports-zone-bayazid','rajshahi-turf-chondrima','kick-off-rajshahi-shyampur');
        SELECT md5(jsonb_agg(to_jsonb(m) ORDER BY version)::text) FROM supabase_migrations.schema_migrations m;"
}
snapshot_existing > "$evidence/dashboard-preservation-before.txt"
initial_total=$(psql_local -At -c 'SELECT count(*) FROM public.facilities')

# A different slug using a supplied business phone must cancel the complete batch.
psql_local -c "INSERT INTO public.facilities (slug,name,division,district,area,display_address,business_phone,facility_type)
    VALUES ('qa-dashboard-conflict','Synthetic manual fallback conflict','Chattogram','Chattogram','Synthetic','Synthetic','+8801829694369','other');" \
    > "$evidence/dashboard-conflict-setup.log" 2>&1
if psql_local -f - < "$dashboard_sql" > "$evidence/dashboard-conflict.log" 2>&1; then
    echo 'Expected collision failure was accepted.' >&2
    exit 1
fi
grep -F 'STOP: name/district or phone matches a different stored slug.' "$evidence/dashboard-conflict.log" >/dev/null
psql_local -At -c 'SELECT count(*) FROM public.facilities' \
    > "$evidence/dashboard-conflict-new-count.txt"
[[ $(cat "$evidence/dashboard-conflict-new-count.txt") == $((initial_total + 1)) ]]
psql_local -c "DELETE FROM public.facilities WHERE slug = 'qa-dashboard-conflict' AND name = 'Synthetic manual fallback conflict';" \
    > "$evidence/dashboard-conflict-cleanup.log" 2>&1

for attempt in first repeat; do
    psql_local -f - < "$dashboard_sql" > "$evidence/dashboard-$attempt.log" 2>&1
done
grep -F 'PASS: 5 existing, 15 inserted, 20 matched, 0 duplicates, 0 published, 0 map pins, 0 bookable slots. Existing rows preserved.' "$evidence/dashboard-first.log" >/dev/null
grep -F 'PASS: 20 existing, 0 inserted, 20 matched, 0 duplicates, 0 published, 0 map pins, 0 bookable slots. Existing rows preserved.' "$evidence/dashboard-repeat.log" >/dev/null
[[ $(grep -c 'READBACK PASS' "$evidence/dashboard-first.log") == 20 ]]
[[ $(grep -c 'READBACK PASS' "$evidence/dashboard-repeat.log") == 20 ]]
snapshot_existing > "$evidence/dashboard-preservation-after.txt"
diff -u "$evidence/dashboard-preservation-before.txt" "$evidence/dashboard-preservation-after.txt"

psql_local -At -c "SELECT jsonb_build_object('columns',(
    SELECT jsonb_agg(jsonb_build_object('table',c.relname,'column',a.attname,'type',format_type(a.atttypid,a.atttypmod),
        'notNull',a.attnotnull,'default',pg_get_expr(d.adbin,d.adrelid)) ORDER BY c.relname,a.attnum)
    FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_catalog.pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
    LEFT JOIN pg_catalog.pg_attrdef d ON d.adrelid = c.oid AND d.adnum = a.attnum
    WHERE n.nspname = 'public' AND c.relname IN ('facilities','facility_sports','sports')),
    'constraints',(SELECT jsonb_agg(jsonb_build_object('name',conname,'table',conrelid::regclass::text,'definition',pg_get_constraintdef(oid)))
        FROM pg_catalog.pg_constraint WHERE conrelid IN ('public.facilities'::regclass,'public.facility_sports'::regclass,'public.sports'::regclass)),
    'indexes',(SELECT jsonb_agg(pg_get_indexdef(indexrelid)) FROM pg_catalog.pg_index
        WHERE indrelid IN ('public.facilities'::regclass,'public.facility_sports'::regclass,'public.sports'::regclass)))" \
    > "$evidence/dashboard-disposable-schema.json"

# Independently verify the persisted rows after both script transactions have committed.
node_path=$(wslpath -w "$intake_dir/appendix-a-20.mjs")
node.exe "$node_path" read > "$evidence/dashboard-independent-read.sql"
psql_local -At -c "SELECT row_to_json(q) FROM ($(cat "$evidence/dashboard-independent-read.sql" | sed 's/;[[:space:]]*$//')) q" \
    > "$evidence/dashboard-independent-read.jsonl"
python3 - "$evidence" "$intake_dir/appendix-a-facilities.json" <<'PY'
import json
from pathlib import Path
import sys

evidence, dataset = map(Path, sys.argv[1:])
rows = [json.loads(line) for line in (evidence / 'dashboard-independent-read.jsonl').read_text().splitlines()]
source = json.loads(dataset.read_text())
assert len(rows) == 20 and len({row['slug'] for row in rows}) == 20
for row, expected in zip(rows, source, strict=True):
    assert row['slug'] == expected['slug'] and row['decision'] == 'existing'
    assert row['verification_status'] == 'pending_verification' and row['unassigned']
    assert not (row['has_coordinates'] or row['has_slots'] or row['published'])
    if not expected.get('previouslyStored'):
        assert row['display_address'] == expected['address'] and row['business_phone'] == expected['phone']
        assert row['stored_sports'] == sorted(expected['sports'])
print('PASS: Dashboard SQL first run 15 inserts plus 5 preserved; repeat 0 inserts; 20 independent readbacks; collision rollback; ledger unchanged.')
PY
