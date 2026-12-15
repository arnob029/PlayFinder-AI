-- Explicitly synthetic identities, businesses, notifications and Storage metadata.
-- Disposable native Supabase only. Every test mutation rolls back.
BEGIN;
SET LOCAL plpgsql.check_asserts=on;
-- Match the vendor Storage API's transaction-local deletion context; RLS remains enabled.
SELECT set_config('storage.allow_delete_query','true',true);
INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES
 ('f1000000-0000-4000-8000-000000000001','owner-a@example.test',now(),'{"registration_role":"owner","account_name":"Synthetic business A","display_name":"Synthetic Owner A"}'),
 ('f1000000-0000-4000-8000-000000000002','owner-b@example.test',now(),'{"registration_role":"owner","account_name":"Synthetic business B","display_name":"Synthetic Owner B"}'),
 ('f1000000-0000-4000-8000-000000000003','unverified-owner@example.test',NULL,'{"registration_role":"owner","account_name":"Synthetic unverified business","display_name":"Synthetic unverified Owner"}'),
 ('f1000000-0000-4000-8000-000000000004','player-a@example.test',now(),'{"registration_role":"player","account_name":"synthetic_a","display_name":"Synthetic Player A"}'),
 ('f1000000-0000-4000-8000-000000000005','player-b@example.test',now(),'{"registration_role":"player","account_name":"synthetic_b","display_name":"Synthetic Player B"}'),
 ('f1000000-0000-4000-8000-000000000006','admin@example.test',now(),'{}');
INSERT INTO public.profiles(id,username,display_name,role_key) VALUES
 ('f1000000-0000-4000-8000-000000000006','synthetic_admin','Synthetic Admin','super_admin');
DO $$ BEGIN
 ASSERT public.owner_registration_policy()='self_service_owner_v1';
 ASSERT (SELECT count(*)=3 FROM public.owners WHERE user_id::text LIKE 'f1000000-%');
 ASSERT (SELECT count(*)=3 FROM public.owner_applications WHERE status='self_registered' AND reviewed_by IS NULL AND user_id::text LIKE 'f1000000-%');
 BEGIN
 INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('f1000000-0000-4000-8000-000000000007','bad@example.test','{"registration_role":"super_admin","account_name":"bad","display_name":"Synthetic invalid role"}');
 RAISE EXCEPTION 'Public Super Admin accepted'; EXCEPTION WHEN check_violation THEN NULL; END;
