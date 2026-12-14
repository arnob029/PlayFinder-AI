-- PlayFinder AI — Corrective Security & RLS Migration
-- Migration order: 001_initial_schema.sql -> 002_rls_policies.sql -> 003_security_rls_fixes.sql
-- Non-destructive: does NOT drop existing tables or delete data.
-- Fixes:
--   A. Self-referential RLS recursion in match_members_select
--   B. Tier 3 venue privacy exposure (exact_venue_details, meeting_instructions, booking_id)
--   C. Missing WITH CHECK & column/status invariants on bookings_update & bookings_player_insert
--   D. Policies for all 7 RLS-enabled tables missing policies + profiles/lookup/audit safeguards

-- =============================================================================
-- 1. Hardened SECURITY DEFINER Helper Functions (prevent RLS recursion & search_path hijacking)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT role_key FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_match_organizer(p_match_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.matches m
    WHERE m.id = p_match_id
      AND m.organizer_id = p_user_id
  );
$$;

CREATE OR REPLACE FUNCTION public.is_confirmed_match_member(p_match_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.match_members mm
    WHERE mm.match_id = p_match_id
      AND mm.player_id = p_user_id
      AND mm.status = 'Confirmed'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_facility_owner(p_facility_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.facilities f
    WHERE f.id = p_facility_id
      AND f.owner_id = p_user_id
  );
$$;

-- =============================================================================
-- 2. Finding A: Fix Self-Referential RLS Recursion in match_members
-- =============================================================================

DROP POLICY IF EXISTS match_members_select ON public.match_members;

CREATE POLICY match_members_select ON public.match_members
  FOR SELECT USING (
    player_id = auth.uid()
    OR public.is_match_organizer(match_id, auth.uid())
    OR (
      status = 'Confirmed'
      AND public.is_confirmed_match_member(match_id, auth.uid())
    )
    OR public.current_user_role() IN ('super_admin', 'moderator')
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
    OR public.current_user_role() IN ('super_admin', 'moderator')
  );

DROP POLICY IF EXISTS match_members_player_leave ON public.match_members;
CREATE POLICY match_members_player_leave ON public.match_members
  FOR UPDATE USING (
    player_id = auth.uid()
    OR public.is_match_organizer(match_id, auth.uid())
    OR public.current_user_role() IN ('super_admin', 'moderator')
  )
  WITH CHECK (
    (
      player_id = auth.uid()
      AND status = 'Left'
    )
    OR public.is_match_organizer(match_id, auth.uid())
    OR public.current_user_role() IN ('super_admin', 'moderator')
  );

DROP POLICY IF EXISTS match_members_organizer_delete ON public.match_members;
CREATE POLICY match_members_organizer_delete ON public.match_members
  FOR DELETE USING (
    public.is_match_organizer(match_id, auth.uid())
    OR public.current_user_role() IN ('super_admin', 'moderator')
  );

-- =============================================================================
-- 3. Finding B: Protect Tier 3 Venue Privacy (exact_venue_details, meeting_instructions, booking_id)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.match_private_details (
  match_id uuid PRIMARY KEY REFERENCES public.matches(id) ON DELETE CASCADE,
  booking_id uuid REFERENCES public.bookings(id) ON DELETE SET NULL,
  exact_venue_details text,
  meeting_instructions text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Non-destructive backfill of any existing Tier 3 data
INSERT INTO public.match_private_details (match_id, booking_id, exact_venue_details, meeting_instructions)
SELECT id, booking_id, exact_venue_details, meeting_instructions
FROM public.matches
WHERE booking_id IS NOT NULL
   OR exact_venue_details IS NOT NULL
   OR meeting_instructions IS NOT NULL
ON CONFLICT (match_id) DO NOTHING;

ALTER TABLE public.match_private_details ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS match_private_details_tier3_select ON public.match_private_details;
CREATE POLICY match_private_details_tier3_select ON public.match_private_details
  FOR SELECT USING (
    public.is_match_organizer(match_id, auth.uid())
    OR public.is_confirmed_match_member(match_id, auth.uid())
    OR public.current_user_role() IN ('super_admin', 'moderator')
  );

DROP POLICY IF EXISTS match_private_details_organizer_write ON public.match_private_details;
CREATE POLICY match_private_details_organizer_write ON public.match_private_details
  FOR ALL USING (
    public.is_match_organizer(match_id, auth.uid())
    OR public.current_user_role() IN ('super_admin', 'moderator')
  )
  WITH CHECK (
    public.is_match_organizer(match_id, auth.uid())
    OR public.current_user_role() IN ('super_admin', 'moderator')
  );

-- Restrict column-level SELECT on public.matches so direct PostgREST queries
-- cannot read legacy exact_venue_details, meeting_instructions, or booking_id.
REVOKE SELECT ON public.matches FROM anon, authenticated;
GRANT SELECT (
  id,
  organizer_id,
  sport_id,
  title,
  division,
  district,
  area,
  starts_at,
  ends_at,
  iana_timezone,
  required_players,
  skill_level,
  status,
  position_requirements,
  description,
  created_at,
  updated_at
) ON public.matches TO anon, authenticated;

-- Tighten matches_organizer_write to prevent organizer_id spoofing
DROP POLICY IF EXISTS matches_organizer_write ON public.matches;
DROP POLICY IF EXISTS matches_organizer_insert ON public.matches;
DROP POLICY IF EXISTS matches_organizer_update ON public.matches;
DROP POLICY IF EXISTS matches_organizer_delete ON public.matches;

CREATE POLICY matches_organizer_insert ON public.matches
  FOR INSERT WITH CHECK (
    organizer_id = auth.uid()
    AND public.current_user_role() = 'player'
  );

CREATE POLICY matches_organizer_update ON public.matches
  FOR UPDATE USING (
    organizer_id = auth.uid()
    OR public.current_user_role() IN ('super_admin', 'moderator')
  )
  WITH CHECK (
    (organizer_id = auth.uid())
    OR public.current_user_role() IN ('super_admin', 'moderator')
  );

CREATE POLICY matches_organizer_delete ON public.matches
  FOR DELETE USING (
    organizer_id = auth.uid()
    OR public.current_user_role() = 'super_admin'
  );

-- Server-verified RPC for fetching Tier 3 match details only for authorized viewers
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
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required for Tier 3 match details' USING ERRCODE = '42501';
  END IF;

  IF NOT (
    public.is_match_organizer(p_match_id, auth.uid())
    OR public.is_confirmed_match_member(p_match_id, auth.uid())
    OR public.current_user_role() IN ('super_admin', 'moderator')
  ) THEN
    RAISE EXCEPTION 'Forbidden: confirmed participant or organizer access required' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    COALESCE(mpd.match_id, m.id) AS match_id,
    COALESCE(mpd.booking_id, m.booking_id) AS booking_id,
    COALESCE(mpd.exact_venue_details, m.exact_venue_details) AS exact_venue_details,
    COALESCE(mpd.meeting_instructions, m.meeting_instructions) AS meeting_instructions
  FROM public.matches m
  LEFT JOIN public.match_private_details mpd ON mpd.match_id = m.id
  WHERE m.id = p_match_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_match_tier3_details(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_match_tier3_details(uuid) TO authenticated;

-- =============================================================================
-- 4. Finding C: Strict WITH CHECK & Column-Immutability Invariants on bookings
-- =============================================================================

DROP POLICY IF EXISTS bookings_player_insert ON public.bookings;
CREATE POLICY bookings_player_insert ON public.bookings
  FOR INSERT WITH CHECK (
    player_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.facilities f
      WHERE f.id = bookings.facility_id
        AND f.verification_status = 'active'
        AND f.facility_type <> 'public_playground'
        AND f.booking_mode = bookings.booking_mode
        AND (
          (bookings.booking_mode = 'request' AND bookings.status = 'Pending')
          OR (bookings.booking_mode = 'instant' AND bookings.status = 'Confirmed')
        )
    )
  );

DROP POLICY IF EXISTS bookings_update ON public.bookings;
DROP POLICY IF EXISTS bookings_player_cancel ON public.bookings;
DROP POLICY IF EXISTS bookings_owner_respond ON public.bookings;
DROP POLICY IF EXISTS bookings_super_admin_update ON public.bookings;

CREATE POLICY bookings_player_cancel ON public.bookings
  FOR UPDATE USING (
    player_id = auth.uid()
    AND status IN ('Pending', 'Confirmed')
  )
  WITH CHECK (
    player_id = auth.uid()
    AND status = 'Cancelled'
  );

CREATE POLICY bookings_owner_respond ON public.bookings
  FOR UPDATE USING (
    public.is_facility_owner(facility_id, auth.uid())
  )
  WITH CHECK (
    public.is_facility_owner(facility_id, auth.uid())
    AND status IN ('Confirmed', 'Rejected', 'Cancelled', 'Completed')
  );

CREATE POLICY bookings_super_admin_update ON public.bookings
  FOR UPDATE USING (
    public.current_user_role() = 'super_admin'
  )
  WITH CHECK (
    public.current_user_role() = 'super_admin'
  );

CREATE OR REPLACE FUNCTION public.enforce_booking_update_invariants()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role text;
  v_is_owner boolean;
BEGIN
  -- Allow privileged postgres/service_role migrations or maintenance
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  v_role := public.current_user_role();
  IF v_role = 'super_admin' THEN
    RETURN NEW;
  END IF;

  -- Prevent tampering with immutable booking snapshot fields
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.facility_id IS DISTINCT FROM OLD.facility_id
     OR NEW.player_id IS DISTINCT FROM OLD.player_id
     OR NEW.starts_at IS DISTINCT FROM OLD.starts_at
     OR NEW.ends_at IS DISTINCT FROM OLD.ends_at
     OR NEW.duration_min IS DISTINCT FROM OLD.duration_min
     OR NEW.booking_mode IS DISTINCT FROM OLD.booking_mode
     OR NEW.booked_price_paisa IS DISTINCT FROM OLD.booked_price_paisa
     OR NEW.currency IS DISTINCT FROM OLD.currency
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Protected booking snapshot fields cannot be modified' USING ERRCODE = '42501';
  END IF;

  v_is_owner := public.is_facility_owner(OLD.facility_id, auth.uid());

  IF v_is_owner THEN
    IF NOT (
      (OLD.status = 'Pending' AND NEW.status IN ('Confirmed', 'Rejected'))
      OR (OLD.status = 'Confirmed' AND NEW.status IN ('Cancelled', 'Completed'))
    ) THEN
      RAISE EXCEPTION 'Invalid owner booking status transition: % -> %', OLD.status, NEW.status USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF OLD.player_id = auth.uid() THEN
    IF NOT (OLD.status IN ('Pending', 'Confirmed') AND NEW.status = 'Cancelled') THEN
      RAISE EXCEPTION 'Players may only cancel Pending or Confirmed bookings' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Unauthorized booking update' USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_booking_update_invariants ON public.bookings;
CREATE TRIGGER trg_enforce_booking_update_invariants
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_booking_update_invariants();

-- =============================================================================
-- 5. Finding D: Minimum Appropriate Policies for All 7 Uncovered RLS Tables
-- =============================================================================

-- 5.1 public.owners
DROP POLICY IF EXISTS owners_select ON public.owners;
CREATE POLICY owners_select ON public.owners
  FOR SELECT USING (
    user_id = auth.uid()
    OR public.current_user_role() IN ('super_admin', 'moderator')
  );

DROP POLICY IF EXISTS owners_self_insert ON public.owners;
CREATE POLICY owners_self_insert ON public.owners
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
    AND public.current_user_role() = 'owner'
  );

DROP POLICY IF EXISTS owners_self_update ON public.owners;
CREATE POLICY owners_self_update ON public.owners
  FOR UPDATE USING (
    user_id = auth.uid()
    OR public.current_user_role() = 'super_admin'
  )
  WITH CHECK (
    user_id = auth.uid()
    OR public.current_user_role() = 'super_admin'
  );

-- 5.2 public.facility_images
DROP POLICY IF EXISTS facility_images_select ON public.facility_images;
CREATE POLICY facility_images_select ON public.facility_images
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.facilities f
      WHERE f.id = facility_images.facility_id
        AND (
          f.verification_status IN ('active', 'under_construction')
          OR f.owner_id = auth.uid()
          OR public.current_user_role() IN ('super_admin', 'moderator')
        )
    )
  );

