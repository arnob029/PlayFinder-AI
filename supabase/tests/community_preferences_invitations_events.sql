-- SYNTHETIC_MOCK_DATA_ONLY. Execute against the disposable 001–015 database.
BEGIN;
SET LOCAL plpgsql.check_asserts = on;
DO $$
BEGIN
    ASSERT host(inet_server_addr()) = '127.0.0.1' AND current_user = 'postgres';
    ASSERT (SELECT array_agg(version ORDER BY version COLLATE "C") FROM supabase_migrations.schema_migrations)
        = ARRAY['001','002','003','004','005','006','007','008','009','010','011','012','013','014','015'];
END;
$$;

INSERT INTO auth.users (id,email,email_confirmed_at,raw_user_meta_data) VALUES
    ('dc150000-0000-4000-8000-000000000001','qa-a@example.invalid',now(),'{"registration_role":"player","display_name":"Synthetic A","account_name":"qa_015_a"}'),
    ('dc150000-0000-4000-8000-000000000002','qa-b@example.invalid',now(),'{"registration_role":"player","display_name":"Synthetic B","account_name":"qa_015_b"}'),
    ('dc150000-0000-4000-8000-000000000003','qa-c@example.invalid',now(),'{"registration_role":"player","display_name":"Synthetic C","account_name":"qa_015_c"}'),
    ('dc150000-0000-4000-8000-000000000004','qa-owner@example.invalid',now(),'{"registration_role":"owner","display_name":"Synthetic Owner","account_name":"Synthetic Event Venue"}'),
    ('dc150000-0000-4000-8000-000000000005','qa-waiting@example.invalid',NULL,'{"registration_role":"player","display_name":"Synthetic Waiting","account_name":"qa_015_waiting"}');
INSERT INTO public.player_sport_positions(player_id,sport_id,position_key)
SELECT 'dc150000-0000-4000-8000-000000000001', id, 'legacy_position' FROM public.sports WHERE slug = 'football';
INSERT INTO public.facilities (id,owner_id,slug,name,facility_type,verification_status,division,district,area,display_address)
VALUES ('dc150000-0000-4000-8000-000000000010','dc150000-0000-4000-8000-000000000004','qa-015-venue',
        'Synthetic venue','commercial_turf','active','Dhaka','Dhaka','Synthetic','Synthetic');
UPDATE public.facilities SET location = 'SRID=4326;POINT(90.1 23.1)' WHERE id = 'dc150000-0000-4000-8000-000000000010';
INSERT INTO public.facilities (id,slug,name,facility_type,verification_status,division,district,area,display_address)
VALUES ('dc150000-0000-4000-8000-000000000013','qa-015-unassigned-venue','Synthetic pending intake venue',
        'commercial_turf','pending_verification','Dhaka','Dhaka','Synthetic','Synthetic pending address');
INSERT INTO public.promotions_events (id,facility_id,owner_id,promo_type,title,starts_at,ends_at,status)
SELECT event.id,'dc150000-0000-4000-8000-000000000010','dc150000-0000-4000-8000-000000000004',event.kind,
       'Synthetic event',now() + interval '2 days',now() + interval '3 days','Active'
FROM (VALUES ('dc150000-0000-4000-8000-000000000011'::uuid,'event'),
             ('dc150000-0000-4000-8000-000000000012'::uuid,'offer')) event(id,kind);

SET LOCAL ROLE anon;
DO $$
BEGIN
    ASSERT NOT has_function_privilege('public.get_my_player_preferences()','EXECUTE');
    ASSERT NOT has_function_privilege('public.invite_community_player(uuid,text)','EXECUTE');
    ASSERT NOT has_function_privilege('public.list_my_community_notifications()','EXECUTE');
    ASSERT NOT has_function_privilege('public.edit_my_community_match(uuid,timestamptz,timestamp,timestamp,integer,text,text,text)','EXECUTE');
    ASSERT NOT EXISTS (SELECT FROM public.list_verified_facility_pins(ARRAY['dc150000-0000-4000-8000-000000000010'::uuid]));
    ASSERT NOT has_function_privilege('public.list_facility_pin_reviews()','EXECUTE');
    ASSERT NOT has_function_privilege('public.set_my_event_enrollment(uuid,boolean)','EXECUTE');
    ASSERT NOT EXISTS (SELECT FROM public.list_community_events());
