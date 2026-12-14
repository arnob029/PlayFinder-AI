-- Synthetic actors. Run on an isolated database after applying 001 through 009.
BEGIN;
SET LOCAL plpgsql.check_asserts = on;

INSERT INTO auth.users (id, raw_user_meta_data)
SELECT ('a0000000-0000-4000-8000-00000000000' || n)::uuid,
  jsonb_build_object('registration_role', CASE WHEN n IN (3, 4) THEN 'owner' ELSE 'player' END,
    'display_name', 'Phase 1 test actor ' || n, 'account_name', 'qa_phase1_actor_' || n)
FROM generate_series(1, 8) n;
DO $$
BEGIN
  BEGIN
    INSERT INTO auth.users (id, raw_user_meta_data) VALUES
      ('a0000000-0000-4000-8000-000000000009', '{"registration_role":"super_admin","display_name":"Rejected","account_name":"qa_phase1_admin"}');
    RAISE EXCEPTION 'Public staff registration was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO auth.users (id, raw_user_meta_data) VALUES
      ('a0000000-0000-4000-8000-000000000010', '{"registration_role":"player","display_name":"Duplicate","account_name":"qa_phase1_actor_1"}');
    RAISE EXCEPTION 'Duplicate username was accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  ASSERT NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = 'a0000000-0000-4000-8000-000000000009');
END;
$$;
INSERT INTO auth.users (id, raw_user_meta_data) VALUES ('a0000000-0000-4000-8000-000000000009', '{}');
INSERT INTO public.profiles (id, username, display_name, role_key)
VALUES ('a0000000-0000-4000-8000-000000000009', 'qa_phase1_admin', 'Synthetic administrator', 'super_admin');
UPDATE public.profiles SET account_status = 'suspended' WHERE username = 'qa_phase1_actor_5';
UPDATE public.profiles SET account_status = 'banned' WHERE username = 'qa_phase1_actor_6';

INSERT INTO public.facilities (id, slug, name, owner_id, facility_type, verification_status, division, district, area, display_address)
VALUES
  ('a1000000-0000-4000-8000-000000000001', 'qa-phase1-active', 'Test Active', 'a0000000-0000-4000-8000-000000000003', 'commercial_turf', 'active', 'Test', 'Test', 'Test', 'Test'),
  ('a1000000-0000-4000-8000-000000000002', 'qa-phase1-pending', 'Test Pending', 'a0000000-0000-4000-8000-000000000004', 'commercial_turf', 'pending_verification', 'Test', 'Test', 'Test', 'Test');
INSERT INTO public.facility_images (facility_id, storage_path) VALUES
  ('a1000000-0000-4000-8000-000000000001', 'https://qa.example.test/ground.png'),
  ('a1000000-0000-4000-8000-000000000001', 'private/verification-document.png');
INSERT INTO public.facility_slot_configs (facility_id, duration_min, price_paisa)
VALUES ('a1000000-0000-4000-8000-000000000001', 60, 10000);
INSERT INTO public.sports (id, slug, name_en, name_bn)
VALUES ('a3000000-0000-4000-8000-000000000001', 'qa-phase1-sport', 'Test Sport', 'Test Sport');
INSERT INTO public.matches (id, organizer_id, sport_id, division, district, area, starts_at, ends_at, required_players,
  status, title, description, exact_venue_details, meeting_instructions)
SELECT ('a4000000-0000-4000-8000-00000000000' || n)::uuid, 'a0000000-0000-4000-8000-000000000001',
  'a3000000-0000-4000-8000-000000000001', 'Test', 'Test', 'Test', now() + interval '1 day', now() + interval '25 hours',
  4, CASE n WHEN 3 THEN 'Draft' ELSE 'Open' END, 'Synthetic title', 'Synthetic private notes',
  'Synthetic legacy venue', 'Synthetic legacy route'
FROM generate_series(1, 3) n;
INSERT INTO public.match_private_details (match_id, exact_venue_details, meeting_instructions)
VALUES ('a4000000-0000-4000-8000-000000000001', 'Synthetic private venue', 'Synthetic private route');
INSERT INTO public.match_members (match_id, player_id, status)
VALUES
  ('a4000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002', 'Confirmed'),
  ('a4000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000005', 'Confirmed'),
  ('a4000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000007', 'Invited'),
  ('a4000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000008', 'Joined');
