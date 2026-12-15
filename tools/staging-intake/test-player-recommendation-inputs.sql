-- Explicitly synthetic, disposable native database fixtures. Never run on hosted staging.
BEGIN;
SET LOCAL plpgsql.check_asserts=on;
INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data)
SELECT ('f4000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'synthetic-ai-'||i||'@example.test',CASE WHEN i<>8 THEN now() END,
 jsonb_build_object('registration_role','player','account_name','synthetic_ai_'||i,'display_name','Synthetic local AI test '||i)
FROM generate_series(1,9) i;
INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES
 ('f4000000-0000-4000-8000-000000000010','synthetic-ai-owner@example.test',now(),'{"registration_role":"owner","account_name":"Synthetic local business","display_name":"Synthetic local Owner"}'),
 ('f4000000-0000-4000-8000-000000000011','synthetic-ai-admin@example.test',now(),'{}');
INSERT INTO public.profiles(id,username,display_name,role_key) VALUES('f4000000-0000-4000-8000-000000000011','synthetic_ai_admin','Synthetic local Admin','super_admin');
UPDATE public.profiles SET account_status='suspended' WHERE username='synthetic_ai_9';
UPDATE public.player_profiles SET availability_windows='["weekend_evening"]',preferred_district='Dhaka'
 WHERE user_id::text LIKE 'f4000000-%';
INSERT INTO public.player_sport_positions(player_id,sport_id,position_key)
SELECT p.user_id,s.id,'midfielder' FROM public.player_profiles p CROSS JOIN public.sports s WHERE p.user_id::text LIKE 'f4000000-%' AND s.slug='football';
SELECT set_config('request.jwt.claim.sub','f4000000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
DO $$ DECLARE row record; BEGIN
 ASSERT (SELECT count(*)=6 FROM public.list_player_recommendation_inputs());
 ASSERT NOT EXISTS(SELECT FROM public.list_player_recommendation_inputs() WHERE username IN ('synthetic_ai_1','synthetic_ai_8','synthetic_ai_9'));
 FOR row IN SELECT * FROM public.list_player_recommendation_inputs() LOOP
  ASSERT row.features->>'position_pair'='midfielder__midfielder';
  ASSERT (row.features->>'availability_overlap_ratio')::numeric=1;
  ASSERT row.features->>'previous_shared_matches'='0';
  ASSERT (SELECT count(*)=10 FROM jsonb_object_keys(row.features));
  ASSERT NOT row.features ?| ARRAY['email','phone','id','address'];
 END LOOP;
 BEGIN PERFORM public.list_player_recommendation_inputs(NULL,'tennis'); RAISE EXCEPTION 'Invalid sport accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END; $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','f4000000-0000-4000-8000-000000000010',true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN BEGIN PERFORM public.list_player_recommendation_inputs(); RAISE EXCEPTION 'Owner accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END; END; $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','f4000000-0000-4000-8000-000000000011',true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN BEGIN PERFORM public.list_player_recommendation_inputs(); RAISE EXCEPTION 'Admin accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END; END; $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','f4000000-0000-4000-8000-000000000001',true);
UPDATE public.player_profiles SET availability_windows='[]' WHERE user_id='f4000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
DO $$ BEGIN BEGIN PERFORM public.list_player_recommendation_inputs(); RAISE EXCEPTION 'Missing availability fabricated'; EXCEPTION WHEN sqlstate '22023' THEN NULL; END; END; $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','',true);
SET LOCAL ROLE anon;
DO $$ BEGIN BEGIN PERFORM public.list_player_recommendation_inputs(); RAISE EXCEPTION 'Guest accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END; END; $$;
RESET ROLE;
ROLLBACK;
