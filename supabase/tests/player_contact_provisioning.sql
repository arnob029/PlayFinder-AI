-- Migration 029 suite (composed after player_contact_fixtures.sql by tools/migrations/rehearse.mjs; rolled back).
-- Generated numbers are project-produced contact data; nothing here claims they are owned, active or on WhatsApp.
SET LOCAL plpgsql.check_asserts=on;

-- Generator arithmetic for the full dataset size.
DO $$ BEGIN
 ASSERT (SELECT count(DISTINCT app_private.generated_contact_phone(i)) FROM generate_series(0,1453) i)=1454, 'distinct';
 ASSERT (SELECT bool_and(app_private.generated_contact_phone(i) ~ '^\+88012[0-9]{8}$') FROM generate_series(0,1453) i), 'Bangladesh +880 format';
 ASSERT (SELECT bool_and(app_private.generated_contact_phone(i) !~ '^\+8801[3-9]') FROM generate_series(0,1453) i), 'never an operator prefix 013-019';
 ASSERT (SELECT bool_and(app_private.generated_contact_phone(i) !~ '^\+1') FROM generate_series(0,1453) i), 'no North American numbers';
 ASSERT (SELECT count(*) FROM generate_series(0,1453) i WHERE app_private.generated_contact_whatsapp(i))=873, '873 of 1454 show the button';
 ASSERT (SELECT count(*) FROM generate_series(0,1453) i WHERE NOT app_private.generated_contact_whatsapp(i))=581, '581 do not';
 ASSERT app_private.generated_contact_phone(100000000) IS NULL AND app_private.generated_contact_phone(-1) IS NULL, 'bounded';
END; $$;

-- Permissions: no application role can run the data functions, and the guarded grant used by the scripts is exact.
CREATE ROLE pcp_runner NOLOGIN;
DO $$ BEGIN EXECUTE format('GRANT pcp_runner TO %I', current_user); END $$;
DO $$ DECLARE f text; before_acl text; granted boolean := false; denied boolean; BEGIN
 FOREACH f IN ARRAY ARRAY['app_private.generated_contact_phone(integer)','app_private.generated_contact_whatsapp(integer)','app_private.provision_generated_player_contacts()','app_private.retire_generated_player_contacts()'] LOOP
  ASSERT NOT has_function_privilege('anon',f,'EXECUTE') AND NOT has_function_privilege('authenticated',f,'EXECUTE') AND NOT has_function_privilege('service_role',f,'EXECUTE') AND NOT has_function_privilege('pcp_runner',f,'EXECUTE'), f;
  ASSERT NOT EXISTS (SELECT 1 FROM pg_proc p, aclexplode(p.proacl) a WHERE p.oid=f::regprocedure AND a.grantee=0), f||' PUBLIC';
 END LOOP;
 -- The scripts grant only when the role lacks access and revoke exactly that grant: the ACL is restored.
 f := 'app_private.provision_generated_player_contacts()';
 SELECT coalesce(proacl::text,'') INTO before_acl FROM pg_proc WHERE oid=f::regprocedure;
 IF NOT has_function_privilege('pcp_runner', f, 'EXECUTE') THEN EXECUTE 'GRANT EXECUTE ON FUNCTION '||f||' TO pcp_runner'; granted := true; END IF;
 ASSERT granted AND has_function_privilege('pcp_runner', f, 'EXECUTE');
 IF granted THEN EXECUTE 'REVOKE EXECUTE ON FUNCTION '||f||' FROM pcp_runner'; END IF;
 ASSERT (SELECT coalesce(proacl::text,'') FROM pg_proc WHERE oid=f::regprocedure)=before_acl, 'ACL restored exactly';
 ASSERT NOT has_function_privilege('pcp_runner', f, 'EXECUTE');
 -- The executing role (superuser here, like an owner) already holds access: the guard must not touch the ACL at all.
 SELECT coalesce(proacl::text,'') INTO before_acl FROM pg_proc WHERE oid=f::regprocedure;
 granted := false;
 IF NOT has_function_privilege(current_user, f, 'EXECUTE') THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO %I', f, current_user); granted := true; END IF;
 ASSERT NOT granted AND (SELECT coalesce(proacl::text,'') FROM pg_proc WHERE oid=f::regprocedure)=before_acl, 'guard is a no-op for a role that already has access';
 ASSERT (SELECT NOT prosecdef FROM pg_proc WHERE oid='app_private.provision_generated_player_contacts()'::regprocedure) AND (SELECT NOT prosecdef FROM pg_proc WHERE oid='app_private.retire_generated_player_contacts()'::regprocedure), 'data functions run with the caller privileges';