DROP POLICY IF EXISTS facility_images_owner_write ON public.facility_images;
CREATE POLICY facility_images_owner_write ON public.facility_images
  FOR ALL USING (
    public.is_facility_owner(facility_id, auth.uid())
    OR public.current_user_role() = 'super_admin'
  )
  WITH CHECK (
    public.is_facility_owner(facility_id, auth.uid())
    OR public.current_user_role() = 'super_admin'
  );

-- 5.3 public.facility_slot_configs
DROP POLICY IF EXISTS facility_slot_configs_select ON public.facility_slot_configs;
CREATE POLICY facility_slot_configs_select ON public.facility_slot_configs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.facilities f
      WHERE f.id = facility_slot_configs.facility_id
        AND (
          f.verification_status IN ('active', 'under_construction')
          OR f.owner_id = auth.uid()
          OR public.current_user_role() IN ('super_admin', 'moderator')
        )
    )
  );

DROP POLICY IF EXISTS facility_slot_configs_owner_write ON public.facility_slot_configs;
CREATE POLICY facility_slot_configs_owner_write ON public.facility_slot_configs
  FOR ALL USING (
    public.is_facility_owner(facility_id, auth.uid())
    OR public.current_user_role() = 'super_admin'
  )
  WITH CHECK (
    public.is_facility_owner(facility_id, auth.uid())
    OR public.current_user_role() = 'super_admin'
  );

