-- Run after migrations on an isolated test database. All fixtures are synthetic.
BEGIN;

INSERT INTO auth.users (id, raw_user_meta_data) VALUES
  ('a0000000-0000-4000-8000-000000000001', '{"registration_role":"player","display_name":"Test Player","account_name":"qa_playfinder_player"}'),
  ('a0000000-0000-4000-8000-000000000002', '{"registration_role":"owner","display_name":"Test Owner","account_name":"Test Ground Business"}'),
  ('a0000000-0000-4000-8000-000000000003', '{}'),
  ('a0000000-0000-4000-8000-000000000004', '{"registration_role":"player","display_name":"Test Member","account_name":"qa_playfinder_member"}');

INSERT INTO public.profiles (id, username, display_name, role_key)
VALUES ('a0000000-0000-4000-8000-000000000003', 'qa_playfinder_admin', 'Test Admin', 'super_admin');

DO $$
BEGIN
  ASSERT (SELECT array_agg(role_key ORDER BY role_key) FROM public.roles) =
    ARRAY['owner', 'player', 'super_admin'];
  ASSERT (SELECT count(*) = 2 FROM public.player_profiles
    WHERE user_id IN ('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004'));
  ASSERT EXISTS (SELECT 1 FROM public.owners WHERE user_id = 'a0000000-0000-4000-8000-000000000002');
END;
$$;

INSERT INTO public.facilities (id, slug, name, owner_id, facility_type, verification_status,
  division, district, area, display_address)
VALUES
  ('a1000000-0000-4000-8000-000000000001', 'qa-active-ground', 'Test Active Ground',
    'a0000000-0000-4000-8000-000000000002', 'commercial_turf', 'active', 'Test', 'Test', 'Test', 'Test'),
  ('a1000000-0000-4000-8000-000000000002', 'qa-pending-ground', 'Test Pending Ground',
    'a0000000-0000-4000-8000-000000000002', 'commercial_turf', 'pending_verification', 'Test', 'Test', 'Test', 'Test');

INSERT INTO public.bookings (id, facility_id, player_id, starts_at, ends_at, duration_min, booking_mode, status, booked_price_paisa)
VALUES ('a2000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001',
  'a0000000-0000-4000-8000-000000000001', now() + interval '1 day', now() + interval '25 hours',
  60, 'request', 'Pending', 10000);

