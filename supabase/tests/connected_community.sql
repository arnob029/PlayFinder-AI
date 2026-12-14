-- Run only on disposable local Supabase after migration 011. All fixtures roll back.
BEGIN;

INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data)
SELECT ('ba7202cc-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
  'qa_gc_' || lpad(n::text, 3, '0') || '@example.invalid',
  CASE WHEN n <> 132 THEN now() END,
  jsonb_build_object('registration_role', CASE WHEN n = 133 THEN 'owner' ELSE 'player' END,
    'account_name', 'qa_gc_' || lpad(n::text, 3, '0'), 'display_name', 'Synthetic QA ' || n)
FROM generate_series(1, 133) n;

UPDATE public.profiles SET account_status = 'suspended' WHERE username = 'qa_gc_131';
UPDATE public.profiles SET private_phone = 'PRIVATE_PHONE_SENTINEL' WHERE username = 'qa_gc_001';
UPDATE public.player_profiles SET preferred_district = 'dhaka', preferred_area = 'PRIVATE_AREA_SENTINEL'
WHERE user_id = 'ba7202cc-0000-4000-8000-000000000001';
UPDATE public.player_profiles SET preferred_district = 'PRIVATE_DISTRICT_SENTINEL'
WHERE user_id = 'ba7202cc-0000-4000-8000-000000000002';
INSERT INTO public.player_sport_positions (player_id, sport_id, position_key)
SELECT 'ba7202cc-0000-4000-8000-000000000001', sports.id, assignment.position
FROM (VALUES ('football', 'defender'), ('cricket', 'bowler'), ('football', 'PRIVATE_POSITION_SENTINEL')) assignment(sport, position)
JOIN public.sports ON sports.slug = assignment.sport;

SET LOCAL ROLE anon;
DO $$
DECLARE
  cursor_name text;
  usernames text[];
  seen integer := 0;
  pages integer := 0;
  player jsonb;
BEGIN
  LOOP
    SELECT array_agg(username ORDER BY username COLLATE "C") INTO usernames
      FROM public.search_community_players(p_after => cursor_name, p_search => '@qa_gc_', p_limit => 25);
    EXIT WHEN usernames IS NULL;
    IF cursor_name IS NOT NULL AND usernames[1] COLLATE "C" <= cursor_name COLLATE "C" THEN
      RAISE EXCEPTION 'cursor repeated a record';
    END IF;
    seen := seen + cardinality(usernames);
    pages := pages + 1;
    cursor_name := usernames[cardinality(usernames)];
  END LOOP;
  IF seen <> 130 OR pages <> 6 OR cursor_name <> 'qa_gc_130'
    OR NOT EXISTS (SELECT FROM public.get_community_player('QA_GC_130'))
    OR EXISTS (SELECT FROM public.get_community_player('qa_gc_131'))
    OR EXISTS (SELECT FROM public.get_community_player('qa_gc_132')) THEN
    RAISE EXCEPTION 'public directory pagination, visibility, or direct lookup failed (%)', seen;
  END IF;

  SELECT to_jsonb(p) INTO player FROM public.get_community_player('qa_gc_001') p;
  IF player->'preferred_sports' IS DISTINCT FROM '["cricket","football"]'::jsonb
    OR player->'sport_positions' IS DISTINCT FROM '{"cricket":["bowler"],"football":["defender"]}'::jsonb
    OR player->>'preferred_district' IS DISTINCT FROM 'Dhaka'
    OR player::text LIKE '%SENTINEL%'
    OR EXISTS (SELECT FROM public.get_community_player('qa_gc_002') WHERE preferred_district IS NOT NULL)
    OR NOT EXISTS (SELECT FROM public.search_community_players(p_sport => 'football', p_position => 'defender', p_district => 'dhaka'))
    OR EXISTS (SELECT FROM public.search_community_players(p_search => 'qa_gc_001', p_sport => 'football', p_position => 'bowler')) THEN
    RAISE EXCEPTION 'public fields or sport-qualified filters failed';
  END IF;
  IF has_table_privilege(current_user, 'public.player_profiles', 'SELECT')
    OR has_schema_privilege(current_user, 'app_private', 'USAGE')
    OR has_function_privilege(current_user, 'public.change_community_participation(uuid,text,text)', 'EXECUTE')
    OR has_function_privilege(current_user, 'public.list_community_join_requests(uuid)', 'EXECUTE')
    OR has_function_privilege(current_user, 'public.create_community_match(text,text,timestamp,timestamp,integer,text,text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'unexpected anonymous grants';
  END IF;
  RAISE NOTICE 'PASS: 130 public players, 6 cursor pages, independent record 130, canonical privacy and filter checks';
END;
$$;
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'ba7202cc-0000-4000-8000-000000000001', true);
DO $$
DECLARE match_id uuid;
BEGIN
  BEGIN
    PERFORM public.create_community_match('football', 'PRIVATE_ADDRESS', '2099-08-01 13:00', '2099-08-01 15:00', 2, 'any');
    RAISE EXCEPTION 'private invalid district accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  match_id := public.create_community_match('football', 'dhaka', '2099-08-01 13:00', '2099-08-01 15:00',
    2, 'any', 'PRIVATE_VENUE_SENTINEL', 'PRIVATE_INSTRUCTIONS_SENTINEL');
  PERFORM set_config('qa.community_match', match_id::text, true);
  IF NOT EXISTS (SELECT FROM public.get_match_tier3_details(match_id) WHERE exact_venue_details = 'PRIVATE_VENUE_SENTINEL')
    OR has_table_privilege(current_user, 'public.matches', 'INSERT,UPDATE')
    OR has_table_privilege(current_user, 'public.match_members', 'INSERT,UPDATE')
    OR has_table_privilege(current_user, 'public.match_private_details', 'SELECT') THEN
    RAISE EXCEPTION 'organizer venue access or direct grants failed';
  END IF;
  RAISE NOTICE 'PASS: creation validation, organizer venue access, raw table grants';