-- 5.4 public.facility_blocked_slots
DROP POLICY IF EXISTS facility_blocked_slots_select ON public.facility_blocked_slots;
CREATE POLICY facility_blocked_slots_select ON public.facility_blocked_slots
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.facilities f
      WHERE f.id = facility_blocked_slots.facility_id
        AND (
          f.verification_status = 'active'
          OR f.owner_id = auth.uid()
          OR public.current_user_role() IN ('super_admin', 'moderator')
        )
    )
  );

DROP POLICY IF EXISTS facility_blocked_slots_owner_write ON public.facility_blocked_slots;
CREATE POLICY facility_blocked_slots_owner_write ON public.facility_blocked_slots
  FOR ALL USING (
    public.is_facility_owner(facility_id, auth.uid())
    OR public.current_user_role() = 'super_admin'
  )
  WITH CHECK (
    public.is_facility_owner(facility_id, auth.uid())
    OR public.current_user_role() = 'super_admin'
  );

-- 5.5 public.match_invitations
DROP POLICY IF EXISTS match_invitations_select ON public.match_invitations;
CREATE POLICY match_invitations_select ON public.match_invitations
  FOR SELECT USING (
    inviter_id = auth.uid()
    OR invitee_id = auth.uid()
    OR public.is_match_organizer(match_id, auth.uid())
    OR public.current_user_role() IN ('super_admin', 'moderator')
  );