END; $$;
SET LOCAL ROLE pcp_runner;
DO $$ BEGIN BEGIN PERFORM app_private.provision_generated_player_contacts(); ASSERT false,'runner without grant'; EXCEPTION WHEN insufficient_privilege THEN NULL; END; END; $$;
RESET ROLE;
SET LOCAL ROLE authenticated;
DO $$ BEGIN BEGIN PERFORM app_private.retire_generated_player_contacts(); ASSERT false,'authenticated'; EXCEPTION WHEN insufficient_privilege THEN NULL; END; END; $$;
RESET ROLE;

CREATE TEMP TABLE pcp_before AS SELECT
  (SELECT md5(string_agg(to_jsonb(p)::text,'|' ORDER BY id)) FROM public.profiles p) AS profiles_digest,
  (SELECT md5(string_agg(to_jsonb(c)::text,'|' ORDER BY player_id)) FROM public.player_contacts c) AS contacts_digest;

-- Provisioning at full scale.
DO $$ DECLARE r jsonb; BEGIN
 r := app_private.provision_generated_player_contacts();
 ASSERT (r->>'considered')::int=1454 AND (r->>'added')::int=1454, r::text;
 ASSERT (r->>'whatsapp_available')::int=873, 'exactly 873 offer WhatsApp: '||r::text;
 ASSERT (r->>'skipped_collisions')::int=2, 'existing contact and legacy phone were passed over: '||r::text;
 ASSERT EXISTS (SELECT 1 FROM pg_locks WHERE locktype='advisory' AND objid=7029001 AND pid=pg_backend_pid()), 'advisory lock taken';
 ASSERT (SELECT count(*) FROM public.player_contacts WHERE player_id::text LIKE 'fe000000%')=1454, 'every generated profile has a contact';
 ASSERT (SELECT count(DISTINCT phone_e164) FROM public.player_contacts)=1455, 'no duplicates across generated and existing contacts';
 ASSERT (SELECT count(*) FROM public.player_contacts WHERE source='project_generated' AND phone_e164 ~ '^\+88012[0-9]{8}$')=1454;
 ASSERT (SELECT count(*) FROM public.player_contacts WHERE player_id::text LIKE 'fe000000%' AND whatsapp_available)=873, 'exactly 873 with the button';
 ASSERT (SELECT count(*) FROM public.player_contacts WHERE player_id::text LIKE 'fe000000%' AND NOT whatsapp_available)=581, 'exactly 581 without';
 -- Number and setting depend only on the Player's rank, except the two Players that moved past a collision.
 ASSERT (SELECT count(*) FROM (SELECT p.id, row_number() OVER (ORDER BY p.id)-1 AS rk FROM public.profiles p JOIN auth.users u ON u.id=p.id WHERE u.raw_app_meta_data->>'synthetic_seed'='synergy-v1') g
         JOIN public.player_contacts c ON c.player_id=g.id
         WHERE c.whatsapp_available IS DISTINCT FROM app_private.generated_contact_whatsapp(g.rk::int)
            OR (g.rk NOT IN (5,7) AND c.phone_e164 IS DISTINCT FROM app_private.generated_contact_phone(g.rk::int)))=0, 'rank-based assignment';
 ASSERT (SELECT phone_e164 FROM public.player_contacts WHERE player_id='fe000000-0000-4000-8000-000000000006')=app_private.generated_contact_phone(5+1000003), 'rank 5 moved to its own offset';
 ASSERT (SELECT phone_e164 FROM public.player_contacts WHERE player_id='fe000000-0000-4000-8000-000000000008')=app_private.generated_contact_phone(7+1000003), 'rank 7 moved to its own offset';
 -- Existing and real data untouched.
 ASSERT (SELECT md5(string_agg(to_jsonb(c)::text,'|' ORDER BY player_id)) FROM public.player_contacts c WHERE source='player_provided')=(SELECT contacts_digest FROM pcp_before), 'existing contacts byte-identical';
 ASSERT (SELECT phone_e164=app_private.generated_contact_phone(5) AND NOT share_with_players AND source='player_provided' FROM public.player_contacts WHERE player_id='ff000000-0000-4000-8000-000000000002'), 'real Player untouched';
 ASSERT NOT EXISTS (SELECT 1 FROM public.player_contacts WHERE player_id='ff000000-0000-4000-8000-000000000003'), 'legacy-phone Player gets nothing';
 ASSERT NOT EXISTS (SELECT 1 FROM public.player_contacts WHERE phone_e164=app_private.generated_contact_phone(7)), 'legacy phone number not reassigned';
 ASSERT (SELECT md5(string_agg(to_jsonb(p)::text,'|' ORDER BY id)) FROM public.profiles p)=(SELECT profiles_digest FROM pcp_before), 'profiles, incl. legacy private_phone, untouched';
 ASSERT (SELECT phone_e164 FROM public.player_contacts WHERE player_id='fe000000-0000-4000-8000-000000000001')=app_private.generated_contact_phone(0), 'smallest id takes the first number';
 -- The display flag is not verification.
 ASSERT NOT EXISTS (SELECT 1 FROM public.player_contacts WHERE source='project_generated' AND (whatsapp_verified_at IS NOT NULL OR whatsapp_verified_phone IS NOT NULL OR whatsapp_consent OR whatsapp_verification_ref IS NOT NULL)), 'no verification implied';
 ASSERT (SELECT bool_and(share_with_players) FROM public.player_contacts WHERE source='project_generated');
 -- Provisioning twice (and a third time) only fills gaps: nothing more to add, nothing changed.
 r := app_private.provision_generated_player_contacts();
 ASSERT (r->>'considered')::int=0 AND (r->>'added')::int=0, 'second run: '||r::text;
 r := app_private.provision_generated_player_contacts();
 ASSERT (r->>'considered')::int=0 AND (r->>'added')::int=0, 'third run: '||r::text;
 ASSERT (SELECT count(*) FROM public.player_contacts)=1455;
