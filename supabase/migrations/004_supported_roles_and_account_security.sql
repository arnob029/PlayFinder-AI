-- Forward correction for the installed 001?003 schema.
-- Keep retired accounts suspended and retain their user IDs and associated records.
BEGIN;

INSERT INTO public.roles (role_key, description) VALUES
  ('player', 'Player'), ('owner', 'Turf Owner'), ('super_admin', 'Super Admin')
ON CONFLICT (role_key) DO NOTHING;

UPDATE public.profiles SET role_key = 'player', account_status = 'suspended'
WHERE role_key NOT IN ('player', 'owner', 'super_admin');

DELETE FROM public.roles WHERE role_key NOT IN ('player', 'owner', 'super_admin');
ALTER TABLE public.roles DROP CONSTRAINT roles_role_key_check;
ALTER TABLE public.roles ADD CONSTRAINT roles_role_key_check
  CHECK (role_key IN ('player', 'owner', 'super_admin'));
ALTER TABLE public.misconduct_reports RENAME COLUMN assigned_moderator_id TO assigned_admin_id;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT role_key FROM public.profiles
  WHERE id = auth.uid() AND account_status = 'active';
$$;

DROP POLICY IF EXISTS profiles_self_select ON public.profiles;
CREATE POLICY profiles_self_select ON public.profiles
  FOR SELECT USING (
    id = auth.uid()
    OR public.current_user_role() = 'super_admin'
  );

DROP POLICY IF EXISTS facilities_public_select ON public.facilities;
CREATE POLICY facilities_public_select ON public.facilities
  FOR SELECT USING (
    verification_status IN ('active', 'under_construction')
    OR owner_id = auth.uid()
    OR public.current_user_role() = 'super_admin'
  );

DROP POLICY IF EXISTS matches_select ON public.matches;
CREATE POLICY matches_select ON public.matches
  FOR SELECT USING (
    (status IN ('Open', 'Recruiting', 'Full', 'Ready') AND starts_at > now())
    OR organizer_id = auth.uid()
    OR public.is_confirmed_match_member(id, auth.uid())
    OR public.current_user_role() = 'super_admin'
  );

DROP POLICY IF EXISTS reviews_public_select ON public.reviews;
CREATE POLICY reviews_public_select ON public.reviews
  FOR SELECT USING (status = 'Published' OR public.current_user_role() = 'super_admin');

DROP POLICY IF EXISTS misconduct_select ON public.misconduct_reports;
CREATE POLICY misconduct_select ON public.misconduct_reports
  FOR SELECT USING (
    reporter_id = auth.uid()
    OR public.current_user_role() = 'super_admin'
  );

DROP POLICY IF EXISTS misconduct_moderate ON public.misconduct_reports;
CREATE POLICY misconduct_moderate ON public.misconduct_reports
  FOR UPDATE USING (public.current_user_role() = 'super_admin');

DROP POLICY IF EXISTS audit_logs_admin_read ON public.audit_logs;
CREATE POLICY audit_logs_admin_read ON public.audit_logs
  FOR SELECT USING (public.current_user_role() = 'super_admin');

DROP POLICY IF EXISTS match_members_select ON public.match_members;
CREATE POLICY match_members_select ON public.match_members
  FOR SELECT USING (
    player_id = auth.uid()
    OR public.is_match_organizer(match_id, auth.uid())
    OR (
      status = 'Confirmed'
      AND public.is_confirmed_match_member(match_id, auth.uid())
    )
    OR public.current_user_role() = 'super_admin'
  );

DROP POLICY IF EXISTS match_members_player_join ON public.match_members;
CREATE POLICY match_members_player_join ON public.match_members
  FOR INSERT WITH CHECK (
    (
      player_id = auth.uid()
      AND status = 'Joined'
      AND EXISTS (
        SELECT 1 FROM public.matches m
        WHERE m.id = match_members.match_id
          AND m.status IN ('Open', 'Recruiting')
      )
    )
    OR public.is_match_organizer(match_id, auth.uid())
    OR public.current_user_role() = 'super_admin'
  );

DROP POLICY IF EXISTS match_members_player_leave ON public.match_members;
CREATE POLICY match_members_player_leave ON public.match_members
  FOR UPDATE USING (
    player_id = auth.uid()
    OR public.is_match_organizer(match_id, auth.uid())
    OR public.current_user_role() = 'super_admin'
  )
  WITH CHECK (
    (
      player_id = auth.uid()
      AND status = 'Left'
    )
    OR public.is_match_organizer(match_id, auth.uid())
    OR public.current_user_role() = 'super_admin'
  );