INSERT INTO public.misconduct_reports (id, reporter_id, reported_user_id, category, description)
VALUES ('a5000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
  'a0000000-0000-4000-8000-000000000002', 'Test', 'Synthetic report');
INSERT INTO public.promotions_events (id, facility_id, owner_id, promo_type, title, ends_at)
VALUES
  ('a6000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001',
   'a0000000-0000-4000-8000-000000000003', 'offer', 'Synthetic valid offer', now() + interval '1 day'),
  ('a6000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000001',
   'a0000000-0000-4000-8000-000000000004', 'offer', 'Synthetic mismatched offer', now() + interval '1 day');

-- Simulate an audit write failure to verify the domain change is rolled back.
CREATE FUNCTION public.qa_phase1_fail_audit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.reason = 'Synthetic rollback marker' THEN RAISE check_violation; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER qa_phase1_fail_audit BEFORE INSERT ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.qa_phase1_fail_audit();

SET LOCAL ROLE anon;
SELECT public.submit_contact_request('Test Sender', 'qa-phase1@example.test', 'guest', 'Test message');
DO $$
BEGIN
  ASSERT (SELECT count(*) FROM public.facility_catalog WHERE slug LIKE 'qa-phase1-%') = 1;
  ASSERT (SELECT owner_id IS NULL AND cardinality(image_paths) = 1 AND jsonb_array_length(slot_prices) = 1
    FROM public.facility_catalog WHERE slug = 'qa-phase1-active');
  ASSERT (SELECT count(id) FROM public.matches WHERE id::text LIKE 'a4000000-%') = 2;
  ASSERT NOT has_column_privilege('public.matches', 'booking_id', 'SELECT');
  ASSERT NOT has_column_privilege('public.matches', 'title', 'SELECT');
  ASSERT NOT has_column_privilege('public.matches', 'description', 'SELECT');
  ASSERT NOT has_column_privilege('public.facilities', 'owner_id', 'SELECT');
  ASSERT NOT has_any_column_privilege('public.profiles', 'SELECT');
  ASSERT NOT has_any_column_privilege('public.reviews', 'SELECT');
  ASSERT NOT has_any_column_privilege('public.facility_blocked_slots', 'SELECT');
  ASSERT NOT has_function_privilege('public.get_match_tier3_details(uuid)', 'EXECUTE');
  ASSERT NOT has_function_privilege('public.get_match_participation_summary(uuid)', 'EXECUTE');
  ASSERT NOT has_function_privilege('public.admin_apply_operation(text,uuid,text,text)', 'EXECUTE');
  ASSERT NOT has_schema_privilege('app_private', 'USAGE');
  ASSERT (SELECT count(*) FROM public.list_public_players() WHERE username LIKE 'qa_phase1_actor_%') = 4;
END;
$$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-000000000003', true);
DO $$
DECLARE slot_id uuid;
BEGIN
  ASSERT (SELECT count(*) FROM public.list_own_published_slot_facilities()) = 1;
  ASSERT NOT EXISTS (SELECT id FROM public.facilities WHERE slug = 'qa-phase1-pending');
  slot_id := public.save_published_slot('a1000000-0000-4000-8000-000000000001',
    (now() + interval '2 days') AT TIME ZONE 'Asia/Dhaka', 60, 10000);
  PERFORM set_config('qa.phase1.slot', slot_id::text, true);
  ASSERT (SELECT facility_booking_slots->0->>'id' FROM public.list_own_published_slot_facilities()) = slot_id::text;
  BEGIN
    PERFORM public.save_published_slot('a1000000-0000-4000-8000-000000000002',
      (now() + interval '2 days') AT TIME ZONE 'Asia/Dhaka', 60, 10000);
    RAISE EXCEPTION 'Cross-owner publication was accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  ASSERT NOT has_any_column_privilege('public.facility_booking_slots', 'INSERT');
  ASSERT NOT EXISTS (SELECT id FROM public.contact_requests WHERE sender_email = 'qa-phase1@example.test');
