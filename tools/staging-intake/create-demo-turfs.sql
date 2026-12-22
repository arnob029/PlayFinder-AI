-- PlayFinder AI — two clearly labelled DEMO turf facilities with published demonstration slots (DATA OPERATION, not a migration).
-- Owner-approved for the STAGING project only. Insert-only and safe to re-run: existing rows are never updated or deleted,
-- the 20 real-business facilities are not touched, and no bookings or payments are created.
--
-- Demo facilities (synthetic, not real businesses): Demo Turf — Bashundhara, Demo Turf — Tejgaon.
-- Configuration: booking_mode 'instant'; one 60-minute slot config at 120000 paisa (BDT 1,200 — a demonstration price);
-- hourly slots 16:00–22:00 Asia/Dhaka for the next 14 days (84 per facility, 168 in total).
BEGIN;

DO $$
DECLARE
  v_tag      text := 'demo-turf-';
  d          record;
  f          uuid;
  cfg        uuid;
  day_offset integer;
  hr         integer;
  v_start    timestamptz;
  v_note     text := 'DEMO FACILITY — not a real business. Created for the PlayFinder AI university project to demonstrate booking; '
                     || 'payments are simulated and no money is taken. / ডেমো সুবিধা — এটি কোনো বাস্তব ব্যবসা নয়। '
                     || 'PlayFinder AI প্রকল্পে বুকিং প্রদর্শনের জন্য তৈরি; পেমেন্ট সিমুলেটেড, কোনো টাকা নেওয়া হয় না।';
BEGIN
  -- Safety gates: right database state, 20 real facilities present, football exists.
  IF current_user <> 'postgres' OR NOT EXISTS (SELECT 1 FROM supabase_migrations.schema_migrations WHERE version = '030') THEN
    RAISE EXCEPTION 'Migration 030 and the postgres role are required; nothing was changed.';
  END IF;
  IF (SELECT count(*) FROM public.facilities WHERE slug NOT LIKE v_tag || '%') <> 20 THEN
    RAISE EXCEPTION 'Expected exactly the 20 original facilities; nothing was changed.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.sports WHERE slug = 'football') THEN
    RAISE EXCEPTION 'Sport football is missing; nothing was changed.';
  END IF;

  FOR d IN SELECT * FROM (VALUES
    ('demo-turf-bashundhara', 'Demo Turf — Bashundhara', 'Bashundhara', 'Demo location, Bashundhara, Dhaka (not a real venue)'),
    ('demo-turf-tejgaon',     'Demo Turf — Tejgaon',     'Tejgaon',     'Demo location, Tejgaon, Dhaka (not a real venue)')
  ) AS t(slug, name, area, address) LOOP
    INSERT INTO public.facilities (slug, name, description, facility_type, ground_type, verification_status, booking_mode,
                                   division, district, area, display_address)
    VALUES (d.slug, d.name, v_note, 'commercial_turf', 'outdoor_turf', 'active', 'instant', 'Dhaka', 'Dhaka', d.area, d.address)
    ON CONFLICT (slug) DO NOTHING;
    SELECT id INTO f FROM public.facilities WHERE slug = d.slug;

    INSERT INTO public.facility_sports (facility_id, sport_id)
      SELECT f, s.id FROM public.sports s WHERE s.slug = 'football'
      ON CONFLICT DO NOTHING;

    SELECT id INTO cfg FROM public.facility_slot_configs
      WHERE facility_id = f AND duration_min = 60 AND price_paisa = 120000 AND is_active LIMIT 1;
    IF cfg IS NULL THEN
      INSERT INTO public.facility_slot_configs (facility_id, duration_min, price_paisa) VALUES (f, 60, 120000) RETURNING id INTO cfg;
    END IF;

    FOR day_offset IN 1..14 LOOP
      FOR hr IN 16..21 LOOP
        v_start := (((now() AT TIME ZONE 'Asia/Dhaka')::date + day_offset) + make_interval(hours => hr)) AT TIME ZONE 'Asia/Dhaka';
        INSERT INTO public.facility_booking_slots (facility_id, config_id, duration_min, starts_at, ends_at)
        VALUES (f, cfg, 60, v_start, v_start + interval '60 minutes')
        ON CONFLICT (facility_id, starts_at, duration_min) DO NOTHING;
      END LOOP;
    END LOOP;
  END LOOP;
END
$$;

COMMIT;
