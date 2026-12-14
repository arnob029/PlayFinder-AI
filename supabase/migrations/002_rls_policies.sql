-- PlayFinder AI — Row Level Security Policies (Phase 10 Coordination)

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_sport_positions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.owners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facility_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facility_slot_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facility_blocked_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_match_ai_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promotions_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.misconduct_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper function: current user's role
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT role_key FROM public.profiles WHERE id = auth.uid();
$$;

-- Profiles: users manage own private profile; public queries must go through a zero-PII view
CREATE POLICY profiles_self_select ON public.profiles
  FOR SELECT USING (
    id = auth.uid()
    OR public.current_user_role() IN ('super_admin', 'moderator')
  );

CREATE POLICY profiles_self_update ON public.profiles
  FOR UPDATE USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role_key = (SELECT role_key FROM public.profiles WHERE id = auth.uid()));

-- Player profiles & positions: public readable (contains zero email/phone/address)
CREATE POLICY player_profiles_public_select ON public.player_profiles
  FOR SELECT USING (true);

CREATE POLICY player_profiles_self_write ON public.player_profiles
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY player_positions_public_select ON public.player_sport_positions
  FOR SELECT USING (true);

CREATE POLICY player_positions_self_write ON public.player_sport_positions
  FOR ALL USING (player_id = auth.uid()) WITH CHECK (player_id = auth.uid());

-- Facilities: active/under_construction public; owners manage own facilities; admins manage all
CREATE POLICY facilities_public_select ON public.facilities
  FOR SELECT USING (
    verification_status IN ('active', 'under_construction')
    OR owner_id = auth.uid()
    OR public.current_user_role() IN ('super_admin', 'moderator')
  );

CREATE POLICY facilities_owner_write ON public.facilities
  FOR ALL USING (
    owner_id = auth.uid()
    OR public.current_user_role() = 'super_admin'
  )
  WITH CHECK (
    owner_id = auth.uid()
    OR public.current_user_role() = 'super_admin'
  );

-- Bookings: players read/create/cancel own; facility owners read/respond for their facilities; super_admin reads all
CREATE POLICY bookings_select ON public.bookings
  FOR SELECT USING (
    player_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.facilities f
      WHERE f.id = bookings.facility_id AND f.owner_id = auth.uid()
    )
    OR public.current_user_role() = 'super_admin'
  );

CREATE POLICY bookings_player_insert ON public.bookings
  FOR INSERT WITH CHECK (player_id = auth.uid());

CREATE POLICY bookings_update ON public.bookings
  FOR UPDATE USING (
    player_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.facilities f
      WHERE f.id = bookings.facility_id AND f.owner_id = auth.uid()
    )
    OR public.current_user_role() = 'super_admin'
  );

-- Matches: Open/Recruiting & Full/Ready publicly discoverable; Draft/private visible to organizer & confirmed members
-- NOTE: Server/view layer strips exact_venue_details and meeting_instructions unless Tier 3 (organizer or Confirmed member).
CREATE POLICY matches_select ON public.matches
  FOR SELECT USING (
    status IN ('Open', 'Recruiting', 'Full', 'Ready')
    OR organizer_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.match_members mm
      WHERE mm.match_id = matches.id AND mm.player_id = auth.uid() AND mm.status = 'Confirmed'
    )
    OR public.current_user_role() IN ('super_admin', 'moderator')
  );

CREATE POLICY matches_organizer_write ON public.matches
  FOR ALL USING (
    organizer_id = auth.uid()
    OR public.current_user_role() IN ('super_admin', 'moderator')
  )
  WITH CHECK (
    organizer_id = auth.uid()
    OR public.current_user_role() IN ('super_admin', 'moderator')
  );

-- Match members: confirmed members visible to Tier 3; unconfirmed visible only to organizer & self
CREATE POLICY match_members_select ON public.match_members
  FOR SELECT USING (
    player_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.matches m
      WHERE m.id = match_members.match_id AND m.organizer_id = auth.uid()
    )
    OR (
      status = 'Confirmed'
      AND EXISTS (
        SELECT 1 FROM public.match_members self_mm
        WHERE self_mm.match_id = match_members.match_id
          AND self_mm.player_id = auth.uid()
          AND self_mm.status = 'Confirmed'
      )
    )
  );

-- Notifications: recipient only
CREATE POLICY notifications_recipient_only ON public.notifications
  FOR ALL USING (recipient_id = auth.uid()) WITH CHECK (recipient_id = auth.uid());

-- Reviews: only verified participants of Verified matches can insert
CREATE POLICY reviews_public_select ON public.reviews
  FOR SELECT USING (status = 'Published' OR public.current_user_role() IN ('super_admin', 'moderator'));

CREATE POLICY reviews_verified_participant_insert ON public.reviews
  FOR INSERT WITH CHECK (
    reviewer_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.matches m
      WHERE m.id = reviews.match_id AND m.status = 'Verified'
    )
    AND EXISTS (
      SELECT 1 FROM public.match_members mm1
      WHERE mm1.match_id = reviews.match_id AND mm1.player_id = auth.uid() AND mm1.status = 'Confirmed'
    )
    AND EXISTS (
      SELECT 1 FROM public.match_members mm2
      WHERE mm2.match_id = reviews.match_id AND mm2.player_id = reviews.reviewed_player_id AND mm2.status = 'Confirmed'
    )
  );

-- Misconduct reports: reporter, moderator, super_admin (never publicly exposed)
CREATE POLICY misconduct_select ON public.misconduct_reports
  FOR SELECT USING (
    reporter_id = auth.uid()
    OR public.current_user_role() IN ('super_admin', 'moderator')
  );

CREATE POLICY misconduct_insert ON public.misconduct_reports
  FOR INSERT WITH CHECK (reporter_id = auth.uid());

CREATE POLICY misconduct_moderate ON public.misconduct_reports
  FOR UPDATE USING (public.current_user_role() IN ('super_admin', 'moderator'));

-- Audit logs: append-only for admins/moderators; immutable (no UPDATE/DELETE)
CREATE POLICY audit_logs_admin_read ON public.audit_logs
  FOR SELECT USING (public.current_user_role() IN ('super_admin', 'moderator'));
