-- Phase 1 draft. Replay after 001–007. Reconcile existing ACLs on staging before deployment.
BEGIN;

CREATE SCHEMA IF NOT EXISTS app_private;
REVOKE ALL ON SCHEMA app_private FROM PUBLIC, anon, authenticated;

CREATE FUNCTION app_private.active_role()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT p.role_key FROM public.profiles p
  WHERE p.id = auth.uid() AND p.account_status = 'active';
$$;
REVOKE ALL ON FUNCTION app_private.active_role() FROM PUBLIC, anon, authenticated;
-- Policies can resolve the function by its stored identifier. The schema stays outside the API.
GRANT EXECUTE ON FUNCTION app_private.active_role() TO anon, authenticated;

CREATE FUNCTION app_private.owns_facility(p_facility_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$ SELECT public.is_facility_owner(p_facility_id, auth.uid()); $$;
REVOKE ALL ON FUNCTION app_private.owns_facility(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION app_private.owns_facility(uuid) TO authenticated;

-- Revoke both relation and column grants. Relation revokes alone leave historical column ACLs.
DO $$
DECLARE
  relation_name text;
  columns text;
BEGIN
  FOREACH relation_name IN ARRAY ARRAY[
    'roles', 'permissions', 'role_permissions', 'profiles', 'sports', 'player_profiles',
    'player_sport_positions', 'owners', 'amenities', 'facilities', 'facility_images',
    'facility_sports', 'facility_amenities', 'facility_slot_configs', 'facility_blocked_slots',
    'bookings', 'matches', 'match_members', 'match_invitations', 'notifications', 'reviews',
    'post_match_ai_feedback', 'promotions_events', 'misconduct_reports', 'audit_logs',
    'match_private_details', 'contact_requests', 'facility_catalog', 'facility_booking_slots'
  ] LOOP
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', relation_name);
    SELECT string_agg(quote_ident(a.attname), ', ' ORDER BY a.attnum) INTO columns
    FROM pg_attribute a
    WHERE a.attrelid = format('public.%I', relation_name)::regclass AND a.attnum > 0 AND NOT a.attisdropped;
    EXECUTE format('REVOKE ALL (%s) ON TABLE public.%I FROM PUBLIC, anon, authenticated', columns, relation_name);
  END LOOP;
END;
$$;

-- Public catalog inputs are the columns the invoker view uses. Own pending
-- facility reads and slot editor inputs additionally require an active owner.
GRANT SELECT (id, slug, name, area, district, division, facility_type, ground_type,
  verification_status, description, display_address, iana_timezone, business_phone,
  business_email, booking_mode, cancellation_policy, expected_opening_date, location)
  ON public.facilities TO anon, authenticated;
GRANT SELECT (facility_id, storage_path, sort_order, id) ON public.facility_images TO anon, authenticated;
GRANT SELECT (facility_id, sport_id) ON public.facility_sports TO anon, authenticated;
GRANT SELECT (facility_id, amenity_id) ON public.facility_amenities TO anon, authenticated;
GRANT SELECT (id, slug, name_en, name_bn) ON public.sports, public.amenities TO anon, authenticated;
GRANT SELECT (facility_id, duration_min, price_paisa, currency, is_active)
  ON public.facility_slot_configs TO anon, authenticated;
GRANT SELECT ON public.facility_catalog TO anon, authenticated;

CREATE OR REPLACE VIEW public.facility_catalog WITH (security_invoker = true) AS
SELECT
  f.id, f.slug, f.name, NULL::uuid AS owner_id, f.area, f.district, f.division, f.facility_type,
  f.ground_type, f.verification_status, f.description, f.display_address, f.iana_timezone,
  f.business_phone, f.business_email, f.booking_mode, f.cancellation_policy, f.expected_opening_date,
  ST_Y(f.location::geometry) AS lat,
  ST_X(f.location::geometry) AS lng,
  ARRAY(SELECT s.slug FROM public.facility_sports fs JOIN public.sports s ON s.id = fs.sport_id
    WHERE fs.facility_id = f.id ORDER BY s.slug) AS sports,
  ARRAY(SELECT a.name_en FROM public.facility_amenities fa JOIN public.amenities a ON a.id = fa.amenity_id
    WHERE fa.facility_id = f.id ORDER BY a.name_en) AS amenities,
  ARRAY(SELECT i.storage_path FROM public.facility_images i
    WHERE i.facility_id = f.id ORDER BY i.sort_order, i.id) AS image_paths,
  COALESCE((SELECT jsonb_agg(jsonb_build_object('slotDurationMin', c.duration_min,
      'pricePerSlot', c.price_paisa, 'currency', c.currency) ORDER BY c.duration_min, c.price_paisa)
    FROM public.facility_slot_configs c WHERE c.facility_id = f.id AND c.is_active), '[]'::jsonb) AS slot_prices
FROM public.facilities f
WHERE f.verification_status IN ('active', 'under_construction');

DROP POLICY facilities_public_select ON public.facilities;
DROP POLICY facilities_owner_write ON public.facilities;
CREATE POLICY facilities_read ON public.facilities FOR SELECT USING (
  verification_status IN ('active', 'under_construction')
  OR (app_private.active_role() = 'owner' AND owner_id = auth.uid())
  OR app_private.active_role() = 'super_admin'
);

DROP POLICY facility_images_select ON public.facility_images;
DROP POLICY facility_images_owner_write ON public.facility_images;
CREATE POLICY facility_images_catalog_read ON public.facility_images FOR SELECT USING (
  storage_path LIKE 'https://%'
  AND storage_path NOT LIKE '%/storage/v1/object/sign/%'
  AND storage_path NOT LIKE '%/storage/v1/object/authenticated/%'
  AND storage_path NOT LIKE '%/storage/v1/render/image/sign/%'
  AND storage_path NOT LIKE '%/storage/v1/render/image/authenticated/%'
  AND EXISTS (
    SELECT 1 FROM public.facilities f WHERE f.id = facility_id
      AND f.verification_status IN ('active', 'under_construction')
  )
);

DROP POLICY facility_slot_configs_select ON public.facility_slot_configs;
DROP POLICY facility_slot_configs_owner_write ON public.facility_slot_configs;
CREATE POLICY facility_slot_configs_public_read ON public.facility_slot_configs FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.facilities f WHERE f.id = facility_id
    AND f.verification_status IN ('active', 'under_construction') AND is_active)
);

