-- Disposable fixtures shared by the migration 029 suites. Composed by tools/migrations/rehearse.mjs inside a
-- transaction that is always rolled back; never run on hosted staging.
-- 1,454 generated Players (internal marker; ids ascend with the number in the username), plus:
--   viewer_x  an ordinary signed-in Player,
--   real_x    a real Player whose existing contact equals generator position 5 (the rank-5 Player must move on),
--   legacy_x  a Player whose legacy profile phone equals generator position 7 (the rank-7 Player must move on).
INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data,raw_app_meta_data)
 SELECT ('fe000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid, 'gen-'||i||'@example.test', now(),
        jsonb_build_object('registration_role','player','account_name','gen_'||lpad(i::text,4,'0'),'display_name','Gen '||i),
        '{"provider":"email","synthetic_seed":"synergy-v1"}'::jsonb
 FROM generate_series(1,1454) i;
INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES
 ('ff000000-0000-4000-8000-000000000001','viewer@example.test',now(),'{"registration_role":"player","account_name":"viewer_x","display_name":"Viewer"}'),
 ('ff000000-0000-4000-8000-000000000002','real@example.test',now(),'{"registration_role":"player","account_name":"real_x","display_name":"Real Player"}'),
 ('ff000000-0000-4000-8000-000000000003','legacy@example.test',now(),'{"registration_role":"player","account_name":"legacy_x","display_name":"Legacy"}');
INSERT INTO public.player_contacts(player_id,phone_e164,share_with_players) VALUES
 ('ff000000-0000-4000-8000-000000000002', app_private.generated_contact_phone(5), false);
UPDATE public.profiles SET private_phone='0'||substr(app_private.generated_contact_phone(7),5) WHERE id='ff000000-0000-4000-8000-000000000003';
