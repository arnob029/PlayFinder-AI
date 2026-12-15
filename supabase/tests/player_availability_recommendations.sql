-- Explicitly synthetic, disposable native database fixtures for migration 023. Never run on hosted staging.
BEGIN;
SET LOCAL plpgsql.check_asserts=on;
INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data)
SELECT ('f5000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'synthetic-availability-'||i||'@example.test',now(),
 jsonb_build_object('registration_role','player','account_name','synthetic_availability_'||i,'display_name','Synthetic availability test '||i)
FROM generate_series(1,3) i;
INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES
 ('f5000000-0000-4000-8000-000000000010','synthetic-availability-owner@example.test',now(),'{"registration_role":"owner","account_name":"Synthetic availability business","display_name":"Synthetic availability Owner"}');
INSERT INTO public.player_sport_positions(player_id,sport_id,position_key)
SELECT p.user_id,s.id,'midfielder' FROM public.player_profiles p CROSS JOIN public.sports s
WHERE p.user_id::text LIKE 'f5000000-%' AND s.slug='football';

-- Player 1 reads defaults, then saves district, style and availability through the RPC only.
SELECT set_config('request.jwt.claim.sub','f5000000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
DO $$ DECLARE prefs jsonb; BEGIN
 prefs:=public.get_my_player_preferences();
 ASSERT prefs ?& ARRAY['skill','positions','availablePositions','district','style','availability'];
 ASSERT prefs->'availability'='[]'::jsonb AND prefs->>'district' IS NULL;
 BEGIN PERFORM public.list_player_recommendation_inputs(); RAISE EXCEPTION 'Missing availability accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 PERFORM public.save_my_player_availability('dhaka','attacking',ARRAY['weekend_evening','weekday_morning','weekend_evening']);
 prefs:=public.get_my_player_preferences();
 ASSERT prefs->>'district'='dhaka', prefs::text;
 ASSERT prefs->>'style'='attacking';
 ASSERT prefs->'availability'='["weekday_morning","weekend_evening"]'::jsonb, prefs::text;
 BEGIN PERFORM public.save_my_player_availability('invented','balanced',ARRAY[]::text[]); RAISE EXCEPTION 'Invalid district accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.save_my_player_availability('dhaka','competitive',ARRAY[]::text[]); RAISE EXCEPTION 'Invalid style accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.save_my_player_availability('dhaka','balanced',ARRAY['midnight']); RAISE EXCEPTION 'Invalid window accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.save_my_player_availability('dhaka','balanced',NULL); RAISE EXCEPTION 'Null windows accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END; $$;
RESET ROLE;
-- The stored district is the canonical name used by the public Player projection.
DO $$ BEGIN
 ASSERT (SELECT preferred_district FROM public.player_profiles WHERE user_id='f5000000-0000-4000-8000-000000000001')='Dhaka';
 ASSERT (SELECT preferred_district IS NULL FROM public.player_profiles WHERE user_id='f5000000-0000-4000-8000-000000000002');
END; $$;

-- Player 2 shares one window, Player 3 shares none; only Player 2 becomes a candidate.
SELECT set_config('request.jwt.claim.sub','f5000000-0000-4000-8000-000000000002',true);
SET LOCAL ROLE authenticated;
SELECT public.save_my_player_availability('gazipur','balanced',ARRAY['weekend_evening','weekend_morning']);
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','f5000000-0000-4000-8000-000000000003',true);
SET LOCAL ROLE authenticated;
SELECT public.save_my_player_availability('dhaka','balanced',ARRAY['weekday_afternoon']);
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','f5000000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
DO $$ DECLARE got record; BEGIN
 ASSERT (SELECT count(*)=1 FROM public.list_player_recommendation_inputs() WHERE username LIKE 'synthetic_availability_%');
 SELECT * INTO got FROM public.list_player_recommendation_inputs() WHERE username='synthetic_availability_2';
 ASSERT got.preferred_district='Gazipur';
 ASSERT (got.features->>'availability_overlap_ratio')::numeric BETWEEN 0.33 AND 0.34, got.features::text;
 ASSERT got.features->>'distance_km'='18.0', got.features::text;
 ASSERT got.features->>'playing_style_pair'='attacking__balanced';
 ASSERT NOT got.features ?| ARRAY['email','phone','id','address'];
END; $$;
RESET ROLE;

-- Error hints distinguish invalid requests from incomplete profiles; HINT is read via GET STACKED DIAGNOSTICS.
SELECT set_config('request.jwt.claim.sub','f5000000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
DO $$ DECLARE hint text; BEGIN
 BEGIN PERFORM public.list_player_recommendation_inputs(NULL,'tennis'); RAISE EXCEPTION 'Invalid sport accepted';
 EXCEPTION WHEN invalid_parameter_value THEN GET STACKED DIAGNOSTICS hint=PG_EXCEPTION_HINT; ASSERT hint='invalid', hint; END;
 PERFORM public.save_my_player_availability('dhaka','attacking',ARRAY[]::text[]);
 BEGIN PERFORM public.list_player_recommendation_inputs(); RAISE EXCEPTION 'Empty availability accepted';
 EXCEPTION WHEN invalid_parameter_value THEN GET STACKED DIAGNOSTICS hint=PG_EXCEPTION_HINT; ASSERT hint='profile_incomplete', hint; END;
END; $$;
RESET ROLE;

-- Owners and guests cannot read or write Player availability.
SELECT set_config('request.jwt.claim.sub','f5000000-0000-4000-8000-000000000010',true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 BEGIN PERFORM public.save_my_player_availability('dhaka','balanced',ARRAY['weekend_evening']); RAISE EXCEPTION 'Owner write accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.get_my_player_preferences(); RAISE EXCEPTION 'Owner read accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END; $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','',true);
SET LOCAL ROLE anon;
DO $$ BEGIN
 BEGIN PERFORM public.save_my_player_availability('dhaka','balanced',ARRAY['weekend_evening']); RAISE EXCEPTION 'Guest write accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END; $$;
RESET ROLE;
ROLLBACK;