END;
$$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','dc150000-0000-4000-8000-000000000004',true);
SELECT public.configure_community_event_capacity('dc150000-0000-4000-8000-000000000011',1);
DO $$
BEGIN
    BEGIN
        PERFORM public.configure_community_event_capacity('dc150000-0000-4000-8000-000000000012',1);
        RAISE EXCEPTION 'Offer was made enrollable';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.save_my_player_preferences('advanced',ARRAY['football:forward']);
        RAISE EXCEPTION 'Owner wrote Player preferences';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    ASSERT NOT EXISTS (SELECT FROM public.list_facility_pin_reviews());
    BEGIN
        PERFORM public.verify_facility_map_pin('dc150000-0000-4000-8000-000000000010','wrong','https://example.invalid/proof');
        RAISE EXCEPTION 'Owner approved a pin';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END;
$$;

SELECT set_config('request.jwt.claim.sub','dc150000-0000-4000-8000-000000000001',true);
SELECT public.save_my_player_preferences('advanced',ARRAY['football:forward','football:forward','cricket:batter']);
DO $$
BEGIN
    ASSERT public.get_my_player_preferences()->'positions' = '["cricket:batter","football:forward"]'::jsonb;
    BEGIN
        PERFORM public.save_my_player_preferences('beginner',ARRAY['football:batter']);
        RAISE EXCEPTION 'Cross-sport position was accepted';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    ASSERT public.get_my_player_preferences()->>'skill' = 'advanced';
END;
$$;
SELECT set_config('qa.community_match',public.create_community_match('football','dhaka',
    (now() AT TIME ZONE 'Asia/Dhaka') + interval '2 days', (now() AT TIME ZONE 'Asia/Dhaka') + interval '49 hours',2,'any','Synthetic private venue',NULL)::text,true);
SELECT set_config('qa.community_invite',public.invite_community_player(current_setting('qa.community_match')::uuid,'qa_015_b')::text,true);
DO $$
BEGIN
    ASSERT public.invite_community_player(current_setting('qa.community_match')::uuid,'qa_015_b') =
        current_setting('qa.community_invite')::uuid;
    ASSERT NOT EXISTS (SELECT FROM public.list_my_community_notifications());
    BEGIN
        PERFORM public.invite_community_player(current_setting('qa.community_match')::uuid,'qa_015_waiting');
        RAISE EXCEPTION 'Unconfirmed invitee was accepted';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    ASSERT public.set_my_event_enrollment('dc150000-0000-4000-8000-000000000011',true);
    ASSERT public.set_my_event_enrollment('dc150000-0000-4000-8000-000000000011',true);
END;
$$;

SELECT set_config('request.jwt.claim.sub','dc150000-0000-4000-8000-000000000003',true);
DO $$
BEGIN
    ASSERT NOT EXISTS (SELECT FROM public.list_my_community_invitations());
    ASSERT NOT EXISTS (SELECT FROM public.list_my_community_notifications());
    ASSERT NOT EXISTS (SELECT FROM public.get_my_community_match_edit(current_setting('qa.community_match')::uuid));
    BEGIN
        PERFORM public.edit_my_community_match(current_setting('qa.community_match')::uuid,now(),
            now()::timestamp,now()::timestamp,2,'any',NULL,NULL);
        RAISE EXCEPTION 'Unrelated Player edited a match';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.respond_community_invitation(current_setting('qa.community_invite')::uuid,'Accepted');
        RAISE EXCEPTION 'Unrelated Player accepted an invitation';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.set_my_event_enrollment('dc150000-0000-4000-8000-000000000011',true);
        RAISE EXCEPTION 'Full event over-enrolled';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
END;
$$;

