#!/usr/bin/env bash
set -Eeuo pipefail
intake_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# Existing isolated, network-none native PostgreSQL 17.12 rehearsal and cleanup.
source "$intake_dir/rehearse-community-drafts.sh"
for file in 016_owner_application_approval.sql 017_authenticated_pending_facility_previews.sql; do
  version=${file%%_*}
  {
    printf '%s\n' 'BEGIN;'
    sed '/^BEGIN;$/d; /^COMMIT;$/d' "$repo/supabase/migrations/$file"
    printf '%s\n' 'ROLLBACK;'
  } | psql_local -f - > "$evidence/rollback-$version.log" 2>&1
  if [[ $version == 016 ]]; then
    psql_local -At -c "SELECT to_regclass('public.owner_applications') IS NULL" | grep -Fx t
  else
    psql_local -At -c "SELECT to_regprocedure('public.list_pending_facility_previews(uuid,integer,text)') IS NULL" | grep -Fx t
  fi
  (cd "$repo/supabase/migrations" && sha256sum "$file") >> "$manifest"
  docker_local cp "$repo/supabase/migrations/$file" "$db:$workdir/supabase/migrations/"
  verify_payload "$((10#$version))"
  cli migration up --local --workdir "$workdir" > "$evidence/apply-$version.log" 2>&1
  expect_ledger "$((10#$version))"
done
psql_local -f - < "$repo/supabase/tests/owner_application_approval.sql" > "$evidence/owner-016.log" 2>&1
psql_local -f - < "$repo/supabase/tests/pending_facility_previews.sql" > "$evidence/previews-017.log" 2>&1
# Test fixtures roll back; no hosted users or emails are created.
psql_local -At -c "SELECT current_setting('server_version')" > "$evidence/native-version.txt"
if psql_local -f - < "$repo/supabase/migrations/018_initial_player_facility_catalog.sql" > "$evidence/missing-source-018.log" 2>&1; then
  echo 'Expected atomic failure for missing source records'; exit 1
fi
psql_local -At -c "SELECT to_regclass('public.player_facility_publications') IS NULL" | grep -Fx t
{
  printf '%s\n' 'BEGIN;' 'SET LOCAL plpgsql.check_asserts = on;'
  cat "$repo/supabase/tests/initial_player_catalog.sql"
  sed '/^BEGIN;$/d; /^COMMIT;$/d' "$repo/supabase/migrations/018_initial_player_facility_catalog.sql"
  cat "$repo/supabase/tests/initial_player_catalog_assertions.sql"
  printf '%s\n' 'ROLLBACK;'
} | psql_local -f - > "$evidence/catalog-018.log" 2>&1
psql_local -At -c "SELECT to_regclass('public.player_facility_publications') IS NULL" | grep -Fx t
printf '%s\n' 'PASS: native PostgreSQL 17.12, baseline 001-015, 016/017 actor tests, 018 atomic publication and rollback.'
