-- Disposable native database fixtures for migration 027. Never run on hosted staging.
BEGIN;
SET LOCAL plpgsql.check_asserts=on;
INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES
 ('fa000000-0000-4000-8000-000000000001','pi-a@example.test',now(),'{"registration_role":"player","account_name":"pi_a","display_name":"Player A"}'),
 ('fa000000-0000-4000-8000-000000000002','pi-b@example.test',now(),'{"registration_role":"player","account_name":"pi_b","display_name":"Player B"}'),
 ('fa000000-0000-4000-8000-000000000003','pi-c@example.test',now(),'{"registration_role":"player","account_name":"pi_c","display_name":"Player C"}'),
 ('fa000000-0000-4000-8000-000000000004','pi-hidden@example.test',NULL,'{"registration_role":"player","account_name":"pi_hidden","display_name":"Hidden"}'),
 ('fa000000-0000-4000-8000-000000000005','pi-susp@example.test',now(),'{"registration_role":"player","account_name":"pi_susp","display_name":"Suspended Commenter"}');
INSERT INTO public.facilities(id,slug,name,facility_type,verification_status,division,district,area,display_address,booking_mode) VALUES
 ('fb000000-0000-4000-8000-000000000001','pi-turf','PI Turf','commercial_turf','active','Dhaka','Dhaka','Dhanmondi','Road 1, Dhanmondi','instant'),
 ('fb000000-0000-4000-8000-000000000002','pi-hidden-turf','PI Hidden Turf','commercial_turf','pending_verification','Dhaka','Dhaka','Dhanmondi','Road 2','instant');
INSERT INTO public.bookings(id,facility_id,player_id,starts_at,ends_at,duration_min,booking_mode,status,booked_price_paisa) VALUES
 ('fc000000-0000-4000-8000-000000000001','fb000000-0000-4000-8000-000000000001','fa000000-0000-4000-8000-000000000001',
   (date_trunc('day', now() AT TIME ZONE 'Asia/Dhaka') + interval '3 days 18 hours') AT TIME ZONE 'Asia/Dhaka',
   (date_trunc('day', now() AT TIME ZONE 'Asia/Dhaka') + interval '3 days 19 hours') AT TIME ZONE 'Asia/Dhaka',60,'instant','Confirmed',100000),
 ('fc000000-0000-4000-8000-000000000002','fb000000-0000-4000-8000-000000000001','fa000000-0000-4000-8000-000000000003',
   (date_trunc('day', now() AT TIME ZONE 'Asia/Dhaka') + interval '4 days 18 hours') AT TIME ZONE 'Asia/Dhaka',
   (date_trunc('day', now() AT TIME ZONE 'Asia/Dhaka') + interval '4 days 19 hours') AT TIME ZONE 'Asia/Dhaka',60,'instant','Confirmed',100000);
UPDATE public.profiles SET account_status='suspended' WHERE id='fa000000-0000-4000-8000-000000000005';
-- A comment written by a Player who later became non-visible.
INSERT INTO public.player_profile_comments(target_player_id,author_id,body,created_at) VALUES
 ('fa000000-0000-4000-8000-000000000002','fa000000-0000-4000-8000-000000000005','Hidden author comment',now()-interval '1 day');
CREATE TEMP TABLE pi_before AS SELECT md5(string_agg(to_jsonb(p)::text,'|' ORDER BY id)) AS digest FROM public.profiles p;

DO $$ DECLARE f text; BEGIN
 FOREACH f IN ARRAY ARRAY['public.list_player_profile_comments(text)','public.add_player_profile_comment(text,text)',
  'public.get_my_booking_invitation_context(uuid)','public.send_player_invitation(text,text,date,time,text,uuid,text,text,uuid)',
  'public.list_my_player_invitations()','public.respond_player_invitation(uuid,text)'] LOOP
  ASSERT NOT has_function_privilege('anon',f,'EXECUTE'), f||' anon';
  ASSERT NOT has_function_privilege('service_role',f,'EXECUTE'), f||' service_role';
  ASSERT has_function_privilege('authenticated',f,'EXECUTE'), f||' authenticated';
  ASSERT NOT EXISTS (SELECT 1 FROM pg_proc p, aclexplode(p.proacl) a WHERE p.oid=f::regprocedure AND a.grantee=0), f||' PUBLIC';
  ASSERT (SELECT prosecdef AND proconfig=ARRAY['search_path=pg_catalog, pg_temp'] FROM pg_proc WHERE oid=f::regprocedure), f||' definer';
 END LOOP;
 ASSERT NOT has_table_privilege('authenticated','public.player_profile_comments','SELECT,INSERT,UPDATE,DELETE');
 ASSERT NOT has_table_privilege('authenticated','public.player_invitations','SELECT,INSERT,UPDATE,DELETE');
 ASSERT NOT has_table_privilege('anon','public.player_invitations','SELECT');
END; $$;