END; $$;
CREATE TEMP TABLE pcp_numbers AS SELECT player_id, phone_e164, whatsapp_available FROM public.player_contacts WHERE source='project_generated';
SELECT set_config('pcp.legacy','0'||substr(app_private.generated_contact_phone(7),5),true);

-- Visibility through the existing access rules, for every generated profile.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','ff000000-0000-4000-8000-000000000001',true);
DO $$ DECLARE shown int := 0; button int := 0; hidden int := 0; r jsonb; i int; BEGIN
 FOR i IN 1..1454 LOOP
  r := public.get_community_player_contact('gen_'||lpad(i::text,4,'0'));
  ASSERT r->>'shared'='true' AND r->>'phone' ~ '^\+88012[0-9]{8}$', 'generated profile never shows Not shared: '||i||' '||r::text;
  shown := shown + 1;
  IF r->>'whatsapp' IS NULL THEN hidden := hidden + 1; ELSE button := button + 1; ASSERT r->>'whatsapp'=r->>'phone', 'wa number is the assigned number'; END IF;
  ASSERT (SELECT array_agg(k ORDER BY k) FROM jsonb_object_keys(r) k)=ARRAY['phone','shared','whatsapp'], 'key set';
  ASSERT r::text NOT LIKE '%project_generated%' AND r::text NOT LIKE '%synergy%' AND r::text NOT LIKE '%available%' AND r::text NOT LIKE '%source%', 'provenance never exposed';
 END LOOP;
 ASSERT shown=1454 AND button=873 AND hidden=581, shown||'/'||button||'/'||hidden;
 ASSERT public.get_community_player_contact('real_x')='{"shared": false, "phone": null, "whatsapp": null}'::jsonb, 'real Player keeps their own sharing rules';
 r := public.get_community_player_contact('legacy_x');
 ASSERT r='{"shared": false, "phone": null, "whatsapp": null}'::jsonb AND r::text NOT LIKE '%'||substr(current_setting('pcp.legacy'),2)||'%', 'legacy private_phone never exposed';
 BEGIN PERFORM count(*) FROM public.player_contacts; ASSERT false,'direct read'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN INSERT INTO public.player_contacts(player_id,phone_e164) VALUES ('ff000000-0000-4000-8000-000000000001','+8801300000009'); ASSERT false,'direct write'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 ASSERT (SELECT bool_and(to_jsonb(s)::text NOT LIKE '%+880%') FROM public.search_community_players(NULL,NULL,NULL,NULL,NULL,NULL,50) s), 'directory search carries no contact data';
END; $$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$ BEGIN BEGIN PERFORM public.get_community_player_contact('gen_0002'); ASSERT false,'guest'; EXCEPTION WHEN insufficient_privilege THEN NULL; END; END; $$;
RESET ROLE;

