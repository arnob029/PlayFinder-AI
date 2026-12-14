#!/usr/bin/env bash
set -Eeuo pipefail

intake_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source "$intake_dir/../../dist/playfinder-ai-staging-checkpoint-012/rehearse-local.sh"

endpoint='--remote=postgresql://postgres@127.0.0.1:5432/postgres?sslmode=disable'
docker_local cp "$intake_dir/import-reviewed-facilities.sql" "$db:$workdir/intake.sql"
docker_local cp "$intake_dir/verify-reviewed-facilities.sql" "$db:$workdir/intake-verify.sql"
for attempt in first repeat; do
    cli db query "$endpoint" --workdir "$workdir" --yes --output-format json --file "$workdir/intake.sql" \
        > "$evidence/intake-$attempt.json" 2> "$evidence/intake-$attempt.stderr"
done
cli db query "$endpoint" --workdir "$workdir" --read-only --output-format json --file "$workdir/intake-verify.sql" \
    > "$evidence/intake-verify.json" 2> "$evidence/intake-verify.stderr"
python3 - "$evidence" <<'PY'
import json
from pathlib import Path
import sys

evidence = Path(sys.argv[1])
def read(name):
    payload = (evidence / f"intake-{name}.json").read_text()
    return json.loads("\n".join(line for line in payload.splitlines() if not line.startswith("Target: ")))

first, repeat, verify = map(read, ("first", "repeat", "verify"))
assert len(first) == len(repeat) == len(verify) == 5
assert all(row["result"] == "inserted_pending" for row in first)
assert all(row["result"] == "skipped_existing" for row in repeat)
for result, row in zip(first, verify):
    assert result["slug"] == row["slug"]
    assert row["verification_status"] == "pending_verification"
    assert row["unassigned"] and row["no_unverified_coordinates"] and row["no_published_slots"] and row["hidden_from_catalog"]
    assert len(row["sports"]) == result["sports_inserted"]
print("PASS: 5 pending on first run, 5 skipped on repeat, exact readback.")
PY
psql_local -f - < "$repo/supabase/tests/booking_conflicts.sql" > "$evidence/booking-conflicts.log" 2>&1