END;
$$;

SELECT set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-000000000001', true);
DO $$
DECLARE reservation jsonb;
BEGIN
  ASSERT (SELECT count(id) FROM public.profiles) = 1;
  UPDATE public.profiles SET display_name = 'Updated synthetic name' WHERE id = auth.uid();
  ASSERT FOUND;
  ASSERT NOT has_column_privilege('public.profiles', 'private_phone', 'SELECT');
  ASSERT NOT has_column_privilege('public.profiles', 'role_key', 'UPDATE');
  ASSERT NOT has_column_privilege('public.profiles', 'account_status', 'UPDATE');
  ASSERT NOT has_column_privilege('public.bookings', 'payment_reference', 'SELECT');
  ASSERT NOT has_column_privilege('public.bookings', 'booked_price_paisa', 'UPDATE');
  ASSERT NOT has_function_privilege('public.reserve_published_slot(uuid,text)', 'EXECUTE');
  ASSERT (SELECT exact_venue_details FROM public.get_match_tier3_details('a4000000-0000-4000-8000-000000000002'))
    = 'Synthetic legacy venue';
  reservation := public.reserve_published_slot_summary(current_setting('qa.phase1.slot')::uuid, 'Synthetic notes');
  ASSERT (SELECT array_agg(key ORDER BY key) FROM jsonb_object_keys(reservation) key) = ARRAY['id', 'status'];
  ASSERT reservation->>'status' = 'Pending';
  PERFORM set_config('qa.phase1.booking', reservation->>'id', true);
  BEGIN
    PERFORM public.admin_apply_operation('facility_status', 'a1000000-0000-4000-8000-000000000002', 'active');
    RAISE EXCEPTION 'Player command was accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$$;

SELECT set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-000000000004', true);
DO $$
BEGIN
  ASSERT (SELECT count(*) FROM public.list_own_published_slot_facilities()) = 1;
  ASSERT EXISTS (SELECT id FROM public.facilities WHERE slug = 'qa-phase1-pending');
  UPDATE public.bookings SET status = 'Rejected' WHERE id = current_setting('qa.phase1.booking')::uuid;
  ASSERT NOT FOUND;
END;
$$;
SELECT set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-000000000003', true);
DO $$
BEGIN
  UPDATE public.bookings SET status = 'Confirmed' WHERE id = current_setting('qa.phase1.booking')::uuid;
  ASSERT FOUND;
END;
$$;

SELECT set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-000000000002', true);
DO $$
BEGIN
  ASSERT NOT EXISTS (SELECT id FROM public.bookings WHERE id = current_setting('qa.phase1.booking')::uuid);
  UPDATE public.bookings SET status = 'Cancelled' WHERE id = current_setting('qa.phase1.booking')::uuid;
  ASSERT NOT FOUND;
  ASSERT (SELECT exact_venue_details FROM public.get_match_tier3_details('a4000000-0000-4000-8000-000000000001'))
    = 'Synthetic private venue';
  ASSERT NOT EXISTS (SELECT * FROM public.get_match_participation_summary('a4000000-0000-4000-8000-000000000003'));
  ASSERT (SELECT viewer_participant_status IS NULL FROM public.get_match_participation_summary('a4000000-0000-4000-8000-000000000002'));
  BEGIN
    PERFORM public.save_published_slot('a1000000-0000-4000-8000-000000000001',
      (now() + interval '2 days') AT TIME ZONE 'Asia/Dhaka', 60, 10000);
    RAISE EXCEPTION 'Wrong-role publication was accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$$;

