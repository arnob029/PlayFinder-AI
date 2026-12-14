BEGIN;

-- Existing app taxonomy only. No facility or account rows are seeded.
INSERT INTO public.sports (slug, name_en, name_bn) VALUES
  ('football', 'Football', 'ফুটবল'),
  ('cricket', 'Cricket', 'ক্রিকেট'),
  ('basketball', 'Basketball', 'বাস্কেটবল'),
  ('badminton', 'Badminton', 'ব্যাডমিন্টন')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.amenities (slug, name_en, name_bn) VALUES
  ('floodlights', 'Floodlights', 'ফ্লাডলাইট'),
  ('parking', 'Parking', 'পার্কিং'),
  ('drinking-water', 'Drinking Water', 'পানীয় জল'),
  ('changing-room', 'Changing Room', 'পোশাক বদলানোর ঘর'),
  ('open-access', 'Open Access', 'সর্বসাধারণের প্রবেশ')
ON CONFLICT (slug) DO NOTHING;

-- Resolve PostGIS symbols at view creation using the same migration path as 006 and 008.
CREATE VIEW app_private.owner_facility_details WITH (security_invoker = true) AS
SELECT f.id, f.owner_id, f.slug, f.name, f.description, f.facility_type, f.ground_type,
  f.verification_status, f.booking_mode, f.division, f.district, f.area,
  f.display_address, f.business_phone, f.business_email,
  ST_Y(f.location::geometry) AS latitude, ST_X(f.location::geometry) AS longitude,
  ARRAY(SELECT s.slug FROM public.facility_sports fs JOIN public.sports s ON s.id = fs.sport_id
    WHERE fs.facility_id = f.id ORDER BY s.slug) AS sports,
  ARRAY(SELECT a.slug FROM public.facility_amenities fa JOIN public.amenities a ON a.id = fa.amenity_id
    WHERE fa.facility_id = f.id ORDER BY a.slug) AS amenities
FROM public.facilities f;

REVOKE ALL ON app_private.owner_facility_details FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.list_owned_facilities()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF app_private.active_role() IS DISTINCT FROM 'owner' THEN
    RAISE EXCEPTION 'Active owner required' USING ERRCODE = '42501';
  END IF;
  RETURN (
    SELECT coalesce(jsonb_agg(to_jsonb(f) - 'owner_id' ORDER BY f.name, f.id), '[]'::jsonb)
    FROM app_private.owner_facility_details f WHERE f.owner_id = auth.uid()
  );
END;
$$;

