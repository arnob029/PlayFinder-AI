-- Twenty explicitly synthetic facilities in a disposable transaction only.
BEGIN;
SET LOCAL plpgsql.check_asserts = on;
INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES
 ('d0000000-0000-4000-8000-000000000001','preview-player@example.test',now(),'{"registration_role":"player","account_name":"preview_player","display_name":"Synthetic Preview Player"}'),
 ('d0000000-0000-4000-8000-000000000002','unverified-player@example.test',NULL,'{"registration_role":"player","account_name":"unverified_player","display_name":"Synthetic unverified Player"}'),
 ('d0000000-0000-4000-8000-000000000003','preview-admin@example.test',now(),'{}'),
 ('d0000000-0000-4000-8000-000000000004','orphan@example.test',now(),'{}');
INSERT INTO public.profiles(id,username,display_name,role_key) VALUES
 ('d0000000-0000-4000-8000-000000000003','preview_admin','Synthetic Preview Admin','super_admin');
INSERT INTO public.facilities(id,slug,name,facility_type,division,district,area,description,display_address,verification_status)
SELECT ('d1000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'synthetic-preview-'||n,'Synthetic preview '||n,
 'commercial_turf','Dhaka',CASE WHEN n%2=1 THEN 'Dhaka' ELSE 'Gazipur' END,'Synthetic area',
 'Private moderation test note','Synthetic source address','pending_verification'
FROM generate_series(1,20) n;
INSERT INTO public.facility_sports(facility_id,sport_id)
SELECT f.id,s.id FROM public.facilities f JOIN public.sports s ON s.slug = CASE WHEN f.district='Dhaka' THEN 'football' ELSE 'cricket' END
WHERE f.slug LIKE 'synthetic-preview-%';
SET LOCAL ROLE anon;
DO $$ BEGIN
  ASSERT (SELECT count(*) = 0 FROM public.facility_catalog WHERE slug LIKE 'synthetic-preview-%');
  BEGIN PERFORM public.list_pending_facility_previews(); RAISE EXCEPTION 'Guest preview accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','d0000000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
DO $$ DECLARE cursor_id uuid; count_first integer; BEGIN
  ASSERT (SELECT count(*)=20 FROM public.list_pending_facility_previews() WHERE slug LIKE 'synthetic-preview-%');
  ASSERT (SELECT count(*)=10 FROM public.list_pending_facility_previews() WHERE 'football'=ANY(sports) AND slug LIKE 'synthetic-preview-%');
  ASSERT (SELECT count(*)=1 FROM public.list_pending_facility_previews(NULL,100,'synthetic-preview-1'));
  ASSERT (SELECT count(*)=0 FROM public.facilities WHERE slug LIKE 'synthetic-preview-%');
  ASSERT NOT (SELECT to_jsonb(p) ? 'description' OR to_jsonb(p) ? 'business_phone' OR to_jsonb(p) ? 'owner_id' OR to_jsonb(p) ? 'location' FROM public.list_pending_facility_previews(NULL,1) p);
  SELECT count(*),max(id::text)::uuid INTO count_first,cursor_id FROM public.list_pending_facility_previews(NULL,7);
  ASSERT count_first=7;
  ASSERT (SELECT count(*) FROM public.list_pending_facility_previews(cursor_id,100)) =
    (SELECT count(*) FROM public.list_pending_facility_previews()) - count_first;
  BEGIN PERFORM public.list_owner_applications(); RAISE EXCEPTION 'Player admin queue accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','d0000000-0000-4000-8000-000000000002',true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
  BEGIN PERFORM public.list_pending_facility_previews(); RAISE EXCEPTION 'Unverified preview accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','d0000000-0000-4000-8000-000000000004',true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
  BEGIN PERFORM public.list_pending_facility_previews(); RAISE EXCEPTION 'Unprovisioned account preview accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','c2000000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
  BEGIN PERFORM public.list_pending_facility_previews(); RAISE EXCEPTION 'Owner preview accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','d0000000-0000-4000-8000-000000000003',true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN ASSERT (SELECT count(*)=20 FROM public.list_pending_facility_previews() WHERE slug LIKE 'synthetic-preview-%'); END $$;
RESET ROLE;
DO $$ BEGIN
  ASSERT (SELECT count(*)=20 FROM public.facilities WHERE slug LIKE 'synthetic-preview-%' AND owner_id IS NULL AND location IS NULL AND verification_status='pending_verification');
  ASSERT (SELECT count(*)=0 FROM public.facility_booking_slots);
END $$;
ROLLBACK;
