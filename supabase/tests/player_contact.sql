-- Disposable native database fixtures for migration 028. Never run on hosted staging.
-- The numbers below are placeholder fixtures that are only ever stored inside this rolled-back transaction.
BEGIN;
SET LOCAL plpgsql.check_asserts=on;
INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES
 ('fd000000-0000-4000-8000-000000000001','pc-a@example.test',now(),'{"registration_role":"player","account_name":"pc_a","display_name":"Contact A"}'),
 ('fd000000-0000-4000-8000-000000000002','pc-b@example.test',now(),'{"registration_role":"player","account_name":"pc_b","display_name":"Contact B"}'),
 ('fd000000-0000-4000-8000-000000000003','pc-c@example.test',now(),'{"registration_role":"player","account_name":"pc_c","display_name":"Contact C"}'),
 ('fd000000-0000-4000-8000-000000000004','pc-hidden@example.test',NULL,'{"registration_role":"player","account_name":"pc_hidden","display_name":"Hidden"}');
UPDATE public.profiles SET private_phone='01300000099' WHERE id='fd000000-0000-4000-8000-000000000003';

DO $$ BEGIN
 -- Normalisation
 ASSERT app_private.normalize_phone('01300000001')='+8801300000001';
 ASSERT app_private.normalize_phone('8801300000001')='+8801300000001';
 ASSERT app_private.normalize_phone('+880 1300-000001')='+8801300000001';
 ASSERT app_private.normalize_phone('008801300000001')='+8801300000001';
 ASSERT app_private.normalize_phone('+1 (202) 555-0123')='+12025550123';
 ASSERT app_private.normalize_phone('0130000000') IS NULL AND app_private.normalize_phone('01000000001') IS NULL
   AND app_private.normalize_phone('abc') IS NULL AND app_private.normalize_phone('') IS NULL AND app_private.normalize_phone(NULL) IS NULL
   AND app_private.normalize_phone('12345678') IS NULL, 'invalid forms rejected';
 -- Privileges
 ASSERT NOT has_table_privilege('authenticated','public.player_contacts','SELECT,INSERT,UPDATE,DELETE');
 ASSERT NOT has_table_privilege('anon','public.player_contacts','SELECT');
 ASSERT NOT has_table_privilege('service_role','public.player_contacts','SELECT,INSERT,UPDATE,DELETE');
 ASSERT has_function_privilege('authenticated','public.save_my_player_contact(text,boolean,boolean)','EXECUTE');
 ASSERT NOT has_function_privilege('anon','public.get_community_player_contact(text)','EXECUTE');
 ASSERT NOT has_function_privilege('service_role','public.get_community_player_contact(text)','EXECUTE');
 ASSERT NOT has_function_privilege('authenticated','public.record_player_whatsapp_verification(uuid,text,text)','EXECUTE'), 'clients cannot mark verification';
 ASSERT has_function_privilege('service_role','public.record_player_whatsapp_verification(uuid,text,text)','EXECUTE');
 ASSERT NOT EXISTS (SELECT 1 FROM pg_proc p, aclexplode(p.proacl) a WHERE p.pronamespace='public'::regnamespace AND p.proname IN ('save_my_player_contact','get_my_player_contact','get_community_player_contact','record_player_whatsapp_verification') AND a.grantee=0);
END; $$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','fd000000-0000-4000-8000-000000000001',true);
DO $$ DECLARE ok boolean; BEGIN
 ASSERT public.save_my_player_contact('01300000001', true, true)='saved';
 ASSERT (public.get_my_player_contact()->>'phone')='+8801300000001' AND (public.get_my_player_contact()->>'whatsapp_verified')='false', 'consent alone is not verification';
 BEGIN PERFORM public.save_my_player_contact('abc', true, true); ok:=false; EXCEPTION WHEN invalid_parameter_value THEN ok:=true; END; ASSERT ok, 'invalid number rejected';
 BEGIN UPDATE public.player_contacts SET whatsapp_verified_at=now(); ok:=false; EXCEPTION WHEN insufficient_privilege THEN ok:=true; END; ASSERT ok, 'client cannot write verification';
 BEGIN PERFORM public.record_player_whatsapp_verification('fd000000-0000-4000-8000-000000000001','01300000001','x'); ok:=false; EXCEPTION WHEN insufficient_privilege THEN ok:=true; END; ASSERT ok;
