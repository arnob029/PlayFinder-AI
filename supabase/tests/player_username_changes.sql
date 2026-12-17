-- Explicitly synthetic, disposable native database fixtures for migration 024. Never run on hosted staging.
BEGIN;
SET LOCAL plpgsql.check_asserts=on;
INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data)
SELECT ('f6000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'synthetic-username-'||i||'@example.test',now(),
 jsonb_build_object('registration_role','player','account_name','synthetic_rename_'||i,'display_name','Synthetic rename test '||i)
FROM generate_series(1,3) i;
INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES
 ('f6000000-0000-4000-8000-000000000010','synthetic-username-owner@example.test',now(),'{"registration_role":"owner","account_name":"Synthetic rename business","display_name":"Synthetic rename Owner"}');
UPDATE public.profiles SET private_phone='+880 1700 000000', bio='Synthetic bio' WHERE id='f6000000-0000-4000-8000-000000000001';
CREATE TEMP TABLE username_test_before AS
 SELECT id, to_jsonb(p)-'updated_at' AS full_row, to_jsonb(p)-'updated_at'-'username' AS other_columns FROM public.profiles p;

-- Privileges: callable by signed-in users only, and no direct write path to the column.
DO $$ DECLARE fn text; BEGIN
 FOREACH fn IN ARRAY ARRAY['public.check_my_username_availability(text)','public.change_my_username(text)'] LOOP
  ASSERT has_function_privilege('authenticated',fn,'EXECUTE'), fn;
  ASSERT NOT has_function_privilege('anon',fn,'EXECUTE'), fn;
  ASSERT (SELECT prosecdef AND proconfig=ARRAY['search_path=pg_catalog, pg_temp'] FROM pg_proc WHERE oid=fn::regprocedure), fn;
 END LOOP;
 ASSERT NOT has_column_privilege('authenticated','public.profiles','username','UPDATE');
 ASSERT NOT has_column_privilege('anon','public.profiles','username','UPDATE');
 ASSERT EXISTS (SELECT FROM pg_constraint WHERE conrelid='public.profiles'::regclass AND conname='profiles_username_key' AND contype='u');
END; $$;

SELECT set_config('request.jwt.claim.sub','f6000000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
DO $$ DECLARE bad text; BEGIN
 -- Unchanged, including a different spelling of the same name.
 ASSERT public.check_my_username_availability('synthetic_rename_1')='unchanged';
 ASSERT public.change_my_username('synthetic_rename_1')='unchanged';
 ASSERT public.change_my_username('  SYNTHETIC_Rename_1 ')='unchanged';
 -- Unavailable, in any case.
 ASSERT public.check_my_username_availability('synthetic_rename_2')='taken';
 ASSERT public.check_my_username_availability('Synthetic_RENAME_2')='taken';
 ASSERT public.change_my_username('synthetic_rename_2')='taken';
 ASSERT public.change_my_username('SYNTHETIC_RENAME_2')='taken';
 -- Invalid.
 FOREACH bad IN ARRAY ARRAY['','   ','ab',repeat('a',33),'has space','has-hyphen','has.dot','@handle','বাংলা_নাম',E'Kelvin',E'two\nlines','x'';--'] LOOP
  ASSERT public.check_my_username_availability(bad)='invalid', bad;
  ASSERT public.change_my_username(bad)='invalid', bad;
 END LOOP;
 ASSERT public.check_my_username_availability(NULL)='invalid';
 ASSERT public.change_my_username(NULL)='invalid';
 -- Another user's row cannot be renamed, and even the caller's own row has no direct write path.
 BEGIN UPDATE public.profiles SET username='hijacked_name' WHERE id='f6000000-0000-4000-8000-000000000002';
  RAISE EXCEPTION 'Direct rename of another user accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN UPDATE public.profiles SET username='direct_name' WHERE id='f6000000-0000-4000-8000-000000000001';
  RAISE EXCEPTION 'Direct rename of own row accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END; $$;
RESET ROLE;
-- None of the above changed any row, this user's or anybody else's.
DO $$ BEGIN
 ASSERT NOT EXISTS (SELECT FROM username_test_before b JOIN public.profiles p USING(id) WHERE b.full_row <> to_jsonb(p)-'updated_at');
END; $$;

-- Successful update, normalized to lowercase.
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 ASSERT public.check_my_username_availability('  Synthetic_Renamed ')='available';
 ASSERT public.change_my_username('  Synthetic_Renamed ')='saved';
 ASSERT public.change_my_username('synthetic_renamed')='unchanged';
END; $$;
RESET ROLE;
DO $$ BEGIN
 ASSERT (SELECT username FROM public.profiles WHERE id='f6000000-0000-4000-8000-000000000001')='synthetic_renamed';
 -- Every other column of the renamed row, and every other row, is identical.
 ASSERT (SELECT b.other_columns = to_jsonb(p)-'updated_at'-'username' FROM username_test_before b JOIN public.profiles p USING(id)
   WHERE b.id='f6000000-0000-4000-8000-000000000001');
 ASSERT NOT EXISTS (SELECT FROM username_test_before b JOIN public.profiles p USING(id)
   WHERE b.id<>'f6000000-0000-4000-8000-000000000001' AND b.full_row <> to_jsonb(p)-'updated_at');
 -- Public Player projections follow the new name; the old one resolves to nobody.
 ASSERT EXISTS (SELECT FROM public.list_public_players(100) WHERE username='synthetic_renamed');
 ASSERT NOT EXISTS (SELECT FROM public.list_public_players(100) WHERE username='synthetic_rename_1');
 ASSERT EXISTS (SELECT FROM app_private.community_public_players WHERE username='synthetic_renamed');
 ASSERT NOT EXISTS (SELECT FROM app_private.community_public_players WHERE username='synthetic_rename_1');
END; $$;

-- The new name is now unavailable to another Player, and the released name is available.
SELECT set_config('request.jwt.claim.sub','f6000000-0000-4000-8000-000000000002',true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 ASSERT public.check_my_username_availability('synthetic_renamed')='taken';
 ASSERT public.change_my_username('Synthetic_Renamed')='taken';
 ASSERT public.check_my_username_availability('synthetic_rename_1')='available';
END; $$;
RESET ROLE;

-- Owners are not Players and cannot use either function.
SELECT set_config('request.jwt.claim.sub','f6000000-0000-4000-8000-000000000010',true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 BEGIN PERFORM public.check_my_username_availability('owner_probe'); RAISE EXCEPTION 'Owner check accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.change_my_username('owner_probe'); RAISE EXCEPTION 'Owner rename accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END; $$;
RESET ROLE;

-- A suspended Player cannot rename.
SELECT set_config('request.jwt.claim.sub','',true);
UPDATE public.profiles SET account_status='suspended' WHERE id='f6000000-0000-4000-8000-000000000003';
SELECT set_config('request.jwt.claim.sub','f6000000-0000-4000-8000-000000000003',true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 BEGIN PERFORM public.change_my_username('suspended_probe'); RAISE EXCEPTION 'Suspended rename accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END; $$;
RESET ROLE;

-- Anonymous callers cannot execute either function.
SELECT set_config('request.jwt.claim.sub','',true);
SET LOCAL ROLE anon;
DO $$ BEGIN
 BEGIN PERFORM public.check_my_username_availability('anon_probe'); RAISE EXCEPTION 'Anonymous check accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.change_my_username('anon_probe'); RAISE EXCEPTION 'Anonymous rename accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END; $$;
RESET ROLE;
ROLLBACK;
