BEGIN;

ALTER TABLE public.facility_slot_configs ADD CONSTRAINT facility_slot_configs_identity
  UNIQUE (id, facility_id, duration_min);

CREATE TABLE public.facility_booking_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
  config_id uuid NOT NULL,
  duration_min integer NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  FOREIGN KEY (config_id, facility_id, duration_min)
    REFERENCES public.facility_slot_configs(id, facility_id, duration_min) ON DELETE CASCADE,
  UNIQUE (facility_id, starts_at, duration_min),
  CHECK (extract(epoch FROM ends_at - starts_at) = duration_min * 60)
);

ALTER TABLE public.facility_booking_slots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.facility_booking_slots FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.facility_booking_slots TO authenticated;

CREATE POLICY facility_booking_slots_owner_manage ON public.facility_booking_slots
  FOR ALL TO authenticated USING (
    public.is_facility_owner(facility_id, auth.uid()) OR public.current_user_role() = 'super_admin'
  ) WITH CHECK (
    public.is_facility_owner(facility_id, auth.uid()) OR public.current_user_role() = 'super_admin'
  );

CREATE FUNCTION public.list_bookable_slots(p_facility_id uuid, p_date date, p_duration_min integer)
RETURNS TABLE (
  slot_id uuid, start_time text, end_time text, price_paisa integer, slot_status text
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT s.id, to_char(s.starts_at AT TIME ZONE f.iana_timezone, 'HH24:MI'),
    to_char(s.ends_at AT TIME ZONE f.iana_timezone, 'HH24:MI'), c.price_paisa,
    CASE
      WHEN s.starts_at <= now() THEN 'expired'
      WHEN EXISTS (
        SELECT 1 FROM public.facility_blocked_slots b
        WHERE b.facility_id = f.id AND tstzrange(b.starts_at, b.ends_at) && tstzrange(s.starts_at, s.ends_at)
      ) THEN 'blocked'
      WHEN EXISTS (
        SELECT 1 FROM public.bookings b
        WHERE b.facility_id = f.id AND tstzrange(b.starts_at, b.ends_at) && tstzrange(s.starts_at, s.ends_at)
          AND (b.status = 'Confirmed' OR (b.status = 'Pending' AND b.player_id = auth.uid()))
      ) THEN 'booked'
      ELSE 'available'
    END
  FROM public.facility_booking_slots s
  JOIN public.facilities f ON f.id = s.facility_id
  JOIN public.facility_slot_configs c ON c.id = s.config_id
  WHERE f.id = p_facility_id AND f.verification_status = 'active'
    AND f.facility_type <> 'public_playground' AND c.is_active
    AND s.duration_min = p_duration_min
    AND s.starts_at >= p_date::timestamp AT TIME ZONE f.iana_timezone
    AND s.starts_at < (p_date + 1)::timestamp AT TIME ZONE f.iana_timezone
  ORDER BY s.starts_at;
$$;

CREATE FUNCTION public.reserve_published_slot(p_slot_id uuid, p_notes text DEFAULT NULL)
RETURNS public.bookings
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_slot record;
  v_booking public.bookings;
  v_facility_id uuid;
BEGIN
  IF public.current_user_role() IS DISTINCT FROM 'player' OR length(p_notes) > 500 THEN
    RAISE EXCEPTION 'Booking requires an active Player account and valid notes' USING ERRCODE = '42501';
  END IF;

  SELECT facility_id INTO v_facility_id FROM public.facility_booking_slots WHERE id = p_slot_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking slot unavailable' USING ERRCODE = 'P0001';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(v_facility_id::text, 71));
  SELECT s.*, c.price_paisa, f.booking_mode
  INTO v_slot
  FROM public.facility_booking_slots s
  JOIN public.facilities f ON f.id = s.facility_id
  JOIN public.facility_slot_configs c ON c.id = s.config_id
  WHERE s.id = p_slot_id AND s.facility_id = v_facility_id AND f.verification_status = 'active'
    AND f.facility_type <> 'public_playground' AND c.is_active
  FOR SHARE OF f, c, s;
  IF NOT FOUND OR v_slot.starts_at <= now() THEN
    RAISE EXCEPTION 'Booking slot unavailable' USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.facility_blocked_slots b
    WHERE b.facility_id = v_slot.facility_id
      AND tstzrange(b.starts_at, b.ends_at) && tstzrange(v_slot.starts_at, v_slot.ends_at)
  ) OR EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.facility_id = v_slot.facility_id
      AND tstzrange(b.starts_at, b.ends_at) && tstzrange(v_slot.starts_at, v_slot.ends_at)
      AND (b.status = 'Confirmed' OR (b.status = 'Pending' AND b.player_id = auth.uid()))
  ) THEN
    RAISE EXCEPTION 'Booking slot unavailable' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.bookings (
    facility_id, player_id, starts_at, ends_at, duration_min, booking_mode, status, booked_price_paisa, notes
  ) VALUES (
    v_slot.facility_id, auth.uid(), v_slot.starts_at, v_slot.ends_at, v_slot.duration_min, v_slot.booking_mode,
    CASE WHEN v_slot.booking_mode = 'instant' THEN 'Confirmed' ELSE 'Pending' END, v_slot.price_paisa, p_notes
  ) RETURNING * INTO v_booking;
  RETURN v_booking;