INSERT INTO public.facility_slot_configs (id, facility_id, duration_min, price_paisa)
VALUES ('a2500000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 60, 90000);

INSERT INTO public.sports (id, slug, name_en, name_bn)
VALUES ('a3000000-0000-4000-8000-000000000001', 'qa-test-sport', 'Test Sport', 'Test Sport');
INSERT INTO public.matches (id, organizer_id, sport_id, division, district, area, starts_at, ends_at, required_players, status)
VALUES ('a4000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
  'a3000000-0000-4000-8000-000000000001', 'Test', 'Test', 'Test',
  now() + interval '1 day', now() + interval '25 hours', 4, 'Open');
INSERT INTO public.match_private_details (match_id, booking_id, exact_venue_details)
VALUES ('a4000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001', 'Test venue');
INSERT INTO public.match_members (match_id, player_id, status)
VALUES ('a4000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004', 'Confirmed');

SET LOCAL ROLE anon;
SELECT public.submit_contact_request('Test Sender', 'qa-contact@example.test', 'guest', 'Test question.');
DO $$
BEGIN
  ASSERT EXISTS (SELECT 1 FROM public.facilities WHERE slug = 'qa-active-ground');
  ASSERT NOT EXISTS (SELECT 1 FROM public.facilities WHERE slug = 'qa-pending-ground');
  ASSERT EXISTS (SELECT 1 FROM public.facility_catalog WHERE slug = 'qa-active-ground');
  ASSERT NOT EXISTS (SELECT 1 FROM public.facility_catalog WHERE slug = 'qa-pending-ground');
  ASSERT NOT has_column_privilege('public.matches', 'booking_id', 'SELECT');
  ASSERT NOT has_column_privilege('public.matches', 'exact_venue_details', 'SELECT');
  ASSERT NOT has_function_privilege('public.get_match_tier3_details(uuid)', 'EXECUTE');
  ASSERT NOT has_table_privilege('public.contact_requests', 'SELECT');
END;
$$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-000000000002', true);
DO $$
BEGIN
  ASSERT public.current_user_role() = 'owner';
  ASSERT EXISTS (SELECT 1 FROM public.facilities WHERE slug = 'qa-pending-ground');
  ASSERT NOT EXISTS (SELECT 1 FROM public.match_private_details);
  ASSERT NOT EXISTS (SELECT 1 FROM public.contact_requests WHERE sender_email = 'qa-contact@example.test');
  INSERT INTO public.facility_booking_slots (id, facility_id, config_id, duration_min, starts_at, ends_at)
  VALUES ('a2600000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001',
    'a2500000-0000-4000-8000-000000000001', 60, now() + interval '2 days', now() + interval '49 hours');
  ASSERT public.save_published_slot('a1000000-0000-4000-8000-000000000001',
    (now() + interval '3 days') AT TIME ZONE 'Asia/Dhaka', 90, 110000) IS NOT NULL;
  BEGIN
    UPDATE public.facilities SET verification_status = 'active' WHERE slug = 'qa-pending-ground';
    RAISE EXCEPTION 'Facility verification should require Super Admin';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    UPDATE public.bookings SET status = 'Confirmed', booked_price_paisa = 10
    WHERE id = 'a2000000-0000-4000-8000-000000000001';
    RAISE EXCEPTION 'Booking snapshot should remain immutable';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  UPDATE public.bookings SET status = 'Confirmed'
  WHERE id = 'a2000000-0000-4000-8000-000000000001';
  ASSERT FOUND;
  BEGIN
    UPDATE public.bookings SET status = 'Cancelled', payment_status = 'paid'
    WHERE id = 'a2000000-0000-4000-8000-000000000001';
    RAISE EXCEPTION 'Booking decisions must not change payment state';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$$;

SELECT set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-000000000004', true);
DO $$
DECLARE reservation public.bookings;
BEGIN
  ASSERT public.current_user_role() = 'player';
  ASSERT NOT EXISTS (SELECT 1 FROM public.facilities WHERE slug = 'qa-pending-ground');
  ASSERT (SELECT exact_venue_details FROM public.get_match_tier3_details('a4000000-0000-4000-8000-000000000001')) = 'Test venue';
  ASSERT EXISTS (SELECT 1 FROM public.match_members WHERE player_id = auth.uid());
  ASSERT EXISTS (SELECT 1 FROM public.list_bookable_slots('a1000000-0000-4000-8000-000000000001',
    ((now() + interval '2 days') AT TIME ZONE 'Asia/Dhaka')::date, 60) WHERE slot_status = 'available');
  reservation := public.reserve_published_slot('a2600000-0000-4000-8000-000000000001');
  ASSERT reservation.player_id = auth.uid() AND reservation.status = 'Pending' AND reservation.booked_price_paisa = 90000;
  ASSERT EXISTS (SELECT 1 FROM public.list_bookable_slots('a1000000-0000-4000-8000-000000000001',
    ((now() + interval '2 days') AT TIME ZONE 'Asia/Dhaka')::date, 60) WHERE slot_status = 'booked');
  BEGIN
    UPDATE public.profiles SET role_key = 'super_admin' WHERE id = auth.uid();
    RAISE EXCEPTION 'Account role must be immutable';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$$;

SELECT set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-000000000003', true);
DO $$
BEGIN
  ASSERT public.current_user_role() = 'super_admin';
  ASSERT EXISTS (SELECT 1 FROM public.contact_requests WHERE sender_email = 'qa-contact@example.test');
  ASSERT NOT EXISTS (SELECT 1 FROM public.match_private_details);
  UPDATE public.facilities SET verification_status = 'active' WHERE slug = 'qa-pending-ground';
  ASSERT FOUND;
END;
$$;

ROLLBACK;