DROP POLICY facility_sports_public_select ON public.facility_sports;
DROP POLICY facility_sports_owner_write ON public.facility_sports;
CREATE POLICY facility_sports_catalog_read ON public.facility_sports FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.facilities f WHERE f.id = facility_id
    AND f.verification_status IN ('active', 'under_construction'))
);
DROP POLICY facility_amenities_public_select ON public.facility_amenities;
DROP POLICY facility_amenities_owner_write ON public.facility_amenities;
CREATE POLICY facility_amenities_catalog_read ON public.facility_amenities FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.facilities f WHERE f.id = facility_id
    AND f.verification_status IN ('active', 'under_construction'))
);

-- The existing slot command validates active ownership and has a pinned search path.
-- Use it for writes instead of exposing its base tables for mutation.
ALTER FUNCTION public.save_published_slot(uuid, timestamp, integer, integer, uuid) SECURITY DEFINER;
DROP POLICY facility_booking_slots_owner_manage ON public.facility_booking_slots;

CREATE FUNCTION public.list_own_published_slot_facilities()
RETURNS TABLE (id uuid, name text, iana_timezone text, facility_booking_slots jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
  SELECT f.id, f.name, f.iana_timezone,
    COALESCE((SELECT jsonb_agg(jsonb_build_object(
      'id', s.id, 'starts_at', s.starts_at, 'duration_min', s.duration_min,
      'facility_slot_configs', jsonb_build_object('price_paisa', c.price_paisa)
    ) ORDER BY s.starts_at)
    FROM public.facility_booking_slots s
    JOIN public.facility_slot_configs c ON c.id = s.config_id
    WHERE s.facility_id = f.id AND s.starts_at >= now()), '[]'::jsonb)
  FROM public.facilities f
  WHERE app_private.active_role() = 'owner' AND f.owner_id = auth.uid()
    AND f.facility_type <> 'public_playground';
$$;

GRANT SELECT (id, role_key, account_status, username, display_name) ON public.profiles TO authenticated;
GRANT UPDATE (display_name, private_phone) ON public.profiles TO authenticated;
DROP POLICY profiles_self_select ON public.profiles;
DROP POLICY profiles_self_update ON public.profiles;
DROP POLICY profiles_admin_update ON public.profiles;
CREATE POLICY profiles_active_self_read ON public.profiles FOR SELECT TO authenticated USING (
  id = auth.uid() AND app_private.active_role() IS NOT NULL
);
CREATE POLICY profiles_active_self_update ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid() AND app_private.active_role() IS NOT NULL)
  WITH CHECK (id = auth.uid() AND app_private.active_role() IS NOT NULL);