END;
$$;

CREATE FUNCTION public.save_published_slot(
  p_facility_id uuid, p_local_start timestamp, p_duration_min integer, p_price_paisa integer,
  p_slot_id uuid DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_start timestamptz;
  v_end timestamptz;
  v_config_id uuid;
  v_slot_id uuid;
BEGIN
  IF NOT coalesce(public.is_facility_owner(p_facility_id, auth.uid()), false)
    OR p_duration_min IS NULL OR p_duration_min NOT BETWEEN 15 AND 480
    OR p_price_paisa IS NULL OR p_price_paisa < 0 THEN
    RAISE EXCEPTION 'Invalid slot or facility access' USING ERRCODE = '42501';
  END IF;

  SELECT p_local_start AT TIME ZONE iana_timezone INTO v_start
  FROM public.facilities WHERE id = p_facility_id AND facility_type <> 'public_playground';
  IF v_start IS NULL OR v_start <= now() THEN
    RAISE EXCEPTION 'Slot must start in the future' USING ERRCODE = '22023';
  END IF;
  v_end := v_start + make_interval(mins => p_duration_min);
  PERFORM pg_advisory_xact_lock(hashtextextended(p_facility_id::text, 71));

  SELECT id INTO v_config_id FROM public.facility_slot_configs
  WHERE facility_id = p_facility_id AND duration_min = p_duration_min
    AND price_paisa = p_price_paisa AND is_active LIMIT 1;
  IF v_config_id IS NULL THEN
    INSERT INTO public.facility_slot_configs (facility_id, duration_min, price_paisa)
    VALUES (p_facility_id, p_duration_min, p_price_paisa) RETURNING id INTO v_config_id;
  END IF;

  IF p_slot_id IS NULL THEN
    INSERT INTO public.facility_booking_slots (facility_id, config_id, starts_at, ends_at, duration_min)
    VALUES (p_facility_id, v_config_id, v_start, v_end, p_duration_min) RETURNING id INTO v_slot_id;
  ELSE
    UPDATE public.facility_booking_slots
    SET config_id = v_config_id, starts_at = v_start, ends_at = v_end, duration_min = p_duration_min
    WHERE id = p_slot_id AND facility_id = p_facility_id AND starts_at > now() RETURNING id INTO v_slot_id;
  END IF;
  IF v_slot_id IS NULL THEN
    RAISE EXCEPTION 'Future slot not found' USING ERRCODE = '22023';
  END IF;
  RETURN v_slot_id;
END;
$$;

-- Keep fixture and service migration paths intact while routing interactive reservations through the slot RPC.
DROP POLICY IF EXISTS bookings_player_insert ON public.bookings;
REVOKE INSERT ON public.bookings FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.list_bookable_slots(uuid, date, integer),
  public.reserve_published_slot(uuid, text), public.save_published_slot(uuid, timestamp, integer, integer, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_bookable_slots(uuid, date, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_published_slot(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_published_slot(uuid, timestamp, integer, integer, uuid) TO authenticated;

COMMIT;
