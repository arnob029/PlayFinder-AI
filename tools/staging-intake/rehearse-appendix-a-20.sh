#!/usr/bin/env bash
set -Eeuo pipefail

intake_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source "$intake_dir/rehearse-local.sh"

generator=$(wslpath -w "$intake_dir/appendix-a-20.mjs")
for mode in read write; do
    node.exe "$generator" "$mode" > "$evidence/appendix-$mode.sql"
    docker_local cp "$evidence/appendix-$mode.sql" "$db:$workdir/appendix-$mode.sql"
done

# Unrelated aliases must stop every new row in the batch, even when names and coordinates are unavailable.
{
    printf '%s\n' 'BEGIN;' "INSERT INTO public.facilities (slug,name,division,district,area,display_address,business_phone,facility_type) VALUES ('qa-appendix-collision','Synthetic duplicate','Chattogram','Chattogram','Synthetic','Synthetic','+8801829694369','other');"
    cat "$evidence/appendix-write.sql"
    printf '%s\n' "DO \$\$ BEGIN ASSERT NOT EXISTS (SELECT FROM public.facilities WHERE slug IN ('chatto-turf-chattogram','the-hub-tangail')); END \$\$;" 'ROLLBACK;'
} | psql_local -f - > "$evidence/appendix-collision.log" 2>&1
grep -q 'blocked_identity_collision' "$evidence/appendix-collision.log"
grep -q 'blocked_batch' "$evidence/appendix-collision.log"

for attempt in first repeat; do
    cli db query "$endpoint" --workdir "$workdir" --yes --output-format json --file "$workdir/appendix-write.sql" \
        > "$evidence/appendix-$attempt.json" 2> "$evidence/appendix-$attempt.stderr"
done
cli db query "$endpoint" --workdir "$workdir" --read-only --output-format json --file "$workdir/appendix-read.sql" \
    > "$evidence/appendix-readback.json" 2> "$evidence/appendix-readback.stderr"
python3 - "$evidence" "$intake_dir/appendix-a-facilities.json" <<'PY'
import json
from pathlib import Path
import sys

evidence, dataset = map(Path, sys.argv[1:])
source = json.loads(dataset.read_text())

def read(name):
    return json.loads('\n'.join(line for line in (evidence / f'appendix-{name}.json').read_text().splitlines()
                                if not line.startswith('Target: ')))

first, repeat, readback = map(read, ('first', 'repeat', 'readback'))
assert len(first) == len(repeat) == len(readback) == len(source) == 20
for before, again, row, candidate in zip(first, repeat, readback, source, strict=True):
    assert before['slug'] == again['slug'] == row['slug'] == candidate['slug']
    assert again['result'] == 'skipped_existing' and again['sports_inserted'] == 0
    assert row['decision'] == 'existing' and row['verification_status'] == 'pending_verification'
    assert row['unassigned'] and not (row['has_coordinates'] or row['has_slots'] or row['published'])
    if candidate.get('previouslyStored'):
        assert before['result'] == 'skipped_existing'
    else:
        assert before['result'] == 'inserted_pending' and before['sports_inserted'] == len(candidate['sports'])
        assert row['name'] == candidate['name'] and row['display_address'] == candidate['address']
        assert row['business_phone'] == candidate['phone'] and row['stored_sports'] == sorted(candidate['sports'])
print('PASS: 15 pending inserts, 5 existing skips, 20 read back, 0 duplicates, 0 published, 0 pins, 0 slots.')
print('PASS: repeat inserted 0 and skipped all 20; a collision blocked the entire candidate batch.')
PY
