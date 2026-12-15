#!/usr/bin/env bash
set -Eeuo pipefail
intake_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source "$intake_dir/rehearse-player-catalog.sh"
psql_local -f - < "$repo/supabase/tests/initial_player_catalog.sql" > "$evidence/source-fixtures.log" 2>&1
for file in 018_initial_player_facility_catalog.sql 019_owner_self_registration.sql 020_player_facility_contact_details.sql 021_private_profile_avatars.sql 022_dashboard_contact_and_guest_boundaries.sql; do
 version=${file%%_*}
 if [[ $version == 021 ]]; then
  # The historical database-only image lacks Storage. Install the real cached vendor schema;
  # the helper shares only the disposable network-none database's loopback namespace.
  docker_local run --rm --pull never --network "container:$db" --label "checkpoint=$db" \
   -e DATABASE_URL='postgresql://supabase_storage_admin@127.0.0.1:5432/postgres' \
   -e PGRST_JWT_SECRET='synthetic-disposable-storage-rehearsal-only' \
   -e AUTH_JWT_SECRET='synthetic-disposable-storage-rehearsal-only' \
   -e ANON_KEY='synthetic-disposable-only' -e SERVICE_KEY='synthetic-disposable-only' \
   -e POSTGREST_URL='http://127.0.0.1:3000' -e STORAGE_BACKEND=file \
   --entrypoint node public.ecr.aws/supabase/storage-api:v1.106.5 dist/scripts/migrate-call.js \
   > "$evidence/storage-vendor-migrations.log" 2>&1
 fi
 (cd "$repo/supabase/migrations" && sha256sum "$file") >> "$manifest"
 docker_local cp "$repo/supabase/migrations/$file" "$db:$workdir/supabase/migrations/"
 verify_payload "$((10#$version))"
 cli migration up --local --workdir "$workdir" > "$evidence/apply-$version.log" 2>&1
 expect_ledger "$((10#$version))"
done
psql_local -f - < "$repo/supabase/tests/integration_019_022.sql" > "$evidence/integration-019-022.log" 2>&1
cli migration up --local --workdir "$workdir" > "$evidence/repeat-019-022.log" 2>&1
grep -F 'up to date' "$evidence/repeat-019-022.log"
if [[ ${1:-} == --recommendations ]]; then
 psql_local -f - < "$repo/tools/staging-intake/player-recommendation-inputs-proposal.sql" > "$evidence/recommendation-proposal.log" 2>&1
 psql_local -f - < "$repo/tools/staging-intake/test-player-recommendation-inputs.sql" > "$evidence/recommendation-tests.log" 2>&1
 printf '%s\n' 'PASS: proposed recommendation RPC tested locally only; no hosted application authorized.'
fi
printf '%s\n' 'PASS: isolated PostgreSQL 17.12, exact 001-022 install and role/Storage/contact regressions. No hosted migrations applied.'