DROP POLICY IF EXISTS match_invitations_organizer_insert ON public.match_invitations;
CREATE POLICY match_invitations_organizer_insert ON public.match_invitations
  FOR INSERT WITH CHECK (
    inviter_id = auth.uid()
    AND public.is_match_organizer(match_id, auth.uid())
    AND status = 'Pending'
  );

DROP POLICY IF EXISTS match_invitations_respond_update ON public.match_invitations;
CREATE POLICY match_invitations_respond_update ON public.match_invitations
  FOR UPDATE USING (
    invitee_id = auth.uid()
    OR inviter_id = auth.uid()
    OR public.is_match_organizer(match_id, auth.uid())
  )
  WITH CHECK (
    (invitee_id = auth.uid() AND status IN ('Accepted', 'Declined'))
    OR ((inviter_id = auth.uid() OR public.is_match_organizer(match_id, auth.uid())) AND status = 'Cancelled')
  );

-- 5.6 public.post_match_ai_feedback
DROP POLICY IF EXISTS post_match_ai_feedback_select ON public.post_match_ai_feedback;
CREATE POLICY post_match_ai_feedback_select ON public.post_match_ai_feedback
  FOR SELECT USING (
    reviewer_id = auth.uid()
    OR public.current_user_role() = 'super_admin'
  );

DROP POLICY IF EXISTS post_match_ai_feedback_verified_insert ON public.post_match_ai_feedback;
CREATE POLICY post_match_ai_feedback_verified_insert ON public.post_match_ai_feedback
  FOR INSERT WITH CHECK (
    reviewer_id = auth.uid()
    AND reviewer_id <> teammate_id
    AND EXISTS (
      SELECT 1 FROM public.matches m
      WHERE m.id = post_match_ai_feedback.match_id
        AND m.status = 'Verified'
    )
    AND public.is_confirmed_match_member(match_id, auth.uid())
    AND public.is_confirmed_match_member(match_id, teammate_id)
  );

-- 5.7 public.promotions_events
DROP POLICY IF EXISTS promotions_events_select ON public.promotions_events;
CREATE POLICY promotions_events_select ON public.promotions_events
  FOR SELECT USING (
    status = 'Active'
    OR owner_id = auth.uid()
    OR public.current_user_role() IN ('super_admin', 'moderator')
  );

