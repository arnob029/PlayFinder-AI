-- Explicitly synthetic, disposable native database fixtures for migration 025. Never run on hosted staging.
BEGIN;
SET LOCAL plpgsql.check_asserts=on;
INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES
 ('f8000000-0000-4000-8000-000000000001','synthetic-signup-check-1@example.test',now(),'{"registration_role":"player","account_name":"Synthetic_Signup_One","display_name":"Synthetic signup one"}'),
 -- Unconfirmed accounts hold their username too.
 ('f8000000-0000-4000-8000-000000000002','synthetic-signup-check-2@example.test',NULL,'{"registration_role":"player","account_name":"synthetic_unconfirmed","display_name":"Synthetic unconfirmed"}'),
 ('f8000000-0000-4000-8000-000000000003','synthetic-signup-check-3@example.test',now(),'{"registration_role":"owner","account_name":"Synthetic signup business","display_name":"Synthetic signup owner"}');
CREATE TEMP TABLE signup_check_before AS SELECT md5(string_agg(to_jsonb(p)::text,'|' ORDER BY id)) AS digest FROM public.profiles p;

DO $$ BEGIN
 ASSERT has_function_privilege('anon','public.check_username_availability(text)','EXECUTE');
 ASSERT has_function_privilege('authenticated','public.check_username_availability(text)','EXECUTE');
 ASSERT (SELECT prosecdef AND provolatile='s' AND proconfig=ARRAY['search_path=pg_catalog, pg_temp'] FROM pg_proc WHERE oid='public.check_username_availability(text)'::regprocedure);
END; $$;

SET LOCAL ROLE anon;
DO $$ DECLARE bad text; BEGIN
 ASSERT public.check_username_availability('free_name_1')='available';
 ASSERT public.check_username_availability('  Free_Name_1 ')='available';
 ASSERT public.check_username_availability('synthetic_signup_one')='taken';
 ASSERT public.check_username_availability('SYNTHETIC_SIGNUP_ONE')='taken';
 ASSERT public.check_username_availability('Synthetic_Unconfirmed')='taken';
 FOREACH bad IN ARRAY ARRAY['','  ','ab',repeat('a',33),'has space','has-hyphen','@handle','বাংলা_নাম',E'Kelvin','x'';--'] LOOP
  ASSERT public.check_username_availability(bad)='invalid', bad;
 END LOOP;
 ASSERT public.check_username_availability(NULL)='invalid';
 -- Owners and applicants hold hyphenated internal names that no valid Player username can equal.
 ASSERT public.check_username_availability((SELECT 'owner-x'))='invalid';
END; $$;
RESET ROLE;
-- The check changes nothing and the table stays unreadable to anonymous callers.
DO $$ BEGIN
 ASSERT (SELECT md5(string_agg(to_jsonb(p)::text,'|' ORDER BY id)) FROM public.profiles p) = (SELECT digest FROM signup_check_before);
 ASSERT NOT has_table_privilege('anon','public.profiles','SELECT');
END; $$;
ROLLBACK;