-- Sender A comments and invites B.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','fa000000-0000-4000-8000-000000000001',true);
DO $$ DECLARE r jsonb; l jsonb; inv uuid; inv2 uuid; ctx jsonb; BEGIN
 -- Comments
 r := public.add_player_profile_comment('PI_B ', '  Great to play with  ');
 ASSERT r->>'body'='Great to play with' AND r->>'author_username'='pi_a' AND r->>'author_name'='Player A', r::text;
 l := public.list_player_profile_comments('pi_b');
 ASSERT jsonb_array_length(l)=2, l::text;
 ASSERT l->0->>'body'='Great to play with', 'newest first';
 ASSERT EXISTS (SELECT 1 FROM jsonb_array_elements(l) x WHERE x->>'author_name'='Player' AND x->'author_username'='null'::jsonb), 'hidden author is neutral';
 ASSERT l::text NOT LIKE '%Suspended Commenter%' AND l::text NOT LIKE '%pi_susp%' AND l::text NOT LIKE '%@example.test%' AND l::text NOT LIKE '%fa000000%author_id%', 'no private data';
 ASSERT (SELECT array_agg(k ORDER BY k) FROM jsonb_object_keys(l->0) k)=ARRAY['author_name','author_username','body','created_at','id'], 'comment keys';
 BEGIN PERFORM public.add_player_profile_comment('pi_a','self'); ASSERT false,'self comment'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.add_player_profile_comment('pi_b','   '); ASSERT false,'empty comment'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.add_player_profile_comment('pi_b',repeat('x',501)); ASSERT false,'long comment'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.add_player_profile_comment('pi_hidden','hi'); ASSERT false,'hidden target'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 ASSERT public.list_player_profile_comments('pi_hidden') IS NULL AND public.list_player_profile_comments('nobody') IS NULL;
 ASSERT NOT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid='public.reviews'::regclass AND attname='body'), 'comments are separate from reviews';

 -- Booking context: own booking only
 ctx := public.get_my_booking_invitation_context('fc000000-0000-4000-8000-000000000001');
 ASSERT ctx->>'facility_name'='PI Turf' AND ctx->>'play_time'='18:00' AND ctx->>'location'='Road 1, Dhanmondi', ctx::text;
 ASSERT public.get_my_booking_invitation_context('fc000000-0000-4000-8000-000000000002') IS NULL, 'another player booking';

 -- Invitation with booking context
 inv := public.send_player_invitation('pi_b','football',(ctx->>'play_date')::date,'18:30'::time,'Road 1, Dhanmondi',
   'fb000000-0000-4000-8000-000000000001',NULL,NULL,'fc000000-0000-4000-8000-000000000001');
 inv2 := public.send_player_invitation('pi_b','football',(ctx->>'play_date')::date,'18:30'::time,'Road 1, Dhanmondi',
   'fb000000-0000-4000-8000-000000000001',NULL,'  ','fc000000-0000-4000-8000-000000000001');
 ASSERT inv=inv2, 'duplicate pending invitation returns the same row';
 -- Manual venue, no facility id, no message
 PERFORM public.send_player_invitation('pi_b','cricket',(ctx->>'play_date')::date,'09:00'::time,'Open field near the lake',NULL,'Lake field',NULL,NULL);
 -- Self, hidden, past, wrong game, missing fields
 BEGIN PERFORM public.send_player_invitation('pi_a','football',(ctx->>'play_date')::date,'18:00'::time,'x',NULL,NULL,NULL,NULL); ASSERT false,'self'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.send_player_invitation('pi_hidden','football',(ctx->>'play_date')::date,'18:00'::time,'x',NULL,NULL,NULL,NULL); ASSERT false,'hidden'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.send_player_invitation('pi_b','football',current_date-1,'18:00'::time,'x',NULL,NULL,NULL,NULL); ASSERT false,'past'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.send_player_invitation('pi_b','not-a-game',(ctx->>'play_date')::date,'18:00'::time,'x',NULL,NULL,NULL,NULL); ASSERT false,'game'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.send_player_invitation('pi_b','football',(ctx->>'play_date')::date,NULL,'x',NULL,NULL,NULL,NULL); ASSERT false,'time'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.send_player_invitation('pi_b','football',(ctx->>'play_date')::date,'18:00'::time,'  ',NULL,NULL,NULL,NULL); ASSERT false,'location'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.send_player_invitation('pi_b','football',(ctx->>'play_date')::date,'18:00'::time,'x','fb000000-0000-4000-8000-000000000002',NULL,NULL,NULL); ASSERT false,'unlisted facility'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.send_player_invitation('pi_b','football',(ctx->>'play_date')::date,'18:00'::time,'x','fb000000-0000-4000-8000-000000000001','Both',NULL,NULL); ASSERT false,'facility and manual venue'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 -- Someone else's booking cannot supply the context
 BEGIN PERFORM public.send_player_invitation('pi_b','football',(ctx->>'play_date')::date + 1,'18:00'::time,'x','fb000000-0000-4000-8000-000000000001',NULL,NULL,'fc000000-0000-4000-8000-000000000002'); ASSERT false,'foreign booking'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 -- A booking cannot be reused with another facility or date
 BEGIN PERFORM public.send_player_invitation('pi_b','football',(ctx->>'play_date')::date + 1,'18:00'::time,'x','fb000000-0000-4000-8000-000000000001',NULL,NULL,'fc000000-0000-4000-8000-000000000001'); ASSERT false,'date mismatch'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 l := public.list_my_player_invitations();
 ASSERT jsonb_array_length(l)=2 AND l->0->>'direction'='sent', l::text;
 ASSERT EXISTS (SELECT 1 FROM jsonb_array_elements(l) x WHERE x->>'facility_name'='PI Turf' AND x->>'play_time'='18:30' AND x->>'message' IS NULL);
 ASSERT EXISTS (SELECT 1 FROM jsonb_array_elements(l) x WHERE x->>'manual_venue'='Lake field' AND x->'facility_name'='null'::jsonb);
 -- Sender cannot respond to its own invitation
 BEGIN PERFORM public.respond_player_invitation(inv,'Accepted'); ASSERT false,'sender response'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('pi.inv', inv::text, true);