SELECT set_config('request.jwt.claim.sub','dc150000-0000-4000-8000-000000000002',true);
SELECT set_config('qa.invitation_notification',(SELECT id FROM public.list_my_community_notifications())::text,true);
DO $$
BEGIN
    ASSERT public.get_my_player_preferences()->'positions' = '[]'::jsonb;
    ASSERT (SELECT count(*) FROM public.list_my_community_invitations()) = 1;
    ASSERT (SELECT count(*) FROM public.list_my_community_notifications() WHERE event = 'match_invited' AND NOT is_read) = 1;
    ASSERT public.mark_my_community_notification_read(current_setting('qa.invitation_notification')::uuid);
    ASSERT public.mark_my_community_notification_read(current_setting('qa.invitation_notification')::uuid);
    ASSERT (SELECT is_read FROM public.list_my_community_notifications() WHERE id = current_setting('qa.invitation_notification')::uuid);
    ASSERT public.respond_community_invitation(current_setting('qa.community_invite')::uuid,'Accepted') = 'Accepted';
    ASSERT public.respond_community_invitation(current_setting('qa.community_invite')::uuid,'Accepted') = 'Accepted';
    BEGIN
        PERFORM public.get_match_tier3_details(current_setting('qa.community_match')::uuid);
        RAISE EXCEPTION 'Invited Player received venue before organizer confirmation';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    ASSERT NOT (SELECT enrolled FROM public.list_community_events());
END;
$$;
SELECT set_config('request.jwt.claim.sub','dc150000-0000-4000-8000-000000000001',true);
DO $$
DECLARE editable record;
DECLARE match_id uuid := current_setting('qa.community_match')::uuid;
BEGIN
    ASSERT NOT public.mark_my_community_notification_read(current_setting('qa.invitation_notification')::uuid);
    ASSERT (SELECT count(*) FROM public.list_my_community_notifications() WHERE event = 'match_join_requested') = 1;
    ASSERT public.change_community_participation(current_setting('qa.community_match')::uuid,'confirm','qa_015_b') = 'Confirmed';
    ASSERT public.change_community_participation(current_setting('qa.community_match')::uuid,'confirm','qa_015_b') = 'Confirmed';
    SELECT * INTO STRICT editable FROM public.get_my_community_match_edit(match_id);
    ASSERT public.edit_my_community_match(match_id,editable.revision,editable.starts_at::timestamp,editable.ends_at::timestamp,
        editable.required_players,editable.skill,editable.exact_venue,editable.instructions) = 'unchanged';
    BEGIN
        PERFORM public.edit_my_community_match(match_id,editable.revision,editable.starts_at::timestamp,editable.starts_at::timestamp,
            3,'advanced','Synthetic updated venue',NULL);
        RAISE EXCEPTION 'Invalid end time was accepted';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    ASSERT public.edit_my_community_match(match_id,editable.revision,editable.starts_at::timestamp,editable.ends_at::timestamp,
        3,'advanced','Synthetic updated venue',NULL) = 'saved';
    ASSERT public.edit_my_community_match(match_id,editable.revision,editable.starts_at::timestamp,editable.ends_at::timestamp,
        2,'any','Stale venue',NULL) = 'conflict';
    ASSERT NOT public.set_my_event_enrollment('dc150000-0000-4000-8000-000000000011',false);
END;
$$;
SELECT set_config('request.jwt.claim.sub','dc150000-0000-4000-8000-000000000002',true);
DO $$
BEGIN
    ASSERT (SELECT exact_venue_details FROM public.get_match_tier3_details(current_setting('qa.community_match')::uuid)) = 'Synthetic updated venue';
    ASSERT NOT EXISTS (SELECT FROM public.get_my_community_match_edit(current_setting('qa.community_match')::uuid));
    ASSERT (SELECT count(*) FROM public.list_my_community_notifications() WHERE event = 'match_confirmed') = 1;
    ASSERT (SELECT count(*) FROM public.list_my_community_notifications() WHERE event = 'match_updated') = 1;
    ASSERT NOT has_table_privilege('public.notifications','SELECT,INSERT,UPDATE');
    ASSERT public.set_my_event_enrollment('dc150000-0000-4000-8000-000000000011',true);
    ASSERT NOT public.set_my_event_enrollment('dc150000-0000-4000-8000-000000000011',false);
    ASSERT (SELECT seats_remaining FROM public.list_community_events()) = 1;
END;
$$;
SELECT set_config('request.jwt.claim.sub','dc150000-0000-4000-8000-000000000003',true);
DO $$
BEGIN
    ASSERT NOT EXISTS (SELECT FROM public.list_my_community_notifications());
END;
$$;

