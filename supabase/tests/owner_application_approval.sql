-- Synthetic disposable actors only. Never run against hosted staging/Production.
BEGIN;
SET LOCAL plpgsql.check_asserts = on;
INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES
 ('c1000000-0000-4000-8000-000000000001','applicant@example.test',now(),'{"registration_role":"owner","account_name":"Synthetic business","display_name":"Synthetic Applicant"}'),
 ('c1000000-0000-4000-8000-000000000002','unverified@example.test',NULL,'{"registration_role":"owner","account_name":"Unverified synthetic business","display_name":"Unverified Applicant"}'),
 ('c1000000-0000-4000-8000-000000000003','player@example.test',now(),'{"registration_role":"player","account_name":"synthetic_player","display_name":"Synthetic Player"}'),
 ('c1000000-0000-4000-8000-000000000004','admin@example.test',now(),'{}');
INSERT INTO public.profiles(id,username,display_name,role_key) VALUES
 ('c1000000-0000-4000-8000-000000000004','synthetic_admin','Synthetic admin','super_admin');
DO $$ BEGIN
  ASSERT (SELECT role_key = 'player' FROM public.profiles WHERE id = 'c1000000-0000-4000-8000-000000000001');
  ASSERT NOT EXISTS(SELECT 1 FROM public.owners WHERE user_id = 'c1000000-0000-4000-8000-000000000001');
  ASSERT (SELECT business_name = 'Synthetic business' AND business_email = 'applicant@example.test' AND status = 'pending' FROM public.owner_applications WHERE user_id = 'c1000000-0000-4000-8000-000000000001');
  BEGIN
    INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES ('c1000000-0000-4000-8000-000000000005','bad@example.test','{"registration_role":"super_admin","account_name":"bad","display_name":"bad"}');
    RAISE EXCEPTION 'Public staff registration accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
SET LOCAL ROLE anon;
DO $$ BEGIN
  ASSERT public.owner_registration_policy() = 'approval_required_v1';
  BEGIN PERFORM public.get_my_owner_application(); RAISE EXCEPTION 'Guest status read accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.list_owner_applications(); RAISE EXCEPTION 'Guest admin read accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','c1000000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
  ASSERT public.get_my_owner_application()->>'status' = 'pending';
  BEGIN PERFORM public.list_owned_facilities(); RAISE EXCEPTION 'Applicant owner read accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.save_owned_facility(NULL,'{}'); RAISE EXCEPTION 'Applicant facility write accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.list_owner_applications(); RAISE EXCEPTION 'Applicant admin queue accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.review_owner_application('c1000000-0000-4000-8000-000000000001','approved','self'); RAISE EXCEPTION 'Self approval accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN UPDATE public.profiles SET role_key = 'owner' WHERE id = auth.uid(); RAISE EXCEPTION 'Self role write accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN UPDATE public.owner_applications SET status = 'approved' WHERE user_id = auth.uid(); RAISE EXCEPTION 'Raw application write accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','c1000000-0000-4000-8000-000000000003',true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN ASSERT public.get_my_owner_application() IS NULL; END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','c1000000-0000-4000-8000-000000000004',true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
  ASSERT jsonb_array_length(public.list_owner_applications()) = 2;
  BEGIN PERFORM public.review_owner_application('c1000000-0000-4000-8000-000000000002','approved','Synthetic decision'); RAISE EXCEPTION 'Unverified approval accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  PERFORM public.review_owner_application('c1000000-0000-4000-8000-000000000001','approved','Verified synthetic applicant');
  BEGIN PERFORM public.review_owner_application('c1000000-0000-4000-8000-000000000001','approved','Duplicate'); RAISE EXCEPTION 'Duplicate approval accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  PERFORM public.review_owner_application('c1000000-0000-4000-8000-000000000002','rejected','Synthetic rejection');
END $$;
RESET ROLE;
DO $$ BEGIN
  ASSERT (SELECT role_key = 'owner' FROM public.profiles WHERE id = 'c1000000-0000-4000-8000-000000000001');
  ASSERT (SELECT business_name = 'Synthetic business' AND business_email = 'applicant@example.test' FROM public.owners WHERE user_id = 'c1000000-0000-4000-8000-000000000001');
  ASSERT (SELECT role_key = 'player' FROM public.profiles WHERE id = 'c1000000-0000-4000-8000-000000000002');
  ASSERT (SELECT count(*) = 2 FROM public.audit_logs WHERE action = 'owner_application_review');
END $$;
SELECT set_config('request.jwt.claim.sub','c1000000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
  ASSERT public.get_my_owner_application()->>'status' = 'approved';
  ASSERT public.list_owned_facilities() = '[]'::jsonb;
  PERFORM public.save_owned_facility(NULL,'{"name":"Synthetic test turf","facility_type":"commercial_turf","ground_type":"outdoor_turf","booking_mode":"request","division":"Dhaka","district":"Dhaka","area":"Synthetic area","display_address":"Synthetic test address","sports":["football"],"amenities":[]}');
  ASSERT jsonb_array_length(public.list_owned_facilities()) = 1;
END $$;
ROLLBACK;
