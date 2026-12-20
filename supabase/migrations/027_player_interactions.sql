-- Draft; separate owner authorization required before any hosted application.
-- Adds Player-to-Player profile comments and free-form Player invitations (game, date, time, location,
-- optional listed facility or manual venue, optional message, optional booking context) on the existing
-- notification table. Existing tables, policies and match invitations are unchanged; the two community
-- notification functions are replaced with the same signatures so the new events appear in the inbox.
BEGIN;

CREATE TABLE public.player_profile_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_player_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
  status text NOT NULL DEFAULT 'Published' CHECK (status IN ('Published', 'Removed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (target_player_id <> author_id)
);
CREATE INDEX player_profile_comments_target ON public.player_profile_comments (target_player_id, created_at DESC, id DESC)
  WHERE status = 'Published';
CREATE INDEX player_profile_comments_author ON public.player_profile_comments (author_id, created_at DESC);
ALTER TABLE public.player_profile_comments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.player_profile_comments FROM PUBLIC, anon, authenticated;

CREATE TABLE public.player_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sport_id uuid NOT NULL REFERENCES public.sports(id) ON DELETE RESTRICT,
  play_date date NOT NULL,
  play_time time NOT NULL,
  location text NOT NULL CHECK (char_length(location) BETWEEN 1 AND 200),
  facility_id uuid REFERENCES public.facilities(id) ON DELETE SET NULL,
  manual_venue text CHECK (manual_venue IS NULL OR char_length(manual_venue) BETWEEN 1 AND 120),
  message text CHECK (message IS NULL OR char_length(message) BETWEEN 1 AND 500),
  booking_id uuid REFERENCES public.bookings(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Accepted', 'Declined', 'Cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  CHECK (sender_id <> receiver_id),
  CHECK (facility_id IS NULL OR manual_venue IS NULL)
);
CREATE UNIQUE INDEX player_invitations_one_pending ON public.player_invitations
  (sender_id, receiver_id, sport_id, play_date, play_time) WHERE status = 'Pending';
CREATE INDEX player_invitations_receiver ON public.player_invitations (receiver_id, created_at DESC);
CREATE INDEX player_invitations_sender ON public.player_invitations (sender_id, created_at DESC);
ALTER TABLE public.player_invitations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.player_invitations FROM PUBLIC, anon, authenticated;

-- Published comments on a visible Player's profile. A commenter's name is shown only when the commenter is
-- also visible in the community directory; otherwise the neutral name 'Player' is used.
CREATE FUNCTION public.list_player_profile_comments(p_username text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE target uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501'; END IF;
  SELECT p.id INTO target FROM public.profiles p
  WHERE p.username = lower(btrim(p_username))
    AND EXISTS (SELECT FROM app_private.community_public_players c WHERE c.username = p.username);
  IF target IS NULL THEN RETURN NULL; END IF;
  RETURN coalesce((SELECT jsonb_agg(x.row ORDER BY x.created_at DESC, x.id DESC) FROM (
    SELECT c.id, c.created_at, jsonb_build_object(
      'id', c.id,
      'author_name', CASE WHEN visible.username IS NOT NULL THEN ap.display_name ELSE 'Player' END,
      'author_username', visible.username,
      'body', c.body,
      'created_at', c.created_at) AS row
    FROM public.player_profile_comments c JOIN public.profiles ap ON ap.id = c.author_id
    LEFT JOIN app_private.community_public_players visible ON visible.username = ap.username
    WHERE c.target_player_id = target AND c.status = 'Published'
    ORDER BY c.created_at DESC, c.id DESC LIMIT 50) x), '[]'::jsonb);
END;
$$;

CREATE FUNCTION public.add_player_profile_comment(p_username text, p_body text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE actor uuid := auth.uid();
DECLARE target uuid;
DECLARE text_body text := btrim(p_body);
DECLARE comment_id uuid;
DECLARE made timestamptz;
DECLARE actor_name text;
BEGIN
  IF actor IS NULL OR app_private.active_role() IS DISTINCT FROM 'player' THEN
    RAISE EXCEPTION 'Active Player required' USING ERRCODE = '42501';
  END IF;
  SELECT p.id INTO target FROM public.profiles p
  WHERE p.username = lower(btrim(p_username)) AND p.id <> actor
    AND EXISTS (SELECT FROM app_private.community_public_players c WHERE c.username = p.username);
  IF target IS NULL THEN RAISE EXCEPTION 'Comment unavailable' USING ERRCODE = '42501'; END IF;
  IF text_body IS NULL OR char_length(text_body) NOT BETWEEN 1 AND 500 THEN
    RAISE EXCEPTION 'Invalid comment' USING ERRCODE = '22023', HINT = 'comment';
  END IF;
  IF (SELECT count(*) FROM public.player_profile_comments WHERE author_id = actor AND created_at > now() - interval '1 hour') >= 20 THEN
    RAISE EXCEPTION 'Too many comments' USING ERRCODE = '53400';
  END IF;
  INSERT INTO public.player_profile_comments (target_player_id, author_id, body)
  VALUES (target, actor, text_body) RETURNING id, created_at INTO comment_id, made;
  SELECT CASE WHEN EXISTS (SELECT FROM app_private.community_public_players c WHERE c.username = p.username)
    THEN p.display_name ELSE 'Player' END INTO actor_name FROM public.profiles p WHERE p.id = actor;
  RETURN jsonb_build_object('id', comment_id, 'author_name', actor_name,
    'author_username', (SELECT c.username FROM public.profiles p JOIN app_private.community_public_players c ON c.username = p.username WHERE p.id = actor),
    'body', text_body, 'created_at', made);
END;
$$;

-- Booking context comes only from the caller's own upcoming booking, never from client-supplied values.
CREATE FUNCTION public.get_my_booking_invitation_context(p_booking_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
  SELECT jsonb_build_object(
    'booking_id', b.id, 'facility_id', f.id, 'facility_name', f.name, 'facility_slug', f.slug,
    'location', f.display_address,
    'play_date', to_char(b.starts_at AT TIME ZONE f.iana_timezone, 'YYYY-MM-DD'),
    'play_time', to_char(b.starts_at AT TIME ZONE f.iana_timezone, 'HH24:MI'))
  FROM public.bookings b JOIN public.facilities f ON f.id = b.facility_id
  WHERE b.id = p_booking_id AND b.player_id = auth.uid() AND app_private.active_role() = 'player'
    AND b.status IN ('Pending', 'Confirmed') AND b.starts_at > now()
    AND f.verification_status IN ('active', 'under_construction');
$$;

CREATE FUNCTION public.send_player_invitation(p_username text, p_sport text, p_date date, p_time time,
  p_location text, p_facility_id uuid, p_manual_venue text, p_message text, p_booking_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE actor uuid := auth.uid();
DECLARE receiver uuid;
DECLARE sport uuid;
DECLARE place text := btrim(p_location);
DECLARE venue text := nullif(btrim(p_manual_venue), '');
DECLARE note text := nullif(btrim(p_message), '');
DECLARE booking public.bookings%ROWTYPE;
DECLARE facility_zone text;
DECLARE existing uuid;
DECLARE invitation uuid;
BEGIN
  IF actor IS NULL OR app_private.active_role() IS DISTINCT FROM 'player' THEN
    RAISE EXCEPTION 'Active Player required' USING ERRCODE = '42501';
  END IF;
  SELECT p.id INTO receiver FROM public.profiles p
  WHERE p.username = lower(btrim(p_username)) AND p.id <> actor
    AND EXISTS (SELECT FROM app_private.community_public_players c WHERE c.username = p.username);
  IF receiver IS NULL THEN RAISE EXCEPTION 'Invitation unavailable' USING ERRCODE = '42501'; END IF;

  SELECT s.id INTO sport FROM public.sports s WHERE s.slug = p_sport;
  IF sport IS NULL THEN RAISE EXCEPTION 'Invalid invitation' USING ERRCODE = '22023', HINT = 'game'; END IF;
  IF p_date IS NULL OR NOT isfinite(p_date) THEN RAISE EXCEPTION 'Invalid invitation' USING ERRCODE = '22023', HINT = 'date'; END IF;
  IF p_time IS NULL THEN RAISE EXCEPTION 'Invalid invitation' USING ERRCODE = '22023', HINT = 'time'; END IF;
  IF (p_date + p_time) AT TIME ZONE 'Asia/Dhaka' <= now() THEN
    RAISE EXCEPTION 'Invalid invitation' USING ERRCODE = '22023', HINT = 'past';
  END IF;
  IF place IS NULL OR char_length(place) NOT BETWEEN 1 AND 200 THEN
    RAISE EXCEPTION 'Invalid invitation' USING ERRCODE = '22023', HINT = 'location';
  END IF;
  IF char_length(venue) > 120 OR char_length(note) > 500 THEN
    RAISE EXCEPTION 'Invalid invitation' USING ERRCODE = '22023', HINT = 'length';
  END IF;

  IF p_facility_id IS NOT NULL THEN
    SELECT f.iana_timezone INTO facility_zone FROM public.facilities f
    WHERE f.id = p_facility_id AND f.verification_status IN ('active', 'under_construction');
    IF NOT FOUND OR venue IS NOT NULL THEN
      RAISE EXCEPTION 'Invalid invitation' USING ERRCODE = '22023', HINT = 'facility';
    END IF;
  END IF;

  IF p_booking_id IS NOT NULL THEN
    SELECT * INTO booking FROM public.bookings b
    WHERE b.id = p_booking_id AND b.player_id = actor AND b.status IN ('Pending', 'Confirmed') AND b.starts_at > now();
    IF NOT FOUND OR p_facility_id IS DISTINCT FROM booking.facility_id
       OR p_date <> (booking.starts_at AT TIME ZONE facility_zone)::date THEN
      RAISE EXCEPTION 'Invitation unavailable' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF (SELECT count(*) FROM public.player_invitations WHERE sender_id = actor AND created_at > now() - interval '1 hour') >= 30 THEN
    RAISE EXCEPTION 'Too many invitations' USING ERRCODE = '53400';
  END IF;

  SELECT i.id INTO existing FROM public.player_invitations i
  WHERE i.sender_id = actor AND i.receiver_id = receiver AND i.sport_id = sport
    AND i.play_date = p_date AND i.play_time = p_time AND i.status = 'Pending';
  IF existing IS NOT NULL THEN RETURN existing; END IF;

  INSERT INTO public.player_invitations (sender_id, receiver_id, sport_id, play_date, play_time, location,
    facility_id, manual_venue, message, booking_id)
  VALUES (actor, receiver, sport, p_date, p_time, place, p_facility_id, venue, note, p_booking_id)
  RETURNING id INTO invitation;

  INSERT INTO public.notifications (recipient_id, type, message, related_entity_type, related_entity_id)
  VALUES (receiver, 'player_invitation_received', 'player_invitation_received', 'player_invitation', invitation::text);
  RETURN invitation;
END;
$$;

CREATE FUNCTION public.list_my_player_invitations()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE actor uuid := auth.uid();
BEGIN
  IF actor IS NULL OR app_private.active_role() IS DISTINCT FROM 'player' THEN
    RAISE EXCEPTION 'Active Player required' USING ERRCODE = '42501';
  END IF;
  RETURN coalesce((SELECT jsonb_agg(x.row ORDER BY x.created_at DESC, x.id DESC) FROM (
    SELECT i.id, i.created_at, jsonb_build_object(
      'id', i.id,
      'direction', CASE WHEN i.receiver_id = actor THEN 'received' ELSE 'sent' END,
      'counterpart_name', CASE WHEN visible.username IS NOT NULL THEN cp.display_name ELSE 'Player' END,
      'counterpart_username', visible.username,
      'sport', s.slug,
      'play_date', to_char(i.play_date, 'YYYY-MM-DD'),
      'play_time', to_char(i.play_time, 'HH24:MI'),
      'location', i.location,
      'facility_name', f.name, 'facility_slug', f.slug,
      'manual_venue', i.manual_venue,
      'message', i.message,
      'status', i.status,
      'created_at', i.created_at) AS row
    FROM public.player_invitations i JOIN public.sports s ON s.id = i.sport_id
    JOIN public.profiles cp ON cp.id = CASE WHEN i.receiver_id = actor THEN i.sender_id ELSE i.receiver_id END
    LEFT JOIN app_private.community_public_players visible ON visible.username = cp.username
    LEFT JOIN public.facilities f ON f.id = i.facility_id AND f.verification_status IN ('active', 'under_construction')
    WHERE i.receiver_id = actor OR i.sender_id = actor
    ORDER BY i.created_at DESC, i.id DESC LIMIT 50) x), '[]'::jsonb);
END;
$$;

CREATE FUNCTION public.respond_player_invitation(p_invitation_id uuid, p_response text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE actor uuid := auth.uid();
DECLARE target public.player_invitations%ROWTYPE;
BEGIN
  IF actor IS NULL OR app_private.active_role() IS DISTINCT FROM 'player' THEN
    RAISE EXCEPTION 'Active Player required' USING ERRCODE = '42501';
  END IF;
  IF p_response IS NULL OR p_response NOT IN ('Accepted', 'Declined') THEN
    RAISE EXCEPTION 'Invalid invitation response' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO target FROM public.player_invitations WHERE id = p_invitation_id AND receiver_id = actor FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invitation unavailable' USING ERRCODE = '42501'; END IF;
  IF target.status = p_response THEN RETURN target.status; END IF;
  IF target.status <> 'Pending' OR (target.play_date + target.play_time) AT TIME ZONE 'Asia/Dhaka' <= now() THEN
    RAISE EXCEPTION 'Invitation unavailable' USING ERRCODE = '42501';
  END IF;
  UPDATE public.player_invitations SET status = p_response, responded_at = now() WHERE id = target.id;
  INSERT INTO public.notifications (recipient_id, type, message, related_entity_type, related_entity_id)
  SELECT p.id, CASE p_response WHEN 'Accepted' THEN 'player_invitation_accepted' ELSE 'player_invitation_declined' END,
    CASE p_response WHEN 'Accepted' THEN 'player_invitation_accepted' ELSE 'player_invitation_declined' END,
    'player_invitation', target.id::text
  FROM public.profiles p WHERE p.id = target.sender_id AND p.role_key = 'player' AND p.account_status = 'active';
  RETURN p_response;
END;
$$;

-- Same signatures as migration 014; the inbox now also carries the Player invitation events.
CREATE OR REPLACE FUNCTION public.list_my_community_notifications()
RETURNS TABLE (id uuid, event text, match_id text, created_at timestamptz, is_read boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
    SELECT n.id, n.type, n.related_entity_id, n.created_at, n.status = 'Read'
    FROM public.notifications n WHERE n.recipient_id = auth.uid() AND app_private.active_role() = 'player'
        AND n.channel = 'in_app' AND n.related_entity_type IN ('match', 'player_invitation') AND n.status <> 'Dismissed'
        AND n.type IN ('match_invited','match_invitation_declined','match_confirmed','match_join_requested','match_player_left','match_updated',
            'player_invitation_received','player_invitation_accepted','player_invitation_declined')
    ORDER BY n.created_at DESC, n.id DESC LIMIT 30;
$$;

CREATE OR REPLACE FUNCTION public.mark_my_community_notification_read(p_notification_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
    IF app_private.active_role() IS DISTINCT FROM 'player' THEN
        RAISE EXCEPTION 'Active Player required' USING ERRCODE = '42501';
    END IF;
    UPDATE public.notifications SET status = 'Read', read_at = coalesce(read_at, now())
    WHERE id = p_notification_id AND recipient_id = auth.uid() AND channel = 'in_app'
        AND related_entity_type IN ('match', 'player_invitation') AND status IN ('Unread','Read')
        AND type IN ('match_invited','match_invitation_declined','match_confirmed','match_join_requested','match_player_left','match_updated',
            'player_invitation_received','player_invitation_accepted','player_invitation_declined');
    RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.list_player_profile_comments(text), public.add_player_profile_comment(text,text),
  public.get_my_booking_invitation_context(uuid),
  public.send_player_invitation(text,text,date,time,text,uuid,text,text,uuid),
  public.list_my_player_invitations(), public.respond_player_invitation(uuid,text),
  public.list_my_community_notifications(), public.mark_my_community_notification_read(uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.list_player_profile_comments(text), public.add_player_profile_comment(text,text),
  public.get_my_booking_invitation_context(uuid),
  public.send_player_invitation(text,text,date,time,text,uuid,text,text,uuid),
  public.list_my_player_invitations(), public.respond_player_invitation(uuid,text),
  public.list_my_community_notifications(), public.mark_my_community_notification_read(uuid) TO authenticated;

COMMIT;
