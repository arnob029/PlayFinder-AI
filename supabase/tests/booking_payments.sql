-- Disposable-database rehearsal for migration 030. Self-contained: it creates its own synthetic owner, players,
-- facilities and slots, and rolls everything back.
BEGIN;
SET LOCAL plpgsql.check_asserts = on;
INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data) VALUES
  ('ac300000-0000-4000-8000-000000000001','synthetic-payment-owner@example.test',now(),'{"registration_role":"owner","display_name":"Synthetic Payment Owner","account_name":"Synthetic Payment Venue"}'),
  ('ac300000-0000-4000-8000-000000000002','synthetic-payment-a@example.test',now(),'{"registration_role":"player","display_name":"Synthetic Payment A","account_name":"qa_payment_030_a"}'),
  ('ac300000-0000-4000-8000-000000000003','synthetic-payment-b@example.test',now(),'{"registration_role":"player","display_name":"Synthetic Payment B","account_name":"qa_payment_030_b"}');
INSERT INTO public.facilities (id, owner_id, slug, name, facility_type, verification_status, division, district, area, display_address, booking_mode)
VALUES ('ac300000-0000-4000-8000-000000000004','ac300000-0000-4000-8000-000000000001','qa-payment-030-instant','Synthetic Instant Facility','commercial_turf','active','Synthetic','Synthetic','Synthetic','Synthetic Road 1','instant'),
       ('ac300000-0000-4000-8000-000000000005','ac300000-0000-4000-8000-000000000001','qa-payment-030-request','Synthetic Request Facility','commercial_turf','active','Synthetic','Synthetic','Synthetic','Synthetic Road 2','request');
CREATE TEMP TABLE results(name text, ok boolean, detail text);
GRANT ALL ON results TO PUBLIC;
CREATE FUNCTION pg_temp.as_user(uid uuid) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', uid::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
END $$;
CREATE FUNCTION pg_temp.rec(n text, ok boolean, d text DEFAULT '') RETURNS void LANGUAGE sql AS $$ INSERT INTO pg_temp.results VALUES (n, coalesce(ok, false), d) $$;

-- Slots: owner publishes more slots (instant facility 1 twice, request facility 2 once).
SELECT pg_temp.as_user('ac300000-0000-4000-8000-000000000001');
SET LOCAL ROLE authenticated;
SELECT public.save_published_slot('ac300000-0000-4000-8000-000000000004', (now() AT TIME ZONE 'Asia/Dhaka')::date + 2 + time '18:00', 60, 120000);
SELECT public.save_published_slot('ac300000-0000-4000-8000-000000000004', (now() AT TIME ZONE 'Asia/Dhaka')::date + 2 + time '19:00', 60, 120000);
SELECT public.save_published_slot('ac300000-0000-4000-8000-000000000004', (now() AT TIME ZONE 'Asia/Dhaka')::date + 3 + time '17:00', 90, 150000);
SELECT public.save_published_slot('ac300000-0000-4000-8000-000000000004', (now() AT TIME ZONE 'Asia/Dhaka')::date + 5 + time '10:00', 60, 50000);
SELECT public.save_published_slot('ac300000-0000-4000-8000-000000000005', (now() AT TIME ZONE 'Asia/Dhaka')::date + 2 + time '18:00', 60, 90000);
RESET ROLE;