END; $$;
RESET ROLE;

DO $$ BEGIN
 ASSERT (SELECT count(*) FROM public.player_invitations)=2, 'duplicates not stored';
 ASSERT (SELECT facility_id IS NOT NULL AND manual_venue IS NULL AND booking_id IS NOT NULL FROM public.player_invitations WHERE id=current_setting('pi.inv')::uuid);
 ASSERT (SELECT facility_id IS NULL AND manual_venue='Lake field' AND booking_id IS NULL FROM public.player_invitations WHERE manual_venue IS NOT NULL);
 ASSERT (SELECT count(*) FROM public.notifications WHERE recipient_id='fa000000-0000-4000-8000-000000000002' AND type='player_invitation_received' AND related_entity_type='player_invitation')=2, 'receiver notified once per invitation';
END; $$;

-- Receiver B sees the notification, the invitation, and responds.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','fa000000-0000-4000-8000-000000000002',true);
DO $$ DECLARE n record; l jsonb; BEGIN
 SELECT * INTO n FROM public.list_my_community_notifications() WHERE event='player_invitation_received' AND match_id=current_setting('pi.inv') LIMIT 1;
 ASSERT n.id IS NOT NULL AND NOT n.is_read, 'notification opens the invitation';
 ASSERT public.mark_my_community_notification_read(n.id);
 l := public.list_my_player_invitations();
 ASSERT jsonb_array_length(l)=2 AND (SELECT bool_and(x->>'direction'='received' AND x->>'counterpart_username'='pi_a') FROM jsonb_array_elements(l) x), l::text;
 ASSERT l::text NOT LIKE '%@example.test%';
 BEGIN PERFORM public.respond_player_invitation(current_setting('pi.inv')::uuid,'Maybe'); ASSERT false,'bad response'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 ASSERT public.respond_player_invitation(current_setting('pi.inv')::uuid,'Accepted')='Accepted';
 ASSERT public.respond_player_invitation(current_setting('pi.inv')::uuid,'Accepted')='Accepted', 'idempotent';
 BEGIN PERFORM public.respond_player_invitation(current_setting('pi.inv')::uuid,'Declined'); ASSERT false,'status flip'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END; $$;
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','fa000000-0000-4000-8000-000000000003',true);
DO $$ BEGIN
 -- A third Player can neither respond nor see another pair's invitations.
 BEGIN PERFORM public.respond_player_invitation(current_setting('pi.inv')::uuid,'Declined'); ASSERT false,'third party'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 ASSERT public.list_my_player_invitations()='[]'::jsonb;
END; $$;
RESET ROLE;
DO $$ BEGIN
 ASSERT (SELECT status FROM public.player_invitations WHERE id=current_setting('pi.inv')::uuid)='Accepted';
 ASSERT EXISTS (SELECT 1 FROM public.notifications WHERE recipient_id='fa000000-0000-4000-8000-000000000001' AND type='player_invitation_accepted'), 'sender notified';
END; $$;
SET LOCAL ROLE anon;
DO $$ BEGIN
 BEGIN PERFORM public.send_player_invitation('pi_b','football',current_date+5,'18:00'::time,'x',NULL,NULL,NULL,NULL); ASSERT false,'anon'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.list_player_profile_comments('pi_b'); ASSERT false,'anon comments'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END; $$;
RESET ROLE;
DO $$ BEGIN
 ASSERT (SELECT md5(string_agg(to_jsonb(p)::text,'|' ORDER BY id)) FROM public.profiles p)=(SELECT digest FROM pi_before), 'profiles untouched';
END; $$;
ROLLBACK;