CREATE FUNCTION public.save_owned_facility(p_facility_id uuid, p_details jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  actor_id uuid := auth.uid();
  saved_id uuid := p_facility_id;
  details record;
  location_value public.facilities.location%TYPE;
BEGIN
  IF app_private.active_role() IS DISTINCT FROM 'owner'
    OR NOT EXISTS (SELECT 1 FROM public.owners o WHERE o.user_id = actor_id) THEN
    RAISE EXCEPTION 'Active owner required' USING ERRCODE = '42501';
  END IF;

  IF jsonb_typeof(p_details) IS DISTINCT FROM 'object' OR
     EXISTS (SELECT 1 FROM jsonb_object_keys(p_details) AS field(key) WHERE field.key NOT IN (
       'name', 'description', 'facility_type', 'ground_type', 'booking_mode', 'division',
       'district', 'area', 'display_address', 'business_phone', 'business_email',
       'latitude', 'longitude', 'sports', 'amenities'
     )) THEN
    RAISE EXCEPTION 'Invalid facility fields' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO details FROM jsonb_to_record(p_details) AS d(
    name text, description text, facility_type text, ground_type text, booking_mode text,
    division text, district text, area text, display_address text, business_phone text,
    business_email text, latitude numeric, longitude numeric, sports text[], amenities text[]
  );

  IF coalesce(length(btrim(details.name)), 0) NOT BETWEEN 1 AND 120
    OR length(details.description) > 3000
    OR coalesce(details.facility_type, '') NOT IN ('commercial_turf', 'public_playground', 'other')
    OR (details.ground_type IS NOT NULL AND details.ground_type NOT IN ('indoor_turf', 'outdoor_turf'))
    OR coalesce(details.booking_mode, '') NOT IN ('request', 'instant')
    OR coalesce(length(btrim(details.division)), 0) NOT BETWEEN 1 AND 100
    OR coalesce(length(btrim(details.district)), 0) NOT BETWEEN 1 AND 100
    OR coalesce(length(btrim(details.area)), 0) NOT BETWEEN 1 AND 100
    OR coalesce(length(btrim(details.display_address)), 0) NOT BETWEEN 1 AND 300
    OR (details.business_phone IS NOT NULL AND details.business_phone !~ '^\+?[0-9 ()-]{7,24}$')
    OR (details.business_email IS NOT NULL AND (length(details.business_email) > 254
      OR details.business_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'))
    OR (details.latitude IS NULL) <> (details.longitude IS NULL)
    OR (details.latitude IS NOT NULL AND
      (details.latitude NOT BETWEEN -90 AND 90 OR details.longitude NOT BETWEEN -180 AND 180))
    OR coalesce(cardinality(details.sports), 0) NOT BETWEEN 1 AND 25
    OR cardinality(details.amenities) > 50
    OR EXISTS (SELECT 1 FROM unnest(details.sports) s(slug)
      WHERE NOT EXISTS (SELECT 1 FROM public.sports sport WHERE sport.slug = s.slug))
    OR EXISTS (SELECT 1 FROM unnest(details.amenities) a(slug)
      WHERE NOT EXISTS (SELECT 1 FROM public.amenities amenity WHERE amenity.slug = a.slug)) THEN
    RAISE EXCEPTION 'Invalid facility details' USING ERRCODE = '22023';
  END IF;

  IF details.latitude IS NOT NULL THEN
    -- The column-derived type accepts EWKT without adding a writable schema to search_path.
    location_value := format('SRID=4326;POINT(%s %s)', details.longitude, details.latitude);
  END IF;

  IF saved_id IS NULL THEN
    saved_id := gen_random_uuid();
    INSERT INTO public.facilities (
      id, owner_id, slug, name, description, facility_type, ground_type, booking_mode,
      division, district, area, display_address, business_phone, business_email, location,
      verification_status
    ) VALUES (
      saved_id, actor_id,
      coalesce(nullif(trim(both '-' from regexp_replace(lower(btrim(details.name)), '[^a-z0-9]+', '-', 'g')), ''), 'facility')
        || '-' || saved_id::text,
      btrim(details.name), coalesce(btrim(details.description), ''), details.facility_type,
      details.ground_type, details.booking_mode, btrim(details.division), btrim(details.district),
      btrim(details.area), btrim(details.display_address), details.business_phone,
      details.business_email, location_value, 'pending_verification'
    );
  ELSE
    UPDATE public.facilities f SET
      name = btrim(details.name), description = coalesce(btrim(details.description), ''),
      facility_type = details.facility_type, ground_type = details.ground_type,
      booking_mode = details.booking_mode, division = btrim(details.division),
      district = btrim(details.district), area = btrim(details.area), display_address = btrim(details.display_address),
      business_phone = details.business_phone, business_email = details.business_email,
      location = location_value, updated_at = now()
    WHERE f.id = saved_id AND f.owner_id = actor_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Facility is unavailable to this owner' USING ERRCODE = '42501';
    END IF;
  END IF;

  DELETE FROM public.facility_sports fs WHERE fs.facility_id = saved_id;
  INSERT INTO public.facility_sports (facility_id, sport_id)
    SELECT saved_id, s.id FROM public.sports s WHERE s.slug = ANY(details.sports);
  DELETE FROM public.facility_amenities fa WHERE fa.facility_id = saved_id;
  INSERT INTO public.facility_amenities (facility_id, amenity_id)
    SELECT saved_id, a.id FROM public.amenities a WHERE a.slug = ANY(details.amenities);

  RETURN saved_id;
END;
$$;

REVOKE ALL ON FUNCTION public.list_owned_facilities(), public.save_owned_facility(uuid, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_owned_facilities(), public.save_owned_facility(uuid, jsonb)
  TO authenticated;

COMMIT;