ALTER FUNCTION public.protect_profile_identity() SECURITY DEFINER;

GRANT SELECT (id, facility_id, starts_at, booked_price_paisa, status)
  ON public.bookings TO authenticated;
GRANT UPDATE (status) ON public.bookings TO authenticated;
DROP POLICY bookings_select ON public.bookings;
DROP POLICY bookings_player_cancel ON public.bookings;
DROP POLICY bookings_owner_respond ON public.bookings;
DROP POLICY bookings_super_admin_update ON public.bookings;
CREATE POLICY bookings_scoped_read ON public.bookings FOR SELECT TO authenticated USING (
  (app_private.active_role() = 'player' AND player_id = auth.uid())
  OR app_private.owns_facility(facility_id)
  OR app_private.active_role() = 'super_admin'
);
CREATE POLICY bookings_player_cancel ON public.bookings FOR UPDATE TO authenticated
  USING (app_private.active_role() = 'player' AND player_id = auth.uid() AND status IN ('Pending', 'Confirmed'))
  WITH CHECK (app_private.active_role() = 'player' AND player_id = auth.uid() AND status = 'Cancelled');
CREATE POLICY bookings_owner_respond ON public.bookings FOR UPDATE TO authenticated
  USING (app_private.owns_facility(facility_id))
  WITH CHECK (app_private.owns_facility(facility_id)
    AND status IN ('Confirmed', 'Rejected', 'Cancelled', 'Completed'));
ALTER FUNCTION public.enforce_booking_update_invariants() SET search_path = pg_catalog, pg_temp;

