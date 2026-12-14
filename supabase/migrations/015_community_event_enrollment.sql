-- Positive, owner-set limits explicitly opt published event rows into enrollment.
BEGIN;

CREATE TABLE app_private.event_enrollment_limits (
    event_id uuid PRIMARY KEY REFERENCES public.promotions_events(id) ON DELETE CASCADE,
    capacity integer NOT NULL CHECK (capacity > 0)
);
CREATE TABLE app_private.event_enrollments (
    event_id uuid NOT NULL REFERENCES app_private.event_enrollment_limits(event_id) ON DELETE CASCADE,
    player_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    enrolled_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (event_id,player_id)
);
ALTER TABLE app_private.event_enrollment_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_private.event_enrollments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app_private.event_enrollment_limits, app_private.event_enrollments FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.submit_community_event(p_facility_id uuid, p_title text, p_description text,
    p_starts timestamp, p_ends timestamp, p_capacity integer)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
    actor uuid := auth.uid();
    facility_zone text;
    starts timestamptz;
    ends timestamptz;
    event_id uuid;
BEGIN
    IF actor IS NULL OR app_private.active_role() IS DISTINCT FROM 'owner' THEN
        RAISE EXCEPTION 'Active Owner required' USING ERRCODE = '42501';
    END IF;
    SELECT f.iana_timezone INTO facility_zone FROM public.facilities f
    WHERE f.id = p_facility_id AND f.owner_id = actor AND f.verification_status = 'active' FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Facility unavailable' USING ERRCODE = '42501'; END IF;
    starts := p_starts AT TIME ZONE facility_zone;
    ends := p_ends AT TIME ZONE facility_zone;
    IF coalesce(length(btrim(p_title)),0) NOT BETWEEN 1 AND 120 OR length(coalesce(p_description,'')) > 3000
        OR starts IS NULL OR ends IS NULL OR NOT isfinite(starts) OR NOT isfinite(ends)
        OR starts <= now() OR ends <= starts OR p_capacity IS NULL OR p_capacity < 1 THEN
        RAISE EXCEPTION 'Invalid event details' USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.promotions_events (facility_id,owner_id,promo_type,title,description,starts_at,ends_at,status,is_sponsored)
    VALUES (p_facility_id,actor,'event',btrim(p_title),btrim(coalesce(p_description,'')),starts,ends,'Pending',false)
    RETURNING id INTO event_id;
    INSERT INTO app_private.event_enrollment_limits VALUES (event_id,p_capacity);
    RETURN event_id;
END;
$$;

