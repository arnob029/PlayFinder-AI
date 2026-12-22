-- PlayFinder AI — publish bookable time slots for an owner-approved list of facilities (DATA OPERATION, not a migration).
--
-- NOT APPLIED ANYWHERE. Review the settings below, then run it once against the intended database inside this single
-- transaction (it refuses to run until `v_targets` is filled in). It uses only the existing schema:
--   facility_slot_configs (price per duration) and facility_booking_slots (the published time slots),
-- exactly the rows the Owner "save published slot" function would create. It does not create bookings or payments,
-- adds no facilities and does not touch any facility that is not listed.
--
-- What it changes for each listed facility:
--   1. facilities.booking_mode -> 'instant' (so a successful simulated payment confirms the booking; with the current
--      'request' mode and no Owner account nobody could ever confirm a paid booking). Set `v_instant` to false to keep it.
--   2. one active slot config (v_duration, v_price).
--   3. one slot per start hour in [v_first_hour, v_last_hour] for each of the next `v_days_ahead` days (Asia/Dhaka local time),
--      skipping slots that already exist, so the script is safe to re-run.
-- The prices below are DEMONSTRATION VALUES chosen by the project owner, not the facilities' real prices.
BEGIN;

DO $$
DECLARE
  -- >>> FILL IN (owner decision) <<<
  v_targets    text[]  := ARRAY[]::text[];   -- facility slugs, e.g. ARRAY['slug-one','slug-two']
  v_price      integer := NULL;              -- demonstration price per slot in paisa (BDT x 100), e.g. 120000 = BDT 1,200
  v_duration   integer := 60;
  v_first_hour integer := 16;                -- first slot starts 16:00 local
  v_last_hour  integer := 21;                -- last slot starts 21:00 local (ends 22:00)
  v_days_ahead integer := 14;
  v_instant    boolean := true;
  -- <<< end of settings >>>
  f record; cfg uuid; d integer; h integer; n_slots integer := 0; n_fac integer := 0; starts timestamptz;
BEGIN
  IF cardinality(v_targets) = 0 OR v_price IS NULL OR v_price < 0 THEN
    RAISE EXCEPTION 'Fill in v_targets and v_price first; nothing was changed.';
  END IF;
  IF (SELECT count(*) FROM public.facilities WHERE slug = ANY(v_targets)) <> cardinality(v_targets) THEN
    RAISE EXCEPTION 'A listed slug does not exist; nothing was changed.';
  END IF;
  FOR f IN SELECT id, slug, iana_timezone FROM public.facilities
           WHERE slug = ANY(v_targets) AND verification_status = 'active' AND facility_type <> 'public_playground' LOOP
    n_fac := n_fac + 1;
    IF v_instant THEN UPDATE public.facilities SET booking_mode = 'instant' WHERE id = f.id AND booking_mode <> 'instant'; END IF;
    SELECT id INTO cfg FROM public.facility_slot_configs
      WHERE facility_id = f.id AND duration_min = v_duration AND price_paisa = v_price AND is_active LIMIT 1;
    IF cfg IS NULL THEN
      INSERT INTO public.facility_slot_configs (facility_id, duration_min, price_paisa) VALUES (f.id, v_duration, v_price) RETURNING id INTO cfg;
    END IF;
    FOR d IN 1..v_days_ahead LOOP
      FOR h IN v_first_hour..v_last_hour LOOP
        starts := ((current_timestamp AT TIME ZONE f.iana_timezone)::date + d + make_interval(hours => h)) AT TIME ZONE f.iana_timezone;
        INSERT INTO public.facility_booking_slots (facility_id, config_id, duration_min, starts_at, ends_at)
        VALUES (f.id, cfg, v_duration, starts, starts + make_interval(mins => v_duration))
        ON CONFLICT (facility_id, starts_at, duration_min) DO NOTHING;
        n_slots := n_slots + 1;
      END LOOP;
    END LOOP;
  END LOOP;
  IF n_fac <> cardinality(v_targets) THEN
    RAISE EXCEPTION 'Every listed facility must be active and not a public playground (% of % qualified); nothing was changed.', n_fac, cardinality(v_targets);
  END IF;
  RAISE NOTICE 'facilities: %, slots offered: % (existing slots are left as they are)', n_fac, n_slots;
END
$$;

COMMIT;