DROP POLICY IF EXISTS match_members_organizer_delete ON public.match_members;
CREATE POLICY match_members_organizer_delete ON public.match_members
  FOR DELETE USING (
    public.is_match_organizer(match_id, auth.uid())
    OR public.current_user_role() = 'super_admin'
  );

DROP POLICY IF EXISTS match_private_details_tier3_select ON public.match_private_details;
CREATE POLICY match_private_details_tier3_select ON public.match_private_details
  FOR SELECT TO authenticated USING (
    public.is_match_organizer(match_id, auth.uid())
    OR public.is_confirmed_match_member(match_id, auth.uid())
  );

DROP POLICY IF EXISTS match_private_details_organizer_write ON public.match_private_details;
CREATE POLICY match_private_details_organizer_write ON public.match_private_details
  FOR ALL TO authenticated USING (public.is_match_organizer(match_id, auth.uid()))
  WITH CHECK (public.is_match_organizer(match_id, auth.uid()));

DROP POLICY IF EXISTS matches_organizer_update ON public.matches;
CREATE POLICY matches_organizer_update ON public.matches
  FOR UPDATE USING (
    organizer_id = auth.uid()
    OR public.current_user_role() = 'super_admin'
  )
  WITH CHECK (
    (organizer_id = auth.uid())
    OR public.current_user_role() = 'super_admin'
  );

DROP POLICY IF EXISTS owners_select ON public.owners;
CREATE POLICY owners_select ON public.owners
  FOR SELECT USING (
    user_id = auth.uid()
    OR public.current_user_role() = 'super_admin'
  );

DROP POLICY IF EXISTS facility_images_select ON public.facility_images;
CREATE POLICY facility_images_select ON public.facility_images
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.facilities f
      WHERE f.id = facility_images.facility_id
        AND (
          f.verification_status IN ('active', 'under_construction')
          OR f.owner_id = auth.uid()
          OR public.current_user_role() = 'super_admin'
        )
    )
  );

DROP POLICY IF EXISTS facility_slot_configs_select ON public.facility_slot_configs;
CREATE POLICY facility_slot_configs_select ON public.facility_slot_configs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.facilities f
      WHERE f.id = facility_slot_configs.facility_id
        AND (
          f.verification_status IN ('active', 'under_construction')
          OR f.owner_id = auth.uid()
          OR public.current_user_role() = 'super_admin'
        )
    )
  );

DROP POLICY IF EXISTS facility_blocked_slots_select ON public.facility_blocked_slots;
CREATE POLICY facility_blocked_slots_select ON public.facility_blocked_slots
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.facilities f
      WHERE f.id = facility_blocked_slots.facility_id
        AND (
          f.verification_status = 'active'
          OR f.owner_id = auth.uid()
          OR public.current_user_role() = 'super_admin'
        )
    )
  );

DROP POLICY IF EXISTS match_invitations_select ON public.match_invitations;
CREATE POLICY match_invitations_select ON public.match_invitations
  FOR SELECT USING (
    inviter_id = auth.uid()
    OR invitee_id = auth.uid()
    OR public.is_match_organizer(match_id, auth.uid())
    OR public.current_user_role() = 'super_admin'
  );

DROP POLICY IF EXISTS promotions_events_select ON public.promotions_events;
CREATE POLICY promotions_events_select ON public.promotions_events
  FOR SELECT USING (
    status = 'Active'
    OR owner_id = auth.uid()
    OR public.current_user_role() = 'super_admin'
  );

DROP POLICY IF EXISTS facility_sports_public_select ON public.facility_sports;
CREATE POLICY facility_sports_public_select ON public.facility_sports
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.facilities f
      WHERE f.id = facility_sports.facility_id
        AND (
          f.verification_status IN ('active', 'under_construction')
          OR f.owner_id = auth.uid()
          OR public.current_user_role() = 'super_admin'
        )
    )
  );

DROP POLICY IF EXISTS facility_amenities_public_select ON public.facility_amenities;
CREATE POLICY facility_amenities_public_select ON public.facility_amenities
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.facilities f
      WHERE f.id = facility_amenities.facility_id
        AND (
          f.verification_status IN ('active', 'under_construction')
          OR f.owner_id = auth.uid()
          OR public.current_user_role() = 'super_admin'
        )
    )
  );

DROP POLICY IF EXISTS roles_admin_select ON public.roles;
CREATE POLICY roles_admin_select ON public.roles
  FOR SELECT USING (public.current_user_role() = 'super_admin');