CREATE FUNCTION public.list_manageable_community_events()
RETURNS TABLE (id uuid, title text, description text, facility_name text, starts_at timestamptz, ends_at timestamptz,
    status text, capacity integer, enrolled_count integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
    actor uuid := auth.uid();
    actor_role text := app_private.active_role();
BEGIN
    IF actor IS NULL OR actor_role IS NULL OR actor_role NOT IN ('owner','super_admin') THEN
        RAISE EXCEPTION 'Active staff account required' USING ERRCODE = '42501';
    END IF;
    RETURN QUERY
    SELECT e.id,e.title,e.description,f.name,e.starts_at,e.ends_at,e.status,cap.capacity,
        (SELECT count(*)::integer FROM app_private.event_enrollments a WHERE a.event_id = e.id)
    FROM public.promotions_events e JOIN public.facilities f ON f.id = e.facility_id
    JOIN app_private.event_enrollment_limits cap ON cap.event_id = e.id
    WHERE e.promo_type = 'event' AND e.starts_at > now() AND e.status IN ('Pending','Active')
        AND (actor_role = 'super_admin' OR (e.owner_id = actor AND f.owner_id = actor))
    ORDER BY e.starts_at,e.id LIMIT 100;
END;
$$;

CREATE FUNCTION public.configure_community_event_capacity(p_event_id uuid, p_capacity integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE actor uuid := auth.uid();
BEGIN
    IF actor IS NULL OR app_private.active_role() IS DISTINCT FROM 'owner' THEN
        RAISE EXCEPTION 'Active Owner required' USING ERRCODE = '42501';
    END IF;
    PERFORM 1 FROM public.promotions_events e JOIN public.facilities f ON f.id = e.facility_id
    WHERE e.id = p_event_id AND e.owner_id = actor AND f.owner_id = actor
        AND e.promo_type = 'event' AND e.starts_at > now() AND e.ends_at > e.starts_at
        AND e.status IN ('Draft','Pending','Active')
    FOR UPDATE OF e;
    IF NOT FOUND THEN RAISE EXCEPTION 'Event unavailable' USING ERRCODE = '42501'; END IF;
    IF p_capacity IS NULL OR p_capacity < 1 OR p_capacity < (
        SELECT count(*) FROM app_private.event_enrollments WHERE event_id = p_event_id
    ) THEN RAISE EXCEPTION 'Invalid event capacity' USING ERRCODE = '22023'; END IF;
    INSERT INTO app_private.event_enrollment_limits VALUES (p_event_id,p_capacity)
    ON CONFLICT (event_id) DO UPDATE SET capacity = EXCLUDED.capacity;
END;
$$;

CREATE FUNCTION public.list_community_events()
RETURNS TABLE (id uuid, title text, description text, facility_name text, facility_slug text, starts_at timestamptz,
    ends_at timestamptz, capacity integer, seats_remaining integer, enrolled boolean, sponsored boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
    SELECT e.id, e.title, e.description, f.name, f.slug, e.starts_at, e.ends_at, cap.capacity,
        greatest(cap.capacity - attendance.total::integer, 0), attendance.enrolled, e.is_sponsored
    FROM public.promotions_events e JOIN public.facilities f ON f.id = e.facility_id
    JOIN app_private.event_enrollment_limits cap ON cap.event_id = e.id
    CROSS JOIN LATERAL (
        SELECT count(*) AS total, coalesce(bool_or(a.player_id = auth.uid()), false) AS enrolled
        FROM app_private.event_enrollments a WHERE a.event_id = e.id
    ) attendance
    WHERE e.promo_type = 'event' AND e.status = 'Active' AND f.verification_status = 'active'
        AND e.starts_at > now() AND e.ends_at > e.starts_at
    ORDER BY e.starts_at,e.id LIMIT 100;
$$;

CREATE FUNCTION public.set_my_event_enrollment(p_event_id uuid, p_enroll boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
    actor uuid := auth.uid();
    seat_limit integer;
BEGIN
    IF actor IS NULL OR app_private.active_role() IS DISTINCT FROM 'player' THEN
        RAISE EXCEPTION 'Active Player required' USING ERRCODE = '42501';
    END IF;
    IF p_enroll IS NULL THEN RAISE EXCEPTION 'Invalid enrollment request' USING ERRCODE = '22023'; END IF;
    -- Serialize enrollment and capacity changes using the same event lock.
    PERFORM 1 FROM public.promotions_events e JOIN public.facilities f ON f.id = e.facility_id
    WHERE e.id = p_event_id AND e.promo_type = 'event' AND e.starts_at > now() AND e.ends_at > e.starts_at
        AND (NOT p_enroll OR (e.status = 'Active' AND f.verification_status = 'active'))
    FOR UPDATE OF e;
    IF NOT FOUND THEN RAISE EXCEPTION 'Event unavailable' USING ERRCODE = '42501'; END IF;
    IF NOT p_enroll THEN
        DELETE FROM app_private.event_enrollments WHERE event_id = p_event_id AND player_id = actor;
        RETURN false;
    END IF;
    SELECT capacity INTO seat_limit FROM app_private.event_enrollment_limits WHERE event_id = p_event_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Enrollment unavailable' USING ERRCODE = '42501'; END IF;
    IF EXISTS (SELECT FROM app_private.event_enrollments WHERE event_id = p_event_id AND player_id = actor) THEN RETURN true; END IF;
    IF (SELECT count(*) FROM app_private.event_enrollments WHERE event_id = p_event_id) >= seat_limit THEN
        RAISE EXCEPTION 'Event is full' USING ERRCODE = '23514';
    END IF;
    INSERT INTO app_private.event_enrollments (event_id,player_id) VALUES (p_event_id,actor);
    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.configure_community_event_capacity(uuid,integer),
    public.list_community_events(), public.set_my_event_enrollment(uuid,boolean),
    public.submit_community_event(uuid,text,text,timestamp,timestamp,integer),
    public.list_manageable_community_events() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.configure_community_event_capacity(uuid,integer),
    public.set_my_event_enrollment(uuid,boolean), public.submit_community_event(uuid,text,text,timestamp,timestamp,integer),
    public.list_manageable_community_events() TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_community_events() TO anon, authenticated;

-- A facility's public listing status and a source-checked map pin are separate decisions.
ALTER TABLE public.facilities ADD COLUMN map_pin_verified_at timestamptz;

CREATE VIEW app_private.facility_map_evidence AS
SELECT f.id, f.name, f.display_address, f.verification_status, f.map_pin_verified_at,
    ST_Y(f.location::geometry) AS lat, ST_X(f.location::geometry) AS lng,
    md5(jsonb_build_array(f.location::text,f.display_address,f.division,f.district,f.area)::text) AS revision
FROM public.facilities f;
REVOKE ALL ON app_private.facility_map_evidence FROM PUBLIC, anon, authenticated;

CREATE FUNCTION app_private.clear_stale_facility_pin()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
    IF (OLD.location::text,OLD.display_address,OLD.division,OLD.district,OLD.area)
        IS DISTINCT FROM (NEW.location::text,NEW.display_address,NEW.division,NEW.district,NEW.area) THEN
        NEW.map_pin_verified_at := NULL;
    END IF;
    RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION app_private.clear_stale_facility_pin() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER clear_stale_facility_pin BEFORE UPDATE OF location,display_address,division,district,area ON public.facilities
    FOR EACH ROW EXECUTE FUNCTION app_private.clear_stale_facility_pin();

CREATE FUNCTION public.list_verified_facility_pins(p_facility_ids uuid[])
RETURNS TABLE (id uuid, lat double precision, lng double precision)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
    SELECT f.id, f.lat, f.lng FROM app_private.facility_map_evidence f
    WHERE cardinality(p_facility_ids) <= 500 AND f.id = ANY(p_facility_ids) AND f.map_pin_verified_at IS NOT NULL
        AND f.verification_status IN ('active','under_construction')
        AND f.lat BETWEEN -90 AND 90 AND f.lng BETWEEN -180 AND 180 AND (f.lat <> 0 OR f.lng <> 0);
$$;

CREATE FUNCTION public.list_facility_pin_reviews()
RETURNS TABLE (id uuid, name text, display_address text, lat double precision, lng double precision, revision text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
    SELECT f.id, f.name, f.display_address, f.lat, f.lng, f.revision FROM app_private.facility_map_evidence f
    WHERE app_private.active_role() = 'super_admin' AND f.map_pin_verified_at IS NULL
        AND f.verification_status IN ('pending_verification','active','under_construction')
        AND ((f.lat IS NULL AND f.lng IS NULL) OR (f.lat BETWEEN -90 AND 90 AND f.lng BETWEEN -180 AND 180
        AND (f.lat <> 0 OR f.lng <> 0)))
    ORDER BY f.name, f.id LIMIT 50;
$$;

CREATE FUNCTION public.verify_facility_map_pin(p_facility_id uuid, p_revision text, p_source_url text,
    p_lat double precision DEFAULT NULL, p_lng double precision DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE proof record;
DECLARE pin public.facilities.location%TYPE;
BEGIN
    IF app_private.active_role() IS DISTINCT FROM 'super_admin' THEN
        RAISE EXCEPTION 'Active Super Admin required' USING ERRCODE = '42501';
    END IF;
    IF p_source_url IS NULL OR length(p_source_url) > 500
        OR p_source_url !~ '^https://[A-Za-z0-9][A-Za-z0-9.-]+(/[A-Za-z0-9._~/%+,-]*)?$' THEN
        RAISE EXCEPTION 'A public HTTPS source URL is required' USING ERRCODE = '22023';
    END IF;
    PERFORM FROM public.facilities WHERE id = p_facility_id FOR UPDATE;
    SELECT * INTO proof FROM app_private.facility_map_evidence WHERE id = p_facility_id;
    IF NOT FOUND OR proof.revision IS DISTINCT FROM p_revision OR proof.verification_status NOT IN
        ('pending_verification','active','under_construction') THEN RETURN false; END IF;
    IF proof.lat IS NULL AND proof.lng IS NULL AND proof.map_pin_verified_at IS NULL THEN
        IF p_lat IS NULL OR p_lng IS NULL OR p_lat NOT BETWEEN -90 AND 90 OR p_lng NOT BETWEEN -180 AND 180
            OR (p_lat = 0 AND p_lng = 0) THEN
            RAISE EXCEPTION 'Valid sourced coordinates are required' USING ERRCODE = '22023';
        END IF;
        pin := format('SRID=4326;POINT(%s %s)', p_lng, p_lat);
        UPDATE public.facilities SET location = pin WHERE id = p_facility_id AND location IS NULL;
        IF NOT FOUND THEN RETURN false; END IF;
        SELECT * INTO STRICT proof FROM app_private.facility_map_evidence WHERE id = p_facility_id;
    ELSIF p_lat IS NOT NULL OR p_lng IS NOT NULL THEN
        RETURN false;
    END IF;
    IF proof.lat IS NULL OR proof.lng IS NULL OR proof.lat NOT BETWEEN -90 AND 90
        OR proof.lng NOT BETWEEN -180 AND 180 OR (proof.lat = 0 AND proof.lng = 0) THEN RETURN false; END IF;
    IF proof.map_pin_verified_at IS NOT NULL THEN RETURN true; END IF;
    UPDATE public.facilities SET map_pin_verified_at = clock_timestamp() WHERE id = p_facility_id;
    INSERT INTO public.audit_logs (actor_id,actor_role,action,target_entity_type,target_entity_id,reason,metadata)
    VALUES (auth.uid(),'super_admin','facility_map_pin_verified','facility',p_facility_id::text,p_source_url,
        jsonb_build_object('lat',proof.lat,'lng',proof.lng,'revision',proof.revision));
    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.list_verified_facility_pins(uuid[]), public.list_facility_pin_reviews(),
    public.verify_facility_map_pin(uuid,text,text,double precision,double precision) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_verified_facility_pins(uuid[]) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_facility_pin_reviews(), public.verify_facility_map_pin(uuid,text,text,double precision,double precision) TO authenticated;

COMMIT;
