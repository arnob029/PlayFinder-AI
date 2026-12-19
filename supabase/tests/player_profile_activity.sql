-- Disposable native database fixtures for migration 026. Never run on hosted staging.
BEGIN;
SET LOCAL plpgsql.check_asserts=on;
INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES
 ('f9000000-0000-4000-8000-000000000001','activity-a@example.test',now(),'{"registration_role":"player","account_name":"activity_a","display_name":"Activity A"}'),
 ('f9000000-0000-4000-8000-000000000002','activity-b@example.test',now(),'{"registration_role":"player","account_name":"activity_b","display_name":"Activity B"}'),
 ('f9000000-0000-4000-8000-000000000003','activity-c@example.test',now(),'{"registration_role":"player","account_name":"activity_c","display_name":"Activity C"}'),
 ('f9000000-0000-4000-8000-000000000004','activity-hidden@example.test',NULL,'{"registration_role":"player","account_name":"activity_hidden","display_name":"Hidden"}');
UPDATE public.player_profiles SET xp_points=1130,preferred_district='Dhaka' WHERE user_id='f9000000-0000-4000-8000-000000000001';
INSERT INTO public.matches(id,organizer_id,sport_id,title,division,district,area,starts_at,ends_at,required_players,status,exact_venue_details)
 SELECT 'f9100000-0000-4000-8000-000000000001','f9000000-0000-4000-8000-000000000002',s.id,'Evening game','Dhaka','Dhaka','Dhaka',now()-interval '10 days',now()-interval '10 days'+interval '2 hours',2,'Completed','PRIVATE VENUE' FROM public.sports s WHERE s.slug='football';
INSERT INTO public.matches(id,organizer_id,sport_id,title,division,district,area,starts_at,ends_at,required_players,status)
 SELECT 'f9100000-0000-4000-8000-000000000002','f9000000-0000-4000-8000-000000000002',s.id,'Cancelled game','Dhaka','Dhaka','Dhaka',now()-interval '5 days',now()-interval '5 days'+interval '2 hours',2,'Cancelled' FROM public.sports s WHERE s.slug='football';
INSERT INTO public.match_members(match_id,player_id,status) VALUES
 ('f9100000-0000-4000-8000-000000000001','f9000000-0000-4000-8000-000000000001','Confirmed'),
 ('f9100000-0000-4000-8000-000000000001','f9000000-0000-4000-8000-000000000002','Confirmed'),
 ('f9100000-0000-4000-8000-000000000002','f9000000-0000-4000-8000-000000000001','Confirmed');
INSERT INTO public.reviews(match_id,reviewer_id,reviewed_player_id,teamwork,punctuality,sportsmanship,communication,reliability,comment,status) VALUES
 ('f9100000-0000-4000-8000-000000000001','f9000000-0000-4000-8000-000000000002','f9000000-0000-4000-8000-000000000001',5,4,5,4,4,'Great teammate','Published');
INSERT INTO public.reviews(match_id,reviewer_id,reviewed_player_id,teamwork,punctuality,sportsmanship,communication,reliability,comment,status) VALUES
 ('f9100000-0000-4000-8000-000000000001','f9000000-0000-4000-8000-000000000001','f9000000-0000-4000-8000-000000000002',1,1,1,1,1,'Removed comment','Removed');
CREATE TEMP TABLE activity_before AS SELECT md5(string_agg(to_jsonb(r)::text,'|' ORDER BY id)) AS digest FROM public.reviews r;

DO $$ BEGIN
 ASSERT NOT has_function_privilege('anon','public.get_community_player_activity(text)','EXECUTE');
 ASSERT has_function_privilege('authenticated','public.get_community_player_activity(text)','EXECUTE');
 ASSERT (SELECT prosecdef AND provolatile='s' AND proconfig=ARRAY['search_path=pg_catalog, pg_temp'] FROM pg_proc WHERE oid='public.get_community_player_activity(text)'::regprocedure);
END; $$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','f9000000-0000-4000-8000-000000000003',true);
DO $$ DECLARE a jsonb; b jsonb; BEGIN
 a := public.get_community_player_activity('Activity_A');
 ASSERT (a->>'xp_points')::int=1130 AND (a->>'level')::int=3 AND (a->>'xp_into_level')::int=130, a::text;
 ASSERT (a->>'matches_completed')::int=1, 'cancelled matches are not counted';
 ASSERT (a->>'rating_count')::int=1 AND (a->>'rating_average')::numeric=4.4, a::text;
 ASSERT jsonb_array_length(a->'recent_matches')=1 AND jsonb_array_length(a->'recent_reviews')=1;
 ASSERT a->'recent_reviews'->0->>'comment'='Great teammate' AND a->'recent_reviews'->0->>'reviewer_username'='activity_b';
 ASSERT a::text NOT LIKE '%PRIVATE VENUE%' AND a::text NOT LIKE '%@example.test%' AND a::text NOT LIKE '%f9000000%', 'no private data';
 -- Removed reviews are ignored, and a Player with no activity returns honest zeros and empty lists.
 b := public.get_community_player_activity('activity_b');
 ASSERT (b->>'rating_count')::int=0 AND b->'rating_average'='null'::jsonb AND (b->>'xp_points')::int=0;
 b := public.get_community_player_activity('activity_c');
 ASSERT (b->>'matches_completed')::int=0 AND b->'recent_matches'='[]'::jsonb AND b->'recent_reviews'='[]'::jsonb;
 -- Unknown and not-yet-visible Players return nothing.
 ASSERT public.get_community_player_activity('nobody_here') IS NULL;
 ASSERT public.get_community_player_activity('activity_hidden') IS NULL;
END; $$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$ BEGIN
 BEGIN PERFORM public.get_community_player_activity('activity_a'); ASSERT false,'anonymous call must fail'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END; $$;
RESET ROLE;
DO $$ BEGIN
 ASSERT (SELECT md5(string_agg(to_jsonb(r)::text,'|' ORDER BY id)) FROM public.reviews r)=(SELECT digest FROM activity_before), 'read-only';
END; $$;
ROLLBACK;