RESET ROLE;
INSERT INTO auth.users (id, raw_user_meta_data)
VALUES ('dc150000-0000-4000-8000-000000000006','{}');
INSERT INTO public.profiles (id,username,display_name,role_key)
VALUES ('dc150000-0000-4000-8000-000000000006','qa_015_staff','Synthetic Event Staff','super_admin');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','dc150000-0000-4000-8000-000000000004',true);
SELECT set_config('qa.submitted_event',public.submit_community_event(
    'dc150000-0000-4000-8000-000000000010','Synthetic Owner submission','Synthetic pending event',
    (now() AT TIME ZONE 'Asia/Dhaka') + interval '2 days',
    (now() AT TIME ZONE 'Asia/Dhaka') + interval '49 hours',2)::text,true);
DO $$
BEGIN
    ASSERT EXISTS (SELECT FROM public.list_manageable_community_events() e
        WHERE e.id = current_setting('qa.submitted_event')::uuid AND e.status = 'Pending' AND e.capacity = 2);
    ASSERT NOT EXISTS (SELECT FROM public.list_community_events() e WHERE e.id = current_setting('qa.submitted_event')::uuid);
    BEGIN
        PERFORM public.admin_apply_operation('promotion_status',current_setting('qa.submitted_event')::uuid,'Active');
        RAISE EXCEPTION 'Owner bypassed event moderation';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END;
$$;
SELECT set_config('request.jwt.claim.sub','dc150000-0000-4000-8000-000000000006',true);
DO $$
DECLARE pin record;
BEGIN
    SELECT * INTO STRICT pin FROM public.list_facility_pin_reviews() WHERE id = 'dc150000-0000-4000-8000-000000000010';
    ASSERT pin.lat = 23.1 AND pin.lng = 90.1;
    ASSERT NOT public.verify_facility_map_pin(pin.id,'outdated','https://example.invalid/proof');
    BEGIN
        PERFORM public.verify_facility_map_pin(pin.id,pin.revision,'https://example.invalid/proof?token=sample');
        RAISE EXCEPTION 'Query credentials could enter audit evidence';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    ASSERT public.verify_facility_map_pin(pin.id,pin.revision,'https://example.invalid/proof');
    ASSERT public.verify_facility_map_pin(pin.id,pin.revision,'https://example.invalid/proof');
    ASSERT NOT public.verify_facility_map_pin(pin.id,pin.revision,'https://example.invalid/proof',23.2,90.2);
    SELECT * INTO STRICT pin FROM public.list_facility_pin_reviews() WHERE id = 'dc150000-0000-4000-8000-000000000013';
    ASSERT pin.lat IS NULL AND pin.lng IS NULL;
    BEGIN
        PERFORM public.verify_facility_map_pin(pin.id,pin.revision,'https://example.invalid/proof',23.2,NULL);
        RAISE EXCEPTION 'A partial coordinate was accepted';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    ASSERT public.verify_facility_map_pin(pin.id,pin.revision,'https://example.invalid/proof',23.2,90.2);
    ASSERT NOT EXISTS (SELECT FROM public.list_verified_facility_pins(ARRAY[pin.id]));
    ASSERT NOT EXISTS (SELECT FROM public.list_facility_pin_reviews() WHERE id = pin.id);
END;
$$;
SELECT public.admin_apply_operation('promotion_status',current_setting('qa.submitted_event')::uuid,'Active');
DO $$
BEGIN
    ASSERT EXISTS (SELECT FROM public.list_community_events() e WHERE e.id = current_setting('qa.submitted_event')::uuid AND e.seats_remaining = 2);
END;
$$;
SELECT public.admin_apply_operation('promotion_status',current_setting('qa.submitted_event')::uuid,'Removed');
DO $$
BEGIN
    ASSERT NOT EXISTS (SELECT FROM public.list_community_events() e WHERE e.id = current_setting('qa.submitted_event')::uuid);
    ASSERT (SELECT count(*) FROM public.audit_logs WHERE action = 'promotion_status'
        AND target_entity_id = current_setting('qa.submitted_event')) = 2;
END;
$$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$
BEGIN
    ASSERT EXISTS (SELECT FROM public.list_verified_facility_pins(ARRAY['dc150000-0000-4000-8000-000000000010'::uuid])
        WHERE lat = 23.1 AND lng = 90.1);