-- Preserve the original reservation implementation. Expose only the fields
-- required for the existing booking confirmation UI.
CREATE FUNCTION public.reserve_published_slot_summary(p_slot_id uuid, p_notes text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE reservation public.bookings;
BEGIN
  reservation := public.reserve_published_slot(p_slot_id, p_notes);
  RETURN jsonb_build_object('id', reservation.id, 'status', reservation.status);
END;
$$;

-- No public projection of match free text or legacy exact-venue columns.
DROP POLICY matches_select ON public.matches;
CREATE POLICY matches_upcoming_public ON public.matches FOR SELECT USING (
  status IN ('Open', 'Recruiting', 'Full', 'Ready') AND starts_at > now()
);
GRANT SELECT (id, sport_id, division, district, area, starts_at, ends_at,
  required_players, skill_level, status) ON public.matches TO anon, authenticated;

-- Tier 2 exposes the caller's participation state and the coarse projection.
CREATE FUNCTION public.get_match_participation_summary(p_match_id uuid)
RETURNS TABLE (id uuid, sport_id uuid, division text, district text, area text,
  starts_at timestamptz, ends_at timestamptz, required_players integer,
  skill_level text, status text, viewer_participant_status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
  SELECT m.id, m.sport_id, m.division, m.district, m.area, m.starts_at, m.ends_at,
    m.required_players, m.skill_level, m.status, member.status
  FROM public.matches m
  LEFT JOIN public.match_members member ON member.match_id = m.id AND member.player_id = auth.uid()
    AND member.status IN ('Invited', 'Joined', 'Confirmed')
  WHERE m.id = p_match_id AND app_private.active_role() IS NOT NULL
    AND ((m.status IN ('Open', 'Recruiting', 'Full', 'Ready') AND m.starts_at > now())
      OR (app_private.active_role() = 'player' AND
        (m.organizer_id = auth.uid() OR member.status IN ('Joined', 'Confirmed')
          OR (member.status = 'Invited' AND m.status <> 'Draft'))));
$$;

-- Tier 3 retains private-row and legacy-row compatibility for eligible players.
CREATE OR REPLACE FUNCTION public.get_match_tier3_details(p_match_id uuid)
RETURNS TABLE (match_id uuid, booking_id uuid, exact_venue_details text, meeting_instructions text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF app_private.active_role() IS DISTINCT FROM 'player' OR NOT coalesce(
    public.is_match_organizer(p_match_id, auth.uid())
    OR public.is_confirmed_match_member(p_match_id, auth.uid()), false) THEN
    RAISE EXCEPTION 'Confirmed participant or organizer required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT m.id,
    CASE WHEN detail.match_id IS NULL THEN m.booking_id ELSE detail.booking_id END,
    CASE WHEN detail.match_id IS NULL THEN m.exact_venue_details ELSE detail.exact_venue_details END,
    CASE WHEN detail.match_id IS NULL THEN m.meeting_instructions ELSE detail.meeting_instructions END
  FROM public.matches m
  LEFT JOIN public.match_private_details detail ON detail.match_id = m.id WHERE m.id = p_match_id;
END;
$$;

-- No client grants on match_members, match_invitations or match_private_details.
CREATE FUNCTION public.list_public_players(p_limit integer DEFAULT 100)
RETURNS TABLE (username text, display_name text, skill_level text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
  SELECT p.username, p.display_name, player.skill_level
  FROM public.profiles p JOIN public.player_profiles player ON player.user_id = p.id
  WHERE p.role_key = 'player' AND p.account_status = 'active'
  ORDER BY p.username LIMIT least(greatest(coalesce(p_limit, 100), 0), 100);
$$;
DROP POLICY player_profiles_public_select ON public.player_profiles;
DROP POLICY player_profiles_self_write ON public.player_profiles;
DROP POLICY player_positions_public_select ON public.player_sport_positions;
DROP POLICY player_positions_self_write ON public.player_sport_positions;

GRANT SELECT (id, sender_name, sender_email, message, created_at) ON public.contact_requests TO authenticated;
DROP POLICY contact_requests_super_admin_read ON public.contact_requests;
CREATE POLICY contact_requests_super_admin_read ON public.contact_requests
  FOR SELECT TO authenticated USING (app_private.active_role() = 'super_admin');

-- Close unused legacy mutation paths in addition to removing Data API grants.
DROP POLICY misconduct_insert ON public.misconduct_reports;
DROP POLICY misconduct_moderate ON public.misconduct_reports;
DROP POLICY audit_logs_admin_insert ON public.audit_logs;
DROP POLICY promotions_events_owner_insert ON public.promotions_events;
DROP POLICY promotions_events_owner_update ON public.promotions_events;
DROP POLICY promotions_events_admin_write ON public.promotions_events;
DROP POLICY notifications_recipient_only ON public.notifications;

REVOKE ALL ON FUNCTION public.current_user_role(), public.is_match_organizer(uuid, uuid),
  public.is_confirmed_match_member(uuid, uuid), public.is_facility_owner(uuid, uuid),
  public.enforce_booking_update_invariants(), public.provision_account_profile(),
  public.protect_profile_identity(), public.protect_match_identity(),
  public.protect_match_invitation_identity(), public.protect_booking_payment_fields(),
  public.protect_facility_verification(), public.get_match_tier3_details(uuid),
  public.submit_contact_request(text, text, text, text), public.list_bookable_slots(uuid, date, integer),
  public.reserve_published_slot(uuid, text), public.reserve_published_slot_summary(uuid, text),
  public.save_published_slot(uuid, timestamp, integer, integer, uuid), public.list_public_players(integer),
  public.list_own_published_slot_facilities(), public.get_match_participation_summary(uuid)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.get_match_tier3_details(uuid),
  public.get_match_participation_summary(uuid),
  public.save_published_slot(uuid, timestamp, integer, integer, uuid),
  public.reserve_published_slot_summary(uuid, text), public.list_own_published_slot_facilities() TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_contact_request(text, text, text, text),
  public.list_bookable_slots(uuid, date, integer), public.list_public_players(integer) TO anon, authenticated;

COMMIT;