DO $$
DECLARE actor integer;
DECLARE venue uuid := 'a4000000-0000-4000-8000-000000000001';
BEGIN
  FOREACH actor IN ARRAY ARRAY[3, 5, 6, 7, 8, 9] LOOP
    PERFORM set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-00000000000' || actor, true);
    IF actor IN (5, 6) THEN
      ASSERT NOT EXISTS (SELECT id FROM public.profiles);
      ASSERT NOT EXISTS (SELECT * FROM public.get_match_participation_summary(venue));
      BEGIN
        PERFORM public.reserve_published_slot_summary(current_setting('qa.phase1.slot')::uuid);
        RAISE EXCEPTION 'Inactive reservation was accepted';
      EXCEPTION WHEN insufficient_privilege THEN NULL;
      END;
    ELSIF actor IN (7, 8) THEN
      ASSERT (SELECT viewer_participant_status FROM public.get_match_participation_summary(venue))
        = CASE actor WHEN 7 THEN 'Invited' ELSE 'Joined' END;
    END IF;
    BEGIN
      PERFORM public.get_match_tier3_details(venue);
      RAISE EXCEPTION 'Exact venue was disclosed to actor %', actor;
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
  END LOOP;
END;
$$;

-- The last actor in the loop is the synthetic Super Admin.
DO $$
BEGIN
  ASSERT EXISTS (SELECT id FROM public.contact_requests WHERE sender_email = 'qa-phase1@example.test');
  ASSERT NOT has_column_privilege('public.profiles', 'private_phone', 'SELECT');
  ASSERT NOT has_any_column_privilege('public.match_private_details', 'SELECT');
  ASSERT NOT has_any_column_privilege('public.audit_logs', 'INSERT');
  ASSERT NOT has_any_column_privilege('public.audit_logs', 'UPDATE');
  ASSERT NOT has_table_privilege('public.audit_logs', 'DELETE');
  ASSERT NOT has_any_column_privilege('public.misconduct_reports', 'INSERT');
  ASSERT NOT has_any_column_privilege('public.promotions_events', 'UPDATE');
  BEGIN
    PERFORM public.admin_apply_operation('facility_status', 'a1000000-0000-4000-8000-000000000002', 'active', 'Synthetic rollback marker');
    RAISE EXCEPTION 'Expected audit failure';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  ASSERT (SELECT verification_status FROM public.facilities WHERE slug = 'qa-phase1-pending') = 'pending_verification';
  ASSERT NOT EXISTS (SELECT id FROM public.audit_logs);
  BEGIN
    PERFORM public.admin_apply_operation('promotion_status', 'a6000000-0000-4000-8000-000000000002', 'Active');
    RAISE EXCEPTION 'Mismatched promotion was approved';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  PERFORM public.admin_apply_operation('facility_status', 'a1000000-0000-4000-8000-000000000002', 'active', ' Synthetic approval ');
  PERFORM public.admin_apply_operation('report_decision', 'a5000000-0000-4000-8000-000000000001', 'Resolved');
  PERFORM public.admin_apply_operation('promotion_status', 'a6000000-0000-4000-8000-000000000001', 'Active');
  PERFORM public.admin_apply_operation('account_status', 'a0000000-0000-4000-8000-000000000002', 'suspended');
  ASSERT (SELECT count(id) FROM public.audit_logs WHERE actor_id = auth.uid() AND actor_role = 'super_admin') = 4;
  ASSERT (SELECT target_entity_type = 'facility' AND reason = 'Synthetic approval'
    AND metadata = '{"previous_state":"pending_verification","new_state":"active"}'::jsonb
    FROM public.audit_logs WHERE action = 'facility_status');
END;
$$;

RESET ROLE;
DO $$
BEGIN
  ASSERT (SELECT assigned_admin_id = auth.uid() AND resolved_at IS NOT NULL AND status = 'Resolved'
    FROM public.misconduct_reports WHERE id = 'a5000000-0000-4000-8000-000000000001');
  ASSERT (SELECT status FROM public.promotions_events WHERE id = 'a6000000-0000-4000-8000-000000000001') = 'Active';
END;
$$;
SELECT set_config('request.jwt.claim.sub', '', true);
UPDATE public.profiles SET account_status = 'suspended' WHERE username = 'qa_phase1_admin';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-000000000009', true);
DO $$
BEGIN
  ASSERT NOT EXISTS (SELECT id FROM public.audit_logs);
  BEGIN
    PERFORM public.admin_apply_operation('facility_status', 'a1000000-0000-4000-8000-000000000001', 'suspended');
    RAISE EXCEPTION 'Suspended administrator command was accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$$;

ROLLBACK;