END;
$$;
RESET ROLE;
UPDATE public.facilities SET display_address = 'Synthetic revised address' WHERE id = 'dc150000-0000-4000-8000-000000000010';
DO $$
BEGIN
    ASSERT EXISTS (SELECT FROM public.player_sport_positions WHERE player_id = 'dc150000-0000-4000-8000-000000000001' AND position_key = 'legacy_position');
    ASSERT NOT EXISTS (SELECT FROM public.list_verified_facility_pins(ARRAY['dc150000-0000-4000-8000-000000000010'::uuid]));
    ASSERT (SELECT count(*) FROM public.audit_logs WHERE action = 'facility_map_pin_verified'
        AND target_entity_id = 'dc150000-0000-4000-8000-000000000010') = 1;
    ASSERT EXISTS (SELECT FROM public.facilities WHERE id = 'dc150000-0000-4000-8000-000000000013'
        AND verification_status = 'pending_verification' AND owner_id IS NULL AND location IS NOT NULL AND map_pin_verified_at IS NOT NULL);
    ASSERT NOT EXISTS (SELECT FROM public.facility_booking_slots WHERE facility_id = 'dc150000-0000-4000-8000-000000000013');
    RAISE NOTICE 'PASS: preferences, match edits, recipient isolation, notification persistence, verified map pins, events and audits';
END;
$$;
-- Synthetic pending queue: the application's exact projection stays role-scoped.
RESET ROLE;
INSERT INTO public.facilities (slug,name,facility_type,verification_status,division,district,area,display_address)
SELECT 'qa-review-pending-' || n,'Synthetic queue facility ' || n,'commercial_turf','pending_verification',
       'Dhaka','Dhaka','Synthetic','Synthetic queue address'
FROM generate_series(1,20) AS fixture(n);
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.sub','',true);
SELECT set_config('request.jwt.claims','{}',true);
DO $$ BEGIN
    ASSERT NOT EXISTS (SELECT id,slug,name,area,district,display_address,description,verification_status
        FROM public.facilities WHERE verification_status='pending_verification' AND slug LIKE 'qa-review-pending-%');
    ASSERT NOT EXISTS (SELECT FROM public.facility_catalog WHERE slug LIKE 'qa-review-pending-%');
    ASSERT EXISTS (SELECT FROM public.facility_catalog WHERE slug='qa-015-venue');
END; $$;
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','dc150000-0000-4000-8000-000000000001',true);
DO $$ BEGIN
    ASSERT NOT EXISTS (SELECT FROM public.facilities WHERE slug LIKE 'qa-review-pending-%');
END; $$;
SELECT set_config('request.jwt.claim.sub','dc150000-0000-4000-8000-000000000004',true);
DO $$ BEGIN
    ASSERT NOT EXISTS (SELECT FROM public.facilities WHERE slug LIKE 'qa-review-pending-%');
END; $$;
SELECT set_config('request.jwt.claim.sub','dc150000-0000-4000-8000-000000000006',true);
DO $$ BEGIN
    ASSERT (SELECT count(*) FROM (SELECT id,slug,name,area,district,display_address,description,verification_status
        FROM public.facilities WHERE verification_status='pending_verification' AND slug LIKE 'qa-review-pending-%'
        ORDER BY id OFFSET 0 LIMIT 100) queue) = 20;
    ASSERT (SELECT count(DISTINCT slug) FROM public.facilities WHERE slug LIKE 'qa-review-pending-%') = 20;
END; $$;
RESET ROLE;
DO $$ BEGIN
    ASSERT NOT EXISTS (SELECT FROM public.facilities WHERE slug LIKE 'qa-review-pending-%'
        AND (owner_id IS NOT NULL OR location IS NOT NULL OR map_pin_verified_at IS NOT NULL));
    ASSERT NOT EXISTS (SELECT FROM public.facility_booking_slots s JOIN public.facilities f ON f.id=s.facility_id
        WHERE f.slug LIKE 'qa-review-pending-%');
    RAISE NOTICE 'PASS: 20-row queue projection for Super Admin; Guest/Player/Owner denial; pending hidden; approved catalog path preserved';
END; $$;
ROLLBACK;
