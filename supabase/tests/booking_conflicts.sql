-- SYNTHETIC_MOCK_DATA_ONLY. Run on the isolated disposable 001–012 database.
BEGIN;
SET LOCAL plpgsql.check_asserts = on;

DO $$
BEGIN
    ASSERT host(inet_server_addr()) = '127.0.0.1' AND current_user = 'postgres';
    ASSERT (SELECT array_agg(version ORDER BY version COLLATE "C") FROM supabase_migrations.schema_migrations)
        = ARRAY['001','002','003','004','005','006','007','008','009','010','011','012'];
END;
$$;

INSERT INTO auth.users (id, raw_user_meta_data) VALUES
    ('ac120000-0000-4000-8000-000000000001','{"registration_role":"owner","display_name":"Synthetic Booking Owner","account_name":"Synthetic Booking Venue"}'),
    ('ac120000-0000-4000-8000-000000000002','{"registration_role":"player","display_name":"Synthetic Booking A","account_name":"qa_booking_012_a"}'),
    ('ac120000-0000-4000-8000-000000000003','{"registration_role":"player","display_name":"Synthetic Booking B","account_name":"qa_booking_012_b"}');
INSERT INTO public.facilities (id, owner_id, slug, name, facility_type, verification_status, division, district, area, display_address)
VALUES ('ac120000-0000-4000-8000-000000000004','ac120000-0000-4000-8000-000000000001',
    'qa-booking-012','Synthetic Booking Facility','commercial_turf','active','Synthetic','Synthetic','Synthetic','Synthetic');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','ac120000-0000-4000-8000-000000000001',true);
SELECT set_config('qa.booking_slot', public.save_published_slot('ac120000-0000-4000-8000-000000000004',
    (now() AT TIME ZONE 'Asia/Dhaka') + interval '2 days', 60, 12000)::text, true);
DO $$
BEGIN
    BEGIN
        PERFORM public.reserve_published_slot_summary(current_setting('qa.booking_slot')::uuid);
        RAISE EXCEPTION 'Owner could reserve a Player slot';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END;
$$;
SELECT set_config('request.jwt.claim.sub','ac120000-0000-4000-8000-000000000002',true);
SELECT set_config('qa.booking_a', public.reserve_published_slot_summary(current_setting('qa.booking_slot')::uuid)->>'id', true);
DO $$
DECLARE
    denied boolean := false;
BEGIN
    BEGIN
        PERFORM public.reserve_published_slot_summary(current_setting('qa.booking_slot')::uuid);
    EXCEPTION WHEN raise_exception THEN denied := true;
    END;
    ASSERT denied, 'Duplicate request for the same actor and time was allowed';
END;
$$;
SELECT set_config('request.jwt.claim.sub','ac120000-0000-4000-8000-000000000003',true);
SELECT set_config('qa.booking_b', public.reserve_published_slot_summary(current_setting('qa.booking_slot')::uuid)->>'id', true);
DO $$
BEGIN
    ASSERT NOT EXISTS (SELECT 1 FROM public.bookings WHERE id = current_setting('qa.booking_a')::uuid);
END;
$$;

SELECT set_config('request.jwt.claim.sub','ac120000-0000-4000-8000-000000000001',true);
DO $$
BEGIN
    UPDATE public.bookings SET status = 'Confirmed' WHERE id = current_setting('qa.booking_a')::uuid;
    ASSERT FOUND;
    BEGIN
        UPDATE public.bookings SET status = 'Confirmed' WHERE id = current_setting('qa.booking_b')::uuid;
        RAISE EXCEPTION 'Overlapping confirmations were allowed';
    EXCEPTION WHEN exclusion_violation THEN NULL;
    END;
    UPDATE public.bookings SET status = 'Rejected' WHERE id = current_setting('qa.booking_b')::uuid;
    ASSERT FOUND;
END;
$$;

SELECT set_config('request.jwt.claim.sub','ac120000-0000-4000-8000-000000000002',true);
DO $$
BEGIN
    ASSERT EXISTS (SELECT 1 FROM public.bookings WHERE id = current_setting('qa.booking_a')::uuid
        AND status = 'Confirmed' AND booked_price_paisa = 12000);
    UPDATE public.bookings SET status = 'Cancelled' WHERE id = current_setting('qa.booking_a')::uuid;
    ASSERT FOUND;
END;
$$;
SELECT set_config('request.jwt.claim.sub','ac120000-0000-4000-8000-000000000003',true);
DO $$
BEGIN
    ASSERT EXISTS (SELECT 1 FROM public.bookings WHERE id = current_setting('qa.booking_b')::uuid AND status = 'Rejected');
    RAISE NOTICE 'PASS: booking actor boundaries, duplicate request, overlap exclusion, rejection, and cancellation';
END;
$$;
ROLLBACK;