END; $$;
SELECT set_config('request.jwt.claim.sub','f1000000-0000-4000-8000-000000000003',true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 BEGIN PERFORM public.list_owned_facilities();RAISE EXCEPTION 'Unverified Owner accepted';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END; $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','f1000000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 ASSERT public.get_my_owner_application()->>'status'='self_registered';
 PERFORM public.save_owned_facility(NULL,'{"name":"Synthetic owned facility","facility_type":"commercial_turf","ground_type":"outdoor_turf","booking_mode":"request","division":"Dhaka","district":"Dhaka","area":"Synthetic area","display_address":"Synthetic address","sports":["football"],"amenities":[]}');
 ASSERT jsonb_array_length(public.list_owned_facilities())=1;
 PERFORM public.save_my_owner_profile('Synthetic updated business',NULL,'business@example.test');
 ASSERT (SELECT business_name='Synthetic updated business' FROM public.get_my_owner_profile());
END; $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','f1000000-0000-4000-8000-000000000002',true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN ASSERT jsonb_array_length(public.list_owned_facilities())=0;END; $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','f1000000-0000-4000-8000-000000000004',true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 ASSERT (SELECT count(*)=20 FROM public.list_player_facility_details());
 ASSERT (SELECT display_address IS NOT NULL FROM public.list_player_facility_details(NULL,1,'turf-nation-tejgaon'));
 ASSERT (SELECT count(*)=0 FROM public.list_player_facility_details() WHERE latitude IS NOT NULL OR longitude IS NOT NULL);
 BEGIN PERFORM public.list_admin_accounts();RAISE EXCEPTION 'Player admin accepted';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.list_admin_facilities();RAISE EXCEPTION 'Player admin facility accepted';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN UPDATE public.profiles SET role_key='owner' WHERE id=auth.uid();RAISE EXCEPTION 'Self promotion accepted';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 INSERT INTO storage.objects(bucket_id,name) VALUES('profile-avatars','f1000000-0000-4000-8000-000000000004/f2000000-0000-4000-8000-000000000001.png');
 ASSERT public.set_my_avatar('f1000000-0000-4000-8000-000000000004/f2000000-0000-4000-8000-000000000001.png',NULL);
 ASSERT NOT public.set_my_avatar(NULL,NULL);
 BEGIN PERFORM public.set_my_avatar('f1000000-0000-4000-8000-000000000005/f2000000-0000-4000-8000-000000000002.png',public.get_my_avatar());RAISE EXCEPTION 'Cross-account avatar accepted';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 BEGIN INSERT INTO storage.objects(bucket_id,name) VALUES('profile-avatars','f1000000-0000-4000-8000-000000000005/f2000000-0000-4000-8000-000000000002.png');RAISE EXCEPTION 'Cross-account upload accepted';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 ASSERT (SELECT count(*)=1 FROM public.get_profile_avatar_paths(ARRAY['synthetic_a']));
 DELETE FROM storage.objects WHERE bucket_id='profile-avatars' AND name=public.get_my_avatar();
 ASSERT (SELECT count(*)=1 FROM storage.objects WHERE bucket_id='profile-avatars' AND name=public.get_my_avatar());
 ASSERT public.set_my_avatar(NULL,public.get_my_avatar());
 DELETE FROM storage.objects WHERE bucket_id='profile-avatars' AND name='f1000000-0000-4000-8000-000000000004/f2000000-0000-4000-8000-000000000001.png';
 ASSERT NOT EXISTS(SELECT FROM storage.objects WHERE bucket_id='profile-avatars' AND name='f1000000-0000-4000-8000-000000000004/f2000000-0000-4000-8000-000000000001.png');
END; $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','',true);
SET LOCAL ROLE anon;
DO $$ BEGIN
 PERFORM public.submit_contact_request_v2('Synthetic contact','contact@example.test','guest','Synthetic acceptance message','Synthetic subject',NULL);
 PERFORM public.submit_contact_request('Synthetic contact','contact@example.test','guest','Synthetic legacy message');
 PERFORM public.submit_contact_request_v2('Synthetic contact','contact@example.test','guest','Synthetic third message','Synthetic subject',NULL);
 BEGIN PERFORM public.submit_contact_request_v2('Synthetic contact','contact@example.test','guest','Synthetic fourth message','Synthetic subject',NULL);RAISE EXCEPTION 'Rate limit bypassed';EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Contact submission rate limit' THEN RAISE;END IF;END;
 BEGIN PERFORM public.list_player_facility_details();RAISE EXCEPTION 'Guest pending data accepted';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.list_public_players();RAISE EXCEPTION 'Guest Player data accepted';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.list_community_events();RAISE EXCEPTION 'Guest event data accepted';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM id FROM public.matches;RAISE EXCEPTION 'Guest Match data accepted';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM sender_email FROM public.contact_requests;RAISE EXCEPTION 'Guest contact read accepted';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END; $$;
RESET ROLE;
INSERT INTO public.notifications(id,recipient_id,type,title,message,related_entity_type) VALUES
 ('f3000000-0000-4000-8000-000000000001','f1000000-0000-4000-8000-000000000001','test','Synthetic title','Synthetic body','account'),
 ('f3000000-0000-4000-8000-000000000002','f1000000-0000-4000-8000-000000000002','test','Synthetic private title','Synthetic private body','account');
SELECT set_config('request.jwt.claim.sub','f1000000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 ASSERT (SELECT count(*)=1 FROM public.list_my_account_notifications());
 ASSERT public.mark_my_account_notification('f3000000-0000-4000-8000-000000000001');
 ASSERT NOT public.mark_my_account_notification('f3000000-0000-4000-8000-000000000002');
 BEGIN PERFORM public.list_admin_reports();RAISE EXCEPTION 'Owner admin report accepted';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END; $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','f1000000-0000-4000-8000-000000000006',true);
SET LOCAL ROLE authenticated;
DO $$ DECLARE contact uuid; BEGIN
 ASSERT (SELECT count(*)>=6 FROM public.list_admin_accounts());
 ASSERT (SELECT count(*) FROM public.list_admin_facilities(NULL,100))=(SELECT count(*) FROM public.facilities);
 ASSERT EXISTS(SELECT FROM public.list_admin_facilities(NULL,100) WHERE name='Synthetic owned facility');
 ASSERT (SELECT count(*)=3 FROM public.contact_requests WHERE sender_email='contact@example.test');
 SELECT id INTO contact FROM public.contact_requests WHERE sender_email='contact@example.test' ORDER BY created_at LIMIT 1;
 ASSERT public.set_contact_request_status(contact,'Read');
 ASSERT (SELECT status='Read' FROM public.contact_requests WHERE id=contact);
END; $$;
RESET ROLE;
ROLLBACK;