END; $$;
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','fd000000-0000-4000-8000-000000000002',true);
DO $$ DECLARE ok boolean; r jsonb; BEGIN
 -- Same number in another national form is a duplicate after normalisation.
 ASSERT public.save_my_player_contact('+8801300000001', true, true)='duplicate';
 ASSERT public.save_my_player_contact('8801300000001', false, false)='duplicate';
 ASSERT public.get_my_player_contact() IS NULL, 'duplicate not stored';
 ASSERT public.save_my_player_contact('01300000002', false, false)='saved';
 -- A target that has not chosen to share exposes nothing.
 r := public.get_community_player_contact('pc_b');
 ASSERT r = jsonb_build_object('shared', false, 'phone', NULL, 'whatsapp', NULL), r::text;
 -- Contact A is shared but WhatsApp is unverified.
 r := public.get_community_player_contact('pc_a');
 ASSERT r->>'phone'='+8801300000001' AND r->'whatsapp'='null'::jsonb AND (r->>'shared')='true', r::text;
 ASSERT (SELECT array_agg(k ORDER BY k) FROM jsonb_object_keys(r) k)=ARRAY['phone','shared','whatsapp'];
 ASSERT public.get_community_player_contact('pc_c')->>'shared'='false', 'a player without a contact row shares nothing';
 ASSERT public.get_community_player_contact('pc_c')::text NOT LIKE '%0130000009%', 'legacy private_phone never exposed';
 ASSERT public.get_community_player_contact('pc_hidden') IS NULL AND public.get_community_player_contact('nobody') IS NULL;
END; $$;
RESET ROLE;

-- Server-side verification (as the provider callback would run).
SET LOCAL ROLE service_role;
DO $$ DECLARE ok boolean; BEGIN
 ASSERT public.record_player_whatsapp_verification('fd000000-0000-4000-8000-000000000001','+8801300000001','provider-ref-1');
 ASSERT NOT public.record_player_whatsapp_verification('fd000000-0000-4000-8000-000000000001','+8801300000002','provider-ref-2'), 'wrong number does not verify';
 ASSERT NOT public.record_player_whatsapp_verification('fd000000-0000-4000-8000-000000000002','+8801300000002','provider-ref-3'), 'no consent, no verification';
 BEGIN PERFORM public.record_player_whatsapp_verification('fd000000-0000-4000-8000-000000000001','+8801300000001',' '); ok:=false; EXCEPTION WHEN invalid_parameter_value THEN ok:=true; END; ASSERT ok;
END; $$;
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','fd000000-0000-4000-8000-000000000002',true);
DO $$ DECLARE r jsonb; BEGIN
 r := public.get_community_player_contact('pc_a');
 ASSERT r->>'whatsapp'='+8801300000001', 'verified, consented, shared number is available for WhatsApp';
END; $$;
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','fd000000-0000-4000-8000-000000000001',true);
DO $$ DECLARE r jsonb; BEGIN
 ASSERT (public.get_my_player_contact()->>'whatsapp_verified')='true';
 -- Changing the number invalidates the previous verification.
 ASSERT public.save_my_player_contact('01300000003', true, true)='saved';
 ASSERT (public.get_my_player_contact()->>'whatsapp_verified')='false';
 -- Withdrawing consent hides WhatsApp even for a number that was verified.
 ASSERT public.save_my_player_contact('01300000003', true, false)='saved';
END; $$;
RESET ROLE;
DO $$ BEGIN
 ASSERT (SELECT whatsapp_verified_at IS NULL AND whatsapp_verified_phone IS NULL AND whatsapp_verification_ref IS NULL FROM public.player_contacts WHERE player_id='fd000000-0000-4000-8000-000000000001'), 'verification cleared on change';
 ASSERT public.record_player_whatsapp_verification('fd000000-0000-4000-8000-000000000001','+8801300000003','provider-ref-4') IS FALSE, 'no consent now';
END; $$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','fd000000-0000-4000-8000-000000000001',true);
DO $$ BEGIN
 ASSERT public.save_my_player_contact('01300000003', true, true)='saved';
END; $$;
RESET ROLE;
DO $$ BEGIN
 ASSERT public.record_player_whatsapp_verification('fd000000-0000-4000-8000-000000000001','+8801300000003','provider-ref-5');
END; $$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','fd000000-0000-4000-8000-000000000001',true);
DO $$ BEGIN
 -- Changing consent only keeps the verification, but a hidden share flag hides everything from others.
 ASSERT public.save_my_player_contact('01300000003', false, true)='saved';
END; $$;
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','fd000000-0000-4000-8000-000000000002',true);
DO $$ BEGIN
 ASSERT public.get_community_player_contact('pc_a')='{"shared": false, "phone": null, "whatsapp": null}'::jsonb;
END; $$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$ DECLARE ok boolean; BEGIN
 BEGIN PERFORM public.get_community_player_contact('pc_a'); ok:=false; EXCEPTION WHEN insufficient_privilege THEN ok:=true; END; ASSERT ok,'guests get no contact';
END; $$;
RESET ROLE;
DO $$ BEGIN
 ASSERT (SELECT private_phone FROM public.profiles WHERE id='fd000000-0000-4000-8000-000000000003')='01300000099', 'existing private_phone preserved';
END; $$;
ROLLBACK;