DROP POLICY IF EXISTS promotions_events_owner_insert ON public.promotions_events;
CREATE POLICY promotions_events_owner_insert ON public.promotions_events
  FOR INSERT WITH CHECK (
    owner_id = auth.uid()
    AND public.is_facility_owner(facility_id, auth.uid())
    AND status IN ('Pending', 'Draft')
  );

DROP POLICY IF EXISTS promotions_events_owner_update ON public.promotions_events;
CREATE POLICY promotions_events_owner_update ON public.promotions_events
  FOR UPDATE USING (
    owner_id = auth.uid()
  )
  WITH CHECK (
    owner_id = auth.uid()
    AND status IN ('Pending', 'Draft', 'Removed')
  );

DROP POLICY IF EXISTS promotions_events_admin_write ON public.promotions_events;
CREATE POLICY promotions_events_admin_write ON public.promotions_events
  FOR ALL USING (
    public.current_user_role() = 'super_admin'
  )
  WITH CHECK (
    public.current_user_role() = 'super_admin'
  );

-- =============================================================================
-- 6. Supporting Safeguards: Public Signup Role Lock, Lookup RLS & Audit Logs
-- =============================================================================

-- Prevent public self-registration as super_admin or moderator
DROP POLICY IF EXISTS profiles_self_insert ON public.profiles;
CREATE POLICY profiles_self_insert ON public.profiles
  FOR INSERT WITH CHECK (
    id = auth.uid()
    AND role_key IN ('player', 'owner')
    AND account_status = 'active'
  );

-- Lookup & junction tables RLS
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.amenities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facility_sports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facility_amenities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sports_public_select ON public.sports;
CREATE POLICY sports_public_select ON public.sports FOR SELECT USING (true);

DROP POLICY IF EXISTS amenities_public_select ON public.amenities;
CREATE POLICY amenities_public_select ON public.amenities FOR SELECT USING (true);

DROP POLICY IF EXISTS facility_sports_public_select ON public.facility_sports;
CREATE POLICY facility_sports_public_select ON public.facility_sports
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.facilities f
      WHERE f.id = facility_sports.facility_id
        AND (
          f.verification_status IN ('active', 'under_construction')
          OR f.owner_id = auth.uid()
          OR public.current_user_role() IN ('super_admin', 'moderator')
        )
    )
  );

DROP POLICY IF EXISTS facility_sports_owner_write ON public.facility_sports;
CREATE POLICY facility_sports_owner_write ON public.facility_sports
  FOR ALL USING (
    public.is_facility_owner(facility_id, auth.uid())
    OR public.current_user_role() = 'super_admin'
  )
  WITH CHECK (
    public.is_facility_owner(facility_id, auth.uid())
    OR public.current_user_role() = 'super_admin'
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
          OR public.current_user_role() IN ('super_admin', 'moderator')
        )
    )
  );

DROP POLICY IF EXISTS facility_amenities_owner_write ON public.facility_amenities;
CREATE POLICY facility_amenities_owner_write ON public.facility_amenities
  FOR ALL USING (
    public.is_facility_owner(facility_id, auth.uid())
    OR public.current_user_role() = 'super_admin'
  )
  WITH CHECK (
    public.is_facility_owner(facility_id, auth.uid())
    OR public.current_user_role() = 'super_admin'
  );

DROP POLICY IF EXISTS roles_admin_select ON public.roles;
CREATE POLICY roles_admin_select ON public.roles
  FOR SELECT USING (public.current_user_role() IN ('super_admin', 'moderator'));

DROP POLICY IF EXISTS permissions_admin_select ON public.permissions;
CREATE POLICY permissions_admin_select ON public.permissions
  FOR SELECT USING (public.current_user_role() = 'super_admin');

DROP POLICY IF EXISTS role_permissions_admin_select ON public.role_permissions;
CREATE POLICY role_permissions_admin_select ON public.role_permissions
  FOR SELECT USING (public.current_user_role() = 'super_admin');

-- Audit log append-only insert policy for admins/moderators (never UPDATE or DELETE)
DROP POLICY IF EXISTS audit_logs_admin_insert ON public.audit_logs;
CREATE POLICY audit_logs_admin_insert ON public.audit_logs
  FOR INSERT WITH CHECK (
    actor_id = auth.uid()
    AND public.current_user_role() IN ('super_admin', 'moderator')
  );