END;
$$;
RESET ROLE;

SET LOCAL ROLE anon;
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM public.matches
      WHERE id = current_setting('qa.community_match')::uuid AND area = 'Dhaka' AND district = 'Dhaka'
        AND starts_at = '2099-08-01 07:00Z'::timestamptz AND status = 'Open')
    OR has_column_privilege(current_user, 'public.matches', 'organizer_id', 'SELECT') THEN
    RAISE EXCEPTION 'anonymous match privacy or Dhaka time conversion failed';
  END IF;
  RAISE NOTICE 'PASS: anonymous coarse match projection and Dhaka time conversion';
END;
$$;
RESET ROLE;

SET LOCAL ROLE authenticated;
DO $$
DECLARE
  match_id uuid := current_setting('qa.community_match')::uuid;
  actor text;
BEGIN
  FOREACH actor IN ARRAY ARRAY['000000000131', '000000000133'] LOOP
    PERFORM set_config('request.jwt.claim.sub', 'ba7202cc-0000-4000-8000-' || actor, true);
    BEGIN
      PERFORM public.create_community_match('football', 'dhaka', '2099-08-01 13:00', '2099-08-01 15:00', 2, 'any');
      RAISE EXCEPTION 'unauthorized creation succeeded';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
      PERFORM public.change_community_participation(match_id, 'request_join');
      RAISE EXCEPTION 'unauthorized join succeeded';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
  END LOOP;
  FOREACH actor IN ARRAY ARRAY['000000000002', '000000000003', '000000000004'] LOOP
    PERFORM set_config('request.jwt.claim.sub', 'ba7202cc-0000-4000-8000-' || actor, true);
    IF public.change_community_participation(match_id, 'request_join') <> 'Joined' THEN
      RAISE EXCEPTION 'join did not enter Joined';
    END IF;
    BEGIN
      PERFORM public.get_match_tier3_details(match_id);
      RAISE EXCEPTION 'unconfirmed player accessed venue';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
      PERFORM public.list_community_join_requests(match_id);
      RAISE EXCEPTION 'nonorganizer read the join queue';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
      PERFORM public.change_community_participation(match_id, 'confirm', 'qa_gc_002');
      RAISE EXCEPTION 'nonorganizer confirmed a participant';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
  END LOOP;
  PERFORM set_config('request.jwt.claim.sub', 'ba7202cc-0000-4000-8000-000000000001', true);
  IF (SELECT count(*) FROM public.list_community_join_requests(match_id)) <> 3 THEN
    RAISE EXCEPTION 'organizer did not see all pending requests';
  END IF;
  IF public.change_community_participation(match_id, 'confirm', 'qa_gc_002') <> 'Confirmed' THEN
    RAISE EXCEPTION 'organizer failed to confirm the first player';
  END IF;
  IF public.change_community_participation(match_id, 'confirm', 'qa_gc_003') <> 'Confirmed' THEN
    RAISE EXCEPTION 'organizer failed to confirm the second player';
  END IF;
  IF NOT EXISTS (SELECT FROM public.matches WHERE id = match_id AND status = 'Full') THEN
    RAISE EXCEPTION 'match did not become Full';
  END IF;
  BEGIN
    PERFORM public.change_community_participation(match_id, 'confirm', 'qa_gc_004');
    RAISE EXCEPTION 'match overfilled';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub', 'ba7202cc-0000-4000-8000-000000000002', true);
  IF NOT EXISTS (SELECT FROM public.get_match_tier3_details(match_id)
      WHERE exact_venue_details = 'PRIVATE_VENUE_SENTINEL' AND meeting_instructions = 'PRIVATE_INSTRUCTIONS_SENTINEL') THEN
    RAISE EXCEPTION 'confirmed participant could not see private venue';
  END IF;
  IF public.change_community_participation(match_id, 'leave') <> 'Left' THEN
    RAISE EXCEPTION 'confirmed participant could not leave';
  END IF;
  IF NOT EXISTS (SELECT FROM public.matches WHERE id = match_id AND status = 'Open') THEN
    RAISE EXCEPTION 'leaving did not release capacity';
  END IF;
  BEGIN
    PERFORM public.get_match_tier3_details(match_id);
    RAISE EXCEPTION 'former participant retained exact venue access';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RAISE NOTICE 'PASS: Owner and suspended denial, Joined vs Confirmed venue, organizer authorization, capacity and leave';
END;
$$;
RESET ROLE;
ROLLBACK;