DO $$
DECLARE viewer uuid := 'ac300000-0000-4000-8000-000000000002'; other uuid := 'ac300000-0000-4000-8000-000000000003';
DECLARE owner uuid := 'ac300000-0000-4000-8000-000000000001';
DECLARE d1 date; s90 uuid; s1 uuid; s1b uuid; s2 uuid; s3 uuid; r jsonb; b uuid; p uuid; out text; msg text; n int; ref text;
BEGIN
  SELECT id INTO s1 FROM public.facility_booking_slots WHERE facility_id='ac300000-0000-4000-8000-000000000004' AND duration_min=60 ORDER BY starts_at LIMIT 1;
  SELECT id INTO s1b FROM public.facility_booking_slots WHERE facility_id='ac300000-0000-4000-8000-000000000004' AND duration_min=60 ORDER BY starts_at OFFSET 1 LIMIT 1;
  SELECT id INTO s2 FROM public.facility_booking_slots WHERE facility_id='ac300000-0000-4000-8000-000000000005' LIMIT 1;
  SELECT id INTO s3 FROM public.facility_booking_slots WHERE facility_id='ac300000-0000-4000-8000-000000000004' AND starts_at > now()+interval '4 days' LIMIT 1;
  SELECT id INTO s90 FROM public.facility_booking_slots WHERE facility_id='ac300000-0000-4000-8000-000000000004' AND duration_min=90 LIMIT 1;
  SELECT (starts_at AT TIME ZONE 'Asia/Dhaka')::date INTO d1 FROM public.facility_booking_slots WHERE id = s1;
  PERFORM pg_temp.rec('fixture: slots exist', s1 IS NOT NULL AND s1b IS NOT NULL AND s2 IS NOT NULL AND s3 IS NOT NULL);

  -- Viewer books slot 1 (instant) through a demo payment.
  PERFORM pg_temp.as_user(viewer); SET LOCAL ROLE authenticated;
  r := public.create_booking_payment(s1, 'note', 'demo_simulated', 'bkash');
  b := (r->>'booking_id')::uuid; p := (r->>'payment_id')::uuid;
  RESET ROLE;
  PERFORM pg_temp.rec('create: booking is Pending with payment pending, not Confirmed',
    (SELECT status='Pending' AND payment_status='pending' AND booked_price_paisa=120000 FROM public.bookings WHERE id=b));
  PERFORM pg_temp.rec('create: payment row stores provider, method, amount and reference',
    (SELECT provider='demo_simulated' AND method='bkash' AND amount_paisa=120000 AND reference ~ '^PF[0-9A-F]{12}$' AND status='pending' FROM public.booking_payments WHERE id=p));

  -- Direct reservation and direct status writes are refused.
  SET LOCAL ROLE authenticated; PERFORM pg_temp.as_user(viewer);
  BEGIN PERFORM public.reserve_published_slot(s1b, NULL); PERFORM pg_temp.rec('direct reserve_published_slot is no longer callable', false);
  EXCEPTION WHEN insufficient_privilege THEN PERFORM pg_temp.rec('direct reserve_published_slot is no longer callable', true); END;
  BEGIN UPDATE public.bookings SET payment_status='successful' WHERE id=b; GET DIAGNOSTICS n = ROW_COUNT; PERFORM pg_temp.rec('player cannot set payment_status directly', false, n::text);
  EXCEPTION WHEN OTHERS THEN PERFORM pg_temp.rec('player cannot set payment_status directly', true); END;
  BEGIN UPDATE public.bookings SET status='Confirmed' WHERE id=b; GET DIAGNOSTICS n = ROW_COUNT; PERFORM pg_temp.rec('player cannot confirm an unpaid booking', n = 0 OR (SELECT status FROM public.bookings WHERE id=b) <> 'Confirmed', n::text);
  EXCEPTION WHEN OTHERS THEN PERFORM pg_temp.rec('player cannot confirm an unpaid booking', true); END;
  BEGIN INSERT INTO public.booking_payments(booking_id, player_id, reference, provider, method, amount_paisa) VALUES (b, viewer, 'PF000000000000', 'demo_simulated', 'card', 1);
    PERFORM pg_temp.rec('player cannot insert payment rows', false);
  EXCEPTION WHEN insufficient_privilege THEN PERFORM pg_temp.rec('player cannot insert payment rows', true); END;
  RESET ROLE;

  -- Another player cannot read or settle it.
  PERFORM pg_temp.as_user(other); SET LOCAL ROLE authenticated;
  PERFORM pg_temp.rec('other player cannot read the booking payment', public.get_my_booking_payment(b) IS NULL);
  SELECT count(*) INTO n FROM public.booking_payments; PERFORM pg_temp.rec('RLS hides other players payments', n = 0, n::text);
  BEGIN PERFORM public.simulate_my_booking_payment(p, 'successful'); PERFORM pg_temp.rec('other player cannot simulate someone else''s payment', false);
  EXCEPTION WHEN insufficient_privilege THEN PERFORM pg_temp.rec('other player cannot simulate someone else''s payment', true); END;
  BEGIN PERFORM public.start_booking_payment(b, 'demo_simulated', 'card'); PERFORM pg_temp.rec('other player cannot restart payment', false);
  EXCEPTION WHEN insufficient_privilege THEN PERFORM pg_temp.rec('other player cannot restart payment', true); END;
  RESET ROLE;

  -- Slot is held only for the viewer; the other player sees it free.
  PERFORM pg_temp.as_user(other); SET LOCAL ROLE authenticated;
  PERFORM pg_temp.rec('another player still sees the held slot as available',
    (SELECT slot_status FROM public.list_bookable_slots('ac300000-0000-4000-8000-000000000004', d1, 60) WHERE slot_id=s1) = 'available');
  RESET ROLE;

  -- Unpaid: invitation context refused.
  PERFORM pg_temp.as_user(viewer); SET LOCAL ROLE authenticated;
  PERFORM pg_temp.rec('invitation context refused for an unpaid booking', public.get_my_booking_invitation_context(b) IS NULL);
  -- Failed payment keeps booking unconfirmed; retry works.
  out := public.simulate_my_booking_payment(p, 'failed');
  RESET ROLE;
  PERFORM pg_temp.rec('simulated failure: payment failed, booking Pending/failed', out='failed' AND (SELECT status='Pending' AND payment_status='failed' FROM public.bookings WHERE id=b));
  SET LOCAL ROLE authenticated; PERFORM pg_temp.as_user(viewer);
  BEGIN UPDATE public.bookings SET status='Confirmed' WHERE id=b; EXCEPTION WHEN OTHERS THEN NULL; END;
  RESET ROLE;
  PERFORM pg_temp.rec('failed payment never confirms the booking', (SELECT status='Pending' FROM public.bookings WHERE id=b));
  SET LOCAL ROLE authenticated; PERFORM pg_temp.as_user(viewer);
  r := public.start_booking_payment(b, 'demo_simulated', 'nagad'); p := (r->>'payment_id')::uuid;
  out := public.simulate_my_booking_payment(p, 'cancelled');
  RESET ROLE;
  PERFORM pg_temp.rec('simulated cancel: payment cancelled, booking not confirmed', out='cancelled' AND (SELECT status='Pending' AND payment_status='cancelled' FROM public.bookings WHERE id=b));
  SET LOCAL ROLE authenticated; PERFORM pg_temp.as_user(viewer);
  r := public.start_booking_payment(b, 'demo_simulated', 'rocket'); p := (r->>'payment_id')::uuid;
  out := public.simulate_my_booking_payment(p, 'successful');
  PERFORM pg_temp.rec('simulated success returns successful', out='successful');
  PERFORM pg_temp.rec('repeat simulated success is idempotent', public.simulate_my_booking_payment(p, 'successful') = 'already');
  PERFORM pg_temp.rec('a later failed outcome cannot undo a successful payment', public.simulate_my_booking_payment(p, 'failed') = 'already');
  PERFORM pg_temp.rec('invitation context available once Confirmed', public.get_my_booking_invitation_context(b)->>'facility_name' IS NOT NULL);
  RESET ROLE;
  PERFORM pg_temp.rec('paid instant booking is Confirmed with successful payment and paid_at',
    (SELECT bk.status='Confirmed' AND bk.payment_status='successful' AND bk.payment_provider='demo_simulated' AND pay.status='successful' AND pay.paid_at IS NOT NULL AND pay.method='rocket'
     FROM public.bookings bk JOIN public.booking_payments pay ON pay.booking_id=bk.id WHERE pay.id=p));
  PERFORM pg_temp.rec('three payment attempts are linked to the one booking', (SELECT count(*) FROM public.booking_payments WHERE booking_id=b) = 3);

  -- Overlap: viewer already booked this time; same slot unavailable, and slot 1 is Confirmed for everybody.
  SET LOCAL ROLE authenticated; PERFORM pg_temp.as_user(other);
  BEGIN PERFORM public.create_booking_payment(s1, '', 'demo_simulated', 'card'); PERFORM pg_temp.rec('confirmed slot cannot be booked again', false);
  EXCEPTION WHEN SQLSTATE 'P0001' THEN PERFORM pg_temp.rec('confirmed slot cannot be booked again', true); END;
  RESET ROLE;
  SET LOCAL ROLE authenticated; PERFORM pg_temp.as_user(viewer);
  BEGIN PERFORM public.create_booking_payment(s1, '', 'demo_simulated', 'card'); PERFORM pg_temp.rec('same player cannot book the same slot twice', false);
  EXCEPTION WHEN SQLSTATE 'P0001' THEN PERFORM pg_temp.rec('same player cannot book the same slot twice', true); END;
  -- Overlap across facilities: viewer's slot1 and facility 2 slot (different time) -> make facility-2 booking at the same time impossible to seed; check invalid option instead.
  BEGIN PERFORM public.create_booking_payment(s1b, '', 'paypal', 'card'); PERFORM pg_temp.rec('unknown provider is refused', false);
  EXCEPTION WHEN SQLSTATE '22023' THEN PERFORM pg_temp.rec('unknown provider is refused', true); END;
  RESET ROLE;

  -- Request-mode facility: paid but still Pending (owner approval), owner can then confirm; unpaid cannot be confirmed.
  SET LOCAL ROLE authenticated; PERFORM pg_temp.as_user(other);
  r := public.create_booking_payment(s2, '', 'demo_simulated', 'card'); b := (r->>'booking_id')::uuid; p := (r->>'payment_id')::uuid;
  RESET ROLE;
  SET LOCAL ROLE authenticated; PERFORM pg_temp.as_user(owner);
  BEGIN UPDATE public.bookings SET status='Confirmed' WHERE id=b; PERFORM pg_temp.rec('owner cannot confirm an unpaid booking', false);
  EXCEPTION WHEN OTHERS THEN PERFORM pg_temp.rec('owner cannot confirm an unpaid booking', true); END;
  RESET ROLE;
  SET LOCAL ROLE authenticated; PERFORM pg_temp.as_user(other);
  out := public.simulate_my_booking_payment(p, 'successful');
  RESET ROLE;
  PERFORM pg_temp.rec('request-mode paid booking stays Pending awaiting the owner', out='successful' AND (SELECT status='Pending' AND payment_status='successful' FROM public.bookings WHERE id=b));
  SET LOCAL ROLE authenticated; PERFORM pg_temp.as_user(other);
  PERFORM pg_temp.rec('invitation context refused until the owner confirms', public.get_my_booking_invitation_context(b) IS NULL);
  RESET ROLE;
  SET LOCAL ROLE authenticated; PERFORM pg_temp.as_user(owner);
  UPDATE public.bookings SET status='Confirmed' WHERE id=b; GET DIAGNOSTICS n = ROW_COUNT;
  RESET ROLE;
  PERFORM pg_temp.rec('owner can confirm a paid request-mode booking', n=1 AND (SELECT status='Confirmed' FROM public.bookings WHERE id=b));

  -- Gateway functions: service_role only; amount and txn checks; idempotency.
  SET LOCAL ROLE authenticated; PERFORM pg_temp.as_user(viewer);
  r := public.create_booking_payment(s3, '', 'shurjopay_sandbox', 'gateway'); b := (r->>'booking_id')::uuid; p := (r->>'payment_id')::uuid;
  BEGIN PERFORM public.finalize_gateway_payment(p, 'sp1', 50000, 'successful', '1000'); PERFORM pg_temp.rec('authenticated cannot finalize a gateway payment', false);
  EXCEPTION WHEN insufficient_privilege THEN PERFORM pg_temp.rec('authenticated cannot finalize a gateway payment', true); END;
  BEGIN PERFORM public.simulate_my_booking_payment(p, 'successful'); PERFORM pg_temp.rec('simulation cannot settle a gateway payment', false);
  EXCEPTION WHEN insufficient_privilege THEN PERFORM pg_temp.rec('simulation cannot settle a gateway payment', true); END;
  RESET ROLE;
  SET LOCAL ROLE service_role;
  PERFORM pg_temp.rec('record initiation stores the provider order', public.record_gateway_initiation(p, 'spORDER1'));
  PERFORM pg_temp.rec('initiation is recorded once', NOT public.record_gateway_initiation(p, 'spOTHER'));
  PERFORM pg_temp.rec('amount mismatch changes nothing', public.finalize_gateway_payment(p, 'spORDER1', 49999, 'successful', '1000') = 'mismatch');
  PERFORM pg_temp.rec('provider order mismatch changes nothing', public.finalize_gateway_payment(p, 'spWRONG', 50000, 'successful', '1000') = 'mismatch');
  RESET ROLE;
  PERFORM pg_temp.rec('mismatches left the booking unconfirmed', (SELECT status='Pending' AND payment_status='pending' FROM public.bookings WHERE id=b));
  SET LOCAL ROLE service_role;
  PERFORM pg_temp.rec('verified success confirms', public.finalize_gateway_payment(p, 'spORDER1', 50000, 'successful', '1000') = 'successful');
  PERFORM pg_temp.rec('repeated callback is idempotent', public.finalize_gateway_payment(p, 'spORDER1', 50000, 'successful', '1000') = 'already');
  PERFORM pg_temp.rec('late failure cannot undo success', public.finalize_gateway_payment(p, 'spORDER1', 50000, 'failed', '1001') = 'already');
  RESET ROLE;
  PERFORM pg_temp.rec('gateway success: booking Confirmed, one successful payment', (SELECT status='Confirmed' AND payment_status='successful' FROM public.bookings WHERE id=b) AND (SELECT count(*) FROM public.booking_payments WHERE booking_id=b AND status='successful')=1);
  PERFORM pg_temp.rec('provider order id is unique per provider', (SELECT count(*) FROM public.booking_payments WHERE provider_txn_id='spORDER1')=1);

  -- Slot lost: two players hold the same slot; one pays first; the other's later verified payment cannot confirm.
  SET LOCAL ROLE authenticated; PERFORM pg_temp.as_user(viewer);
  r := public.create_booking_payment(s1b, '', 'shurjopay_sandbox', 'gateway'); b := (r->>'booking_id')::uuid; p := (r->>'payment_id')::uuid;
  RESET ROLE;
  SET LOCAL ROLE authenticated; PERFORM pg_temp.as_user(other);
  r := public.create_booking_payment(s1b, '', 'demo_simulated', 'card');
  out := public.simulate_my_booking_payment((r->>'payment_id')::uuid, 'successful');
  RESET ROLE;
  SET LOCAL ROLE service_role;
  PERFORM public.record_gateway_initiation(p, 'spORDER2');
  out := public.finalize_gateway_payment(p, 'spORDER2', 120000, 'successful', '1000'); PERFORM pg_temp.rec('slot taken by an earlier payer: later verified payment is slot_lost', out = 'slot_lost', out);
  RESET ROLE;
  PERFORM pg_temp.rec('slot_lost: booking Cancelled, payment recorded successful with reason',
    (SELECT bk.status='Cancelled' AND pay.status='successful' AND pay.failure_reason='slot_taken' FROM public.bookings bk JOIN public.booking_payments pay ON pay.booking_id=bk.id WHERE bk.id=b));

  -- Expiry of an unpaid booking.
  SET LOCAL ROLE authenticated; PERFORM pg_temp.as_user(other);
  r := public.create_booking_payment(s90, '', 'demo_simulated', 'card');
  b := (r->>'booking_id')::uuid; RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', '', true); PERFORM set_config('request.jwt.claims', '', true);
  UPDATE public.bookings SET created_at = now() - interval '45 minutes' WHERE id=b;
  SET LOCAL ROLE authenticated; PERFORM pg_temp.as_user(other);
  PERFORM public.get_my_booking_payment(b);
  RESET ROLE;
  PERFORM pg_temp.rec('unpaid booking expires after 30 minutes and its payment is cancelled',
    (SELECT bk.status='Expired' AND bk.payment_status='cancelled' AND pay.status='cancelled' FROM public.bookings bk JOIN public.booking_payments pay ON pay.booking_id=bk.id WHERE bk.id=b));
END $$;

SELECT CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END || ' ' || name || CASE WHEN ok THEN '' ELSE ' -- ' || detail END FROM pg_temp.results;
SELECT count(*) FILTER (WHERE ok) || ' passed, ' || count(*) FILTER (WHERE NOT ok) || ' failed' FROM pg_temp.results;
DO $$ BEGIN ASSERT NOT EXISTS (SELECT 1 FROM pg_temp.results WHERE NOT ok), 'booking payment assertions failed'; END $$;
ROLLBACK;
