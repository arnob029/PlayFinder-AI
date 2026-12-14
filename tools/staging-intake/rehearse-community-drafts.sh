#!/usr/bin/env bash
set -Eeuo pipefail

intake_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source "$intake_dir/../../dist/playfinder-ai-staging-checkpoint-012/rehearse-local.sh"

manifest_path="$evidence/community-drafts.sha256"
cp "$manifest" "$manifest_path"
for file in 013_player_profile_preferences.sql 014_community_match_invitations.sql 015_community_event_enrollment.sql; do
    (cd "$repo/supabase/migrations" && sha256sum "$file") >> "$manifest_path"
done
manifest="$manifest_path"
docker_local cp "$intake_dir/community-checkpoint-select.sql" "$db:$workdir/community-checkpoint.sql"
check_boundary() {
    cli db query --remote='postgresql://postgres@127.0.0.1:5432/postgres?sslmode=disable' \
        --workdir "$workdir" --read-only --output-format json --file "$workdir/community-checkpoint.sql" \
        > "$evidence/community-boundary-$1.json" 2> "$evidence/community-boundary-$1.stderr"
}
check_boundary 012
for file in 013_player_profile_preferences.sql 014_community_match_invitations.sql 015_community_event_enrollment.sql; do
    version=${file%%_*}
    docker_local cp "$repo/supabase/migrations/$file" "$db:$workdir/supabase/migrations/"
    verify_payload "$((10#$version))"
    cli migration up --local --workdir "$workdir" > "$evidence/community-apply-$version.log" 2>&1
    [[ $(grep -c '^Applying migration ' "$evidence/community-apply-$version.log") -eq 1 ]]
    grep -Fx "Applying migration $file..." "$evidence/community-apply-$version.log" >/dev/null
    expect_ledger "$((10#$version))"
    check_boundary "$version"
done
python3 - "$evidence" <<'PY'
import json
from pathlib import Path
import sys

evidence = Path(sys.argv[1])
expected = {}
for n in range(12, 16):
    version = f"{n:03}"
    payload = (evidence / f"community-boundary-{version}.json").read_text()
    row, = json.loads("\n".join(line for line in payload.splitlines() if not line.startswith("Target: ")))
    assert row["last_version"] == version and row["failure_count"] == 0 and row["failures"] is None, row
    assert row["entries"] == (evidence / f"ledger-{n}.log").read_text().splitlines()
    for prior, digest in expected.items():
        assert row[f"fingerprint_001_{prior}"] == digest, row
    expected[version] = row["full_fingerprint"]
print("PASS: exact 012–015 boundary metadata and retained prior ledger fingerprints.")
PY
psql_local -f - < "$repo/supabase/tests/community_preferences_invitations_events.sql" > "$evidence/community-drafts-regression.log" 2>&1
cli migration up --local --workdir "$workdir" > "$evidence/community-drafts-repeat.log" 2>&1
grep -Fx 'Local database is up to date.' "$evidence/community-drafts-repeat.log" >/dev/null
ledger | diff -u "$evidence/ledger-15.log" -
printf '%s\n' 'PASS: isolated 013–015 drafts, authorization and workflows, repeat ledger.' | tee "$evidence/community-drafts-status.txt"
