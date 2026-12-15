INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES
 ('e0000000-0000-4000-8000-000000000001','catalog-player@example.test',now(),'{"registration_role":"player","account_name":"catalog_player","display_name":"Synthetic catalog Player"}'),
 ('e0000000-0000-4000-8000-000000000002','catalog-admin@example.test',now(),'{}');
INSERT INTO public.profiles(id,username,display_name,role_key) VALUES
 ('e0000000-0000-4000-8000-000000000002','catalog_admin','Synthetic catalog Admin','super_admin');
DO $$ BEGIN
  ASSERT (SELECT count(*)=20 FROM public.player_facility_publications);
  ASSERT (SELECT count(*)=0 FROM public.facility_catalog);
  ASSERT (SELECT count(*)=20 FROM public.facilities f JOIN public.player_facility_publications c ON c.facility_id=f.id
    WHERE f.verification_status='pending_verification' AND f.owner_id IS NULL AND f.location IS NULL);
  ASSERT (SELECT count(*)=0 FROM public.facility_booking_slots);
END $$;
SET LOCAL ROLE anon;
DO $$ BEGIN
  BEGIN PERFORM public.list_player_facility_catalog(); RAISE EXCEPTION 'Guest catalog accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','e0000000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
DO $$ DECLARE cursor_id uuid; BEGIN
  ASSERT (SELECT count(*)=20 FROM public.list_player_facility_catalog());
  ASSERT (SELECT count(*)=1 FROM public.list_player_facility_catalog(NULL,100,'turf-nation-tejgaon'));
  ASSERT (SELECT count(*)=3 FROM public.list_player_facility_catalog() WHERE 'cricket'=ANY(sports));
  ASSERT (SELECT count(*)=5 FROM public.list_player_facility_catalog() WHERE district='Cumilla');
  ASSERT NOT (SELECT to_jsonb(p) ? 'description' OR to_jsonb(p) ? 'business_phone' OR to_jsonb(p) ? 'owner_id' OR to_jsonb(p) ? 'location' FROM public.list_player_facility_catalog(NULL,1) p);
  SELECT max(id::text)::uuid INTO cursor_id FROM public.list_player_facility_catalog(NULL,7);
  ASSERT (SELECT count(*)=13 FROM public.list_player_facility_catalog(cursor_id,100));
  BEGIN PERFORM public.list_owner_applications(); RAISE EXCEPTION 'Player admin accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN INSERT INTO public.player_facility_publications(facility_id,publication_scope)
    VALUES(gen_random_uuid(),'initial_owner_supplied_20'); RAISE EXCEPTION 'Player publication write accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','e0000000-0000-4000-8000-000000000002',true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN ASSERT (SELECT count(*)=20 FROM public.list_player_facility_catalog()); END $$;
RESET ROLE;