-- Retirement removes only project-generated assignments; re-provisioning reproduces the same Player-to-number assignments.
DO $$ DECLARE r jsonb; BEGIN
 r := app_private.retire_generated_player_contacts();
 ASSERT (r->>'removed')::int=1454, r::text;
 ASSERT (SELECT count(*) FROM public.player_contacts)=1 AND EXISTS (SELECT 1 FROM public.player_contacts WHERE player_id='ff000000-0000-4000-8000-000000000002'), 'the real Player contact remains';
 ASSERT (SELECT md5(string_agg(to_jsonb(c)::text,'|' ORDER BY player_id)) FROM public.player_contacts c)=(SELECT contacts_digest FROM pcp_before), 'only the real contact is left, unchanged';
 r := app_private.provision_generated_player_contacts();
 ASSERT (r->>'added')::int=1454 AND (r->>'whatsapp_available')::int=873, r::text;
 ASSERT NOT EXISTS (SELECT 1 FROM (SELECT player_id, phone_e164, whatsapp_available FROM public.player_contacts WHERE source='project_generated') x
   FULL JOIN pcp_numbers n USING (player_id, phone_e164, whatsapp_available) WHERE x.player_id IS NULL OR n.player_id IS NULL), 'identical player-to-number assignments after retire and re-provision';
END; $$;

-- Partial states: removed rows come back with the same numbers; Players who now hold their own contact keep it.
DO $$ DECLARE r jsonb; BEGIN
 DELETE FROM public.player_contacts WHERE player_id::text IN ('fe000000-0000-4000-8000-000000000010','fe000000-0000-4000-8000-000000000011')
   OR player_id::text BETWEEN 'fe000000-0000-4000-8000-000000000020' AND 'fe000000-0000-4000-8000-000000000024'
   OR player_id::text IN ('fe000000-0000-4000-8000-000000000006','fe000000-0000-4000-8000-000000000008');
 INSERT INTO public.player_contacts(player_id,phone_e164,share_with_players) VALUES
  ('fe000000-0000-4000-8000-000000000010','+8801300000001',true),('fe000000-0000-4000-8000-000000000011','+8801300000002',true);
 CREATE TEMP TABLE pcp_own AS SELECT md5(string_agg(to_jsonb(c)::text,'|' ORDER BY player_id)) AS digest FROM public.player_contacts c WHERE source='player_provided';
 r := app_private.provision_generated_player_contacts();
 ASSERT (r->>'considered')::int=7 AND (r->>'added')::int=7, 'only the missing Players: '||r::text;
 ASSERT (SELECT md5(string_agg(to_jsonb(c)::text,'|' ORDER BY player_id)) FROM public.player_contacts c WHERE source='player_provided')=(SELECT digest FROM pcp_own), 'Players with their own number keep it';
 ASSERT NOT EXISTS (SELECT 1 FROM (SELECT player_id, phone_e164, whatsapp_available FROM public.player_contacts WHERE source='project_generated') x
   FULL JOIN (SELECT * FROM pcp_numbers WHERE player_id::text NOT IN ('fe000000-0000-4000-8000-000000000010','fe000000-0000-4000-8000-000000000011')) n USING (player_id, phone_e164, whatsapp_available)
   WHERE x.player_id IS NULL OR n.player_id IS NULL), 'every other assignment is unchanged, including the two collision cases';
END; $$;

-- Rules on the table itself.
DO $$ BEGIN
 BEGIN UPDATE public.player_contacts SET whatsapp_available=true WHERE player_id='fe000000-0000-4000-8000-000000000010'; ASSERT false,'flag on a Player number'; EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN INSERT INTO public.player_contacts(player_id,phone_e164,source) VALUES ('ff000000-0000-4000-8000-000000000003','+8801712345678','project_generated'); ASSERT false,'generated source needs generated format'; EXCEPTION WHEN check_violation THEN NULL; END;
 -- Changing a generated number drops the display flag and the generated source.
 UPDATE public.player_contacts SET phone_e164='+8801300000055' WHERE player_id='fe000000-0000-4000-8000-000000000002';
 ASSERT (SELECT NOT whatsapp_available AND source='player_provided' FROM public.player_contacts WHERE player_id='fe000000-0000-4000-8000-000000000002'), 'changed number is a Player number';
 ASSERT (SELECT md5(string_agg(to_jsonb(p)::text,'|' ORDER BY id)) FROM public.profiles p)=(SELECT profiles_digest FROM pcp_before), 'profiles untouched';
END; $$;