DROP POLICY IF EXISTS audit_logs_admin_insert ON public.audit_logs;
CREATE POLICY audit_logs_admin_insert ON public.audit_logs
  FOR INSERT WITH CHECK (
    actor_id = auth.uid()
    AND public.current_user_role() = 'super_admin'
  );

DROP POLICY IF EXISTS profiles_self_update ON public.profiles;
CREATE POLICY profiles_self_update ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid() AND public.current_user_role() IS NOT NULL)
  WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS profiles_admin_update ON public.profiles;
CREATE POLICY profiles_admin_update ON public.profiles
  FOR UPDATE TO authenticated
  USING (public.current_user_role() = 'super_admin')
  WITH CHECK (public.current_user_role() = 'super_admin');

CREATE OR REPLACE FUNCTION public.get_match_tier3_details(p_match_id uuid)
RETURNS TABLE (
  match_id uuid,
  booking_id uuid,
  exact_venue_details text,
  meeting_instructions text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required for Tier 3 match details' USING ERRCODE = '42501';
  END IF;

  IF NOT (
    public.is_match_organizer(p_match_id, auth.uid())
    OR public.is_confirmed_match_member(p_match_id, auth.uid())
  ) THEN
    RAISE EXCEPTION 'Forbidden: confirmed participant or organizer access required' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    COALESCE(mpd.match_id, m.id) AS match_id,
    CASE WHEN mpd.match_id IS NULL THEN m.booking_id ELSE mpd.booking_id END AS booking_id,
    CASE WHEN mpd.match_id IS NULL THEN m.exact_venue_details ELSE mpd.exact_venue_details END AS exact_venue_details,
    CASE WHEN mpd.match_id IS NULL THEN m.meeting_instructions ELSE mpd.meeting_instructions END AS meeting_instructions
  FROM public.matches m
  LEFT JOIN public.match_private_details mpd ON mpd.match_id = m.id
  WHERE m.id = p_match_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_match_tier3_details(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_match_tier3_details(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.is_match_organizer(p_match_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT p_user_id = auth.uid() AND public.current_user_role() IS NOT NULL
    AND EXISTS (SELECT 1 FROM public.matches WHERE id = p_match_id AND organizer_id = p_user_id);
$$;

CREATE OR REPLACE FUNCTION public.is_confirmed_match_member(p_match_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT public.current_user_role() IS NOT NULL
    AND (
      p_user_id = auth.uid()
      OR public.is_match_organizer(p_match_id, auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.match_members
        WHERE match_id = p_match_id AND player_id = auth.uid() AND status = 'Confirmed'
      )
    )
    AND EXISTS (
      SELECT 1 FROM public.match_members
      WHERE match_id = p_match_id AND player_id = p_user_id AND status = 'Confirmed'
    );
$$;

CREATE OR REPLACE FUNCTION public.is_facility_owner(p_facility_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT p_user_id = auth.uid() AND public.current_user_role() = 'owner'
    AND EXISTS (SELECT 1 FROM public.facilities WHERE id = p_facility_id AND owner_id = p_user_id);
$$;

REVOKE EXECUTE ON FUNCTION public.current_user_role(), public.is_match_organizer(uuid, uuid),
  public.is_confirmed_match_member(uuid, uuid), public.is_facility_owner(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_role(), public.is_match_organizer(uuid, uuid),
  public.is_confirmed_match_member(uuid, uuid), public.is_facility_owner(uuid, uuid) TO anon, authenticated;

CREATE FUNCTION public.provision_account_profile()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  requested_role text := NEW.raw_user_meta_data ->> 'registration_role';
  account_name text := btrim(NEW.raw_user_meta_data ->> 'account_name');
  display_name text := btrim(NEW.raw_user_meta_data ->> 'display_name');
  profile_username text;
BEGIN
  -- Explicitly provision imported/system accounts separately.
  IF requested_role IS NULL THEN
    RETURN NEW;
  END IF;
  IF requested_role NOT IN ('player', 'owner')
    OR coalesce(length(display_name), 0) NOT BETWEEN 1 AND 100
    OR coalesce(length(account_name), 0) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Invalid public account profile' USING ERRCODE = '23514';
  END IF;
  IF requested_role = 'player' THEN
    IF account_name !~ '^[A-Za-z0-9_]{3,32}$' THEN
      RAISE EXCEPTION 'Invalid username' USING ERRCODE = '23514';
    END IF;
    profile_username := lower(account_name);
  ELSE
    profile_username := 'owner-' || NEW.id::text;
  END IF;

  INSERT INTO public.profiles (id, username, display_name, role_key)
  VALUES (NEW.id, profile_username, display_name, requested_role);
  IF requested_role = 'owner' THEN
    INSERT INTO public.owners (user_id, business_name) VALUES (NEW.id, account_name);
  ELSE
    INSERT INTO public.player_profiles (user_id) VALUES (NEW.id);
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.provision_account_profile() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_provision_account_profile
  AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.provision_account_profile();

DROP POLICY IF EXISTS profiles_self_insert ON public.profiles;
CREATE FUNCTION public.protect_profile_identity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND (
    NEW.id IS DISTINCT FROM OLD.id OR NEW.role_key IS DISTINCT FROM OLD.role_key OR
    (NEW.account_status IS DISTINCT FROM OLD.account_status AND
      public.current_user_role() IS DISTINCT FROM 'super_admin')
  ) THEN
    RAISE EXCEPTION 'Protected account fields' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_profile_identity BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_identity();

DROP POLICY IF EXISTS matches_organizer_insert ON public.matches;
CREATE POLICY matches_organizer_insert ON public.matches
  FOR INSERT TO authenticated WITH CHECK (
    organizer_id = auth.uid() AND public.current_user_role() = 'player'
    AND status IN ('Draft', 'Open', 'Recruiting')
  );

CREATE FUNCTION public.protect_match_identity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND (
    NEW.id IS DISTINCT FROM OLD.id OR NEW.organizer_id IS DISTINCT FROM OLD.organizer_id OR
    (NEW.status IS DISTINCT FROM OLD.status AND (NEW.status = 'Verified' OR OLD.status = 'Verified')
      AND public.current_user_role() IS DISTINCT FROM 'super_admin')
  ) THEN
    RAISE EXCEPTION 'Protected match identity or verification state' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_match_identity BEFORE UPDATE ON public.matches
  FOR EACH ROW EXECUTE FUNCTION public.protect_match_identity();

CREATE FUNCTION public.protect_match_invitation_identity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND (
    NEW.id IS DISTINCT FROM OLD.id OR NEW.match_id IS DISTINCT FROM OLD.match_id OR
    NEW.inviter_id IS DISTINCT FROM OLD.inviter_id OR NEW.invitee_id IS DISTINCT FROM OLD.invitee_id OR
    OLD.status <> 'Pending'
  ) THEN
    RAISE EXCEPTION 'Protected invitation fields or state' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_match_invitation_identity BEFORE UPDATE ON public.match_invitations
  FOR EACH ROW EXECUTE FUNCTION public.protect_match_invitation_identity();

CREATE FUNCTION public.protect_booking_payment_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF public.current_user_role() IS DISTINCT FROM 'player'
      OR NEW.payment_status IS NOT NULL OR NEW.payment_provider IS NOT NULL
      OR NEW.payment_reference IS NOT NULL THEN
      RAISE EXCEPTION 'Invalid booking account or payment fields' USING ERRCODE = '42501';
    END IF;
  ELSIF NEW.id IS DISTINCT FROM OLD.id
    OR NEW.facility_id IS DISTINCT FROM OLD.facility_id
    OR NEW.player_id IS DISTINCT FROM OLD.player_id
    OR NEW.starts_at IS DISTINCT FROM OLD.starts_at
    OR NEW.ends_at IS DISTINCT FROM OLD.ends_at
    OR NEW.duration_min IS DISTINCT FROM OLD.duration_min
    OR NEW.booking_mode IS DISTINCT FROM OLD.booking_mode
    OR NEW.booked_price_paisa IS DISTINCT FROM OLD.booked_price_paisa
    OR NEW.currency IS DISTINCT FROM OLD.currency
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
    OR NEW.payment_status IS DISTINCT FROM OLD.payment_status
    OR NEW.payment_provider IS DISTINCT FROM OLD.payment_provider
    OR NEW.payment_reference IS DISTINCT FROM OLD.payment_reference THEN
    RAISE EXCEPTION 'Protected booking snapshot or payment fields' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_booking_payment_fields BEFORE INSERT OR UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.protect_booking_payment_fields();

CREATE FUNCTION public.protect_facility_verification()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.current_user_role() = 'super_admin' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.verification_status <> 'pending_verification' THEN
      RAISE EXCEPTION 'New facilities require verification' USING ERRCODE = '42501';
    END IF;
  ELSIF NEW.verification_status IS DISTINCT FROM OLD.verification_status THEN
    RAISE EXCEPTION 'Protected facility verification status' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_facility_verification BEFORE INSERT OR UPDATE ON public.facilities
  FOR EACH ROW EXECUTE FUNCTION public.protect_facility_verification();

COMMIT;
