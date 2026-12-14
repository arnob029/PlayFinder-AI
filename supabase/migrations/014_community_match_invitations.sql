BEGIN;

-- Invitation acceptance requests a place. Confirmation remains the 011 organizer action.
CREATE FUNCTION public.invite_community_player(p_match_id uuid, p_username text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE actor uuid := auth.uid();
DECLARE invitee uuid;
DECLARE slot public.matches%ROWTYPE;
DECLARE pending_ids uuid[];
DECLARE invitation uuid;
BEGIN
    IF actor IS NULL OR app_private.active_role() IS DISTINCT FROM 'player' THEN
        RAISE EXCEPTION 'Active Player required' USING ERRCODE = '42501';
    END IF;
    -- Serialize with the existing participation RPC and every invitation write for this match.
    SELECT * INTO slot FROM public.matches WHERE id = p_match_id FOR UPDATE;
    IF NOT FOUND OR slot.organizer_id <> actor OR slot.starts_at <= now() OR slot.status NOT IN ('Open','Recruiting') THEN
        RAISE EXCEPTION 'Invitation unavailable' USING ERRCODE = '42501';
    END IF;
    SELECT p.id INTO invitee FROM public.profiles p JOIN auth.users a ON a.id = p.id
    WHERE p.username = lower(btrim(p_username)) AND p.id <> actor AND p.role_key = 'player'
        AND p.account_status = 'active' AND a.email_confirmed_at IS NOT NULL;
    IF invitee IS NULL OR EXISTS (SELECT FROM public.match_members WHERE match_id = p_match_id AND player_id = invitee
        AND status IN ('Joined','Confirmed','Removed')) THEN
        RAISE EXCEPTION 'Invitation unavailable' USING ERRCODE = '42501';
    END IF;
    SELECT array_agg(id) INTO pending_ids FROM public.match_invitations
    WHERE match_id = p_match_id AND inviter_id = actor AND invitee_id = invitee AND status = 'Pending';
    IF cardinality(pending_ids) > 1 THEN RAISE EXCEPTION 'Ambiguous invitation' USING ERRCODE = '22023'; END IF;
    IF cardinality(pending_ids) = 1 THEN RETURN pending_ids[1]; END IF;

    INSERT INTO public.match_invitations (match_id,inviter_id,invitee_id)
    VALUES (p_match_id,actor,invitee) RETURNING id INTO invitation;
    RETURN invitation;
END;
$$;

CREATE FUNCTION public.list_my_community_invitations()
RETURNS TABLE (invitation_id uuid, match_id uuid, sport text, district text, starts_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE actor uuid := auth.uid();
BEGIN
    IF actor IS NULL OR app_private.active_role() IS DISTINCT FROM 'player' THEN
        RAISE EXCEPTION 'Active Player required' USING ERRCODE = '42501';
    END IF;
    RETURN QUERY SELECT i.id, m.id, s.slug, m.district, m.starts_at
    FROM public.match_invitations i JOIN public.matches m ON m.id = i.match_id
    JOIN public.sports s ON s.id = m.sport_id
    WHERE i.invitee_id = actor AND i.inviter_id = m.organizer_id AND i.status = 'Pending'
        AND m.starts_at > now() AND m.status IN ('Open','Recruiting')
    ORDER BY m.starts_at, i.id LIMIT 100;
END;
$$;

CREATE FUNCTION public.respond_community_invitation(p_invitation_id uuid, p_response text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE actor uuid := auth.uid();
DECLARE target_match uuid;
DECLARE slot public.matches%ROWTYPE;
DECLARE target public.match_invitations%ROWTYPE;
DECLARE member_status text;
BEGIN
    IF actor IS NULL OR app_private.active_role() IS DISTINCT FROM 'player' THEN
        RAISE EXCEPTION 'Active Player required' USING ERRCODE = '42501';
    END IF;
    IF p_response IS NULL OR p_response NOT IN ('Accepted','Declined') THEN
        RAISE EXCEPTION 'Invalid invitation response' USING ERRCODE = '22023';
    END IF;
    SELECT match_id INTO target_match FROM public.match_invitations WHERE id = p_invitation_id AND invitee_id = actor;
    IF NOT FOUND THEN RAISE EXCEPTION 'Invitation unavailable' USING ERRCODE = '42501'; END IF;
    SELECT * INTO slot FROM public.matches WHERE id = target_match FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Invitation unavailable' USING ERRCODE = '42501'; END IF;
    SELECT * INTO target FROM public.match_invitations WHERE id = p_invitation_id AND invitee_id = actor FOR UPDATE;
    IF NOT FOUND OR target.inviter_id <> slot.organizer_id OR slot.organizer_id = actor THEN
        RAISE EXCEPTION 'Invitation unavailable' USING ERRCODE = '42501';
    END IF;
    IF target.status = p_response THEN RETURN target.status; END IF;
    IF target.status <> 'Pending' OR slot.starts_at <= now() OR (p_response = 'Accepted'
        AND (slot.status NOT IN ('Open','Recruiting') OR (SELECT count(*) FROM public.match_members
            WHERE match_id = slot.id AND status = 'Confirmed') >= slot.required_players)) THEN
        RAISE EXCEPTION 'Invitation unavailable' USING ERRCODE = '42501';
    END IF;
    IF p_response = 'Accepted' THEN
        SELECT status INTO member_status FROM public.match_members WHERE match_id = slot.id AND player_id = actor;
        IF member_status = 'Removed' THEN RAISE EXCEPTION 'Invitation unavailable' USING ERRCODE = '42501'; END IF;
        INSERT INTO public.match_members (match_id,player_id,status) VALUES (slot.id,actor,'Joined')
        ON CONFLICT (match_id,player_id) DO UPDATE SET status = 'Joined', joined_at = now(), team_label = NULL
        WHERE match_members.status IN ('Invited','Left');
    END IF;
    UPDATE public.match_invitations SET status = p_response, responded_at = now() WHERE id = target.id;
    RETURN p_response;
END;
$$;

REVOKE ALL ON FUNCTION public.invite_community_player(uuid,text), public.list_my_community_invitations(),
    public.respond_community_invitation(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.invite_community_player(uuid,text), public.list_my_community_invitations(),
    public.respond_community_invitation(uuid,text) TO authenticated;

CREATE INDEX community_notification_inbox ON public.notifications (recipient_id, created_at DESC, id DESC)
    WHERE channel = 'in_app' AND related_entity_type = 'match' AND status <> 'Dismissed';

CREATE FUNCTION app_private.notify_match_participation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE recipient uuid;
DECLARE kind text;
BEGIN
    IF TG_OP = 'UPDATE' AND OLD.status IS NOT DISTINCT FROM NEW.status THEN RETURN NEW; END IF;
    IF TG_TABLE_NAME = 'match_invitations' THEN
        IF TG_OP = 'INSERT' AND NEW.status = 'Pending' THEN
            recipient := NEW.invitee_id;
            kind := 'match_invited';
        ELSIF TG_OP = 'UPDATE' AND NEW.status = 'Declined' THEN
            recipient := NEW.inviter_id;
            kind := 'match_invitation_declined';
        END IF;
    ELSIF NEW.status = 'Confirmed' THEN
        recipient := NEW.player_id;
        kind := 'match_confirmed';
    ELSIF NEW.status IN ('Joined', 'Left') THEN
        SELECT organizer_id INTO recipient FROM public.matches WHERE id = NEW.match_id;
        IF recipient = NEW.player_id THEN RETURN NEW; END IF;
        kind := CASE NEW.status WHEN 'Joined' THEN 'match_join_requested' ELSE 'match_player_left' END;
    END IF;

    IF kind IS NOT NULL THEN
        INSERT INTO public.notifications (recipient_id, type, message, related_entity_type, related_entity_id)
        SELECT p.id, kind, kind, 'match', NEW.match_id::text FROM public.profiles p
        WHERE p.id = recipient AND p.role_key = 'player' AND p.account_status = 'active';
    END IF;
    RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION app_private.notify_match_participation() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER notify_community_invitation AFTER INSERT OR UPDATE OF status ON public.match_invitations
    FOR EACH ROW EXECUTE FUNCTION app_private.notify_match_participation();
CREATE TRIGGER notify_community_membership AFTER INSERT OR UPDATE OF status ON public.match_members
    FOR EACH ROW EXECUTE FUNCTION app_private.notify_match_participation();

CREATE FUNCTION public.get_my_community_match_edit(p_match_id uuid)
RETURNS TABLE (revision timestamptz, starts_at text, ends_at text, required_players integer,
    skill text, exact_venue text, instructions text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
    SELECT m.updated_at, to_char(m.starts_at AT TIME ZONE m.iana_timezone, 'YYYY-MM-DD"T"HH24:MI'),
        to_char(m.ends_at AT TIME ZONE m.iana_timezone, 'YYYY-MM-DD"T"HH24:MI'), m.required_players,
        m.skill_level, d.exact_venue_details, d.meeting_instructions
    FROM public.matches m LEFT JOIN public.match_private_details d ON d.match_id = m.id
    WHERE m.id = p_match_id AND m.organizer_id = auth.uid() AND app_private.active_role() = 'player'
        AND m.booking_id IS NULL AND d.booking_id IS NULL AND m.starts_at > now()
        AND m.status IN ('Open','Recruiting','Full','Ready');
$$;

CREATE FUNCTION public.edit_my_community_match(p_match_id uuid, p_revision timestamptz,
    p_starts_at timestamp, p_ends_at timestamp, p_required_players integer, p_skill text,
    p_exact_venue text, p_instructions text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE match public.matches%ROWTYPE;
DECLARE detail public.match_private_details%ROWTYPE;
DECLARE starts timestamptz;
DECLARE ends timestamptz;
DECLARE confirmed integer;
DECLARE next_status text;
DECLARE venue text := nullif(btrim(p_exact_venue), '');
DECLARE instructions text := nullif(btrim(p_instructions), '');
BEGIN
    IF app_private.active_role() IS DISTINCT FROM 'player' THEN
        RAISE EXCEPTION 'Active Player required' USING ERRCODE = '42501';
    END IF;
    -- Use the same row lock as join, leave, confirmation and invitation writes.
    SELECT * INTO match FROM public.matches WHERE id = p_match_id AND organizer_id = auth.uid() FOR UPDATE;
    IF NOT FOUND OR match.booking_id IS NOT NULL OR match.starts_at <= clock_timestamp()
        OR match.status NOT IN ('Open','Recruiting','Full','Ready') THEN
        RAISE EXCEPTION 'Match editing unavailable' USING ERRCODE = '42501';
    END IF;
    SELECT * INTO detail FROM public.match_private_details WHERE match_id = match.id FOR UPDATE;
    IF detail.booking_id IS NOT NULL THEN RAISE EXCEPTION 'Match editing unavailable' USING ERRCODE = '42501'; END IF;
    IF match.updated_at IS DISTINCT FROM p_revision THEN RETURN 'conflict'; END IF;

    starts := p_starts_at AT TIME ZONE match.iana_timezone;
    ends := p_ends_at AT TIME ZONE match.iana_timezone;
    SELECT count(*) INTO confirmed FROM public.match_members WHERE match_id = match.id AND status = 'Confirmed';
    IF starts IS NULL OR ends IS NULL OR NOT isfinite(starts) OR NOT isfinite(ends)
        OR starts <= clock_timestamp() OR ends <= starts OR p_required_players IS NULL
        OR p_required_players < greatest(2, confirmed) OR p_skill IS NULL
        OR p_skill NOT IN ('any','beginner','intermediate','advanced','professional')
        OR length(venue) > 500 OR length(instructions) > 500 THEN
        RAISE EXCEPTION 'Invalid match details' USING ERRCODE = '22023';
    END IF;
    -- Preserve second precision for legacy matches when the corresponding field was left alone.
    IF date_trunc('minute', match.starts_at) = starts THEN starts := match.starts_at; END IF;
    IF date_trunc('minute', match.ends_at) = ends THEN ends := match.ends_at; END IF;
    IF ends <= starts THEN RAISE EXCEPTION 'Invalid match duration' USING ERRCODE = '22023'; END IF;
    IF (match.starts_at,match.ends_at,match.required_players,match.skill_level,detail.exact_venue_details,detail.meeting_instructions)
        IS NOT DISTINCT FROM (starts,ends,p_required_players,p_skill,venue,instructions) THEN RETURN 'unchanged'; END IF;

    next_status := CASE WHEN match.status IN ('Recruiting','Ready')
        THEN CASE WHEN confirmed = p_required_players THEN 'Ready' ELSE 'Recruiting' END
        ELSE CASE WHEN confirmed = p_required_players THEN 'Full' ELSE 'Open' END END;
    UPDATE public.matches SET starts_at = starts, ends_at = ends, required_players = p_required_players,
        skill_level = p_skill, status = next_status, updated_at = clock_timestamp() WHERE id = match.id;
    INSERT INTO public.match_private_details (match_id, exact_venue_details, meeting_instructions)
    VALUES (match.id, venue, instructions) ON CONFLICT (match_id) DO UPDATE
    SET exact_venue_details = excluded.exact_venue_details, meeting_instructions = excluded.meeting_instructions;

    INSERT INTO public.notifications (recipient_id, type, message, related_entity_type, related_entity_id)
    SELECT p.id, 'match_updated', 'match_updated', 'match', match.id::text
    FROM public.profiles p WHERE p.id <> match.organizer_id AND p.role_key = 'player' AND p.account_status = 'active'
        AND (EXISTS (SELECT FROM public.match_members mm WHERE mm.match_id = match.id AND mm.player_id = p.id
                AND mm.status IN ('Joined','Confirmed'))
            OR EXISTS (SELECT FROM public.match_invitations mi WHERE mi.match_id = match.id AND mi.invitee_id = p.id
                AND mi.inviter_id = match.organizer_id AND mi.status = 'Pending'));
    RETURN 'saved';
END;
$$;

CREATE FUNCTION public.list_my_community_notifications()
RETURNS TABLE (id uuid, event text, match_id text, created_at timestamptz, is_read boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
    SELECT n.id, n.type, n.related_entity_id, n.created_at, n.status = 'Read'
    FROM public.notifications n WHERE n.recipient_id = auth.uid() AND app_private.active_role() = 'player'
        AND n.channel = 'in_app' AND n.related_entity_type = 'match' AND n.status <> 'Dismissed'
        AND n.type IN ('match_invited','match_invitation_declined','match_confirmed','match_join_requested','match_player_left','match_updated')
    ORDER BY n.created_at DESC, n.id DESC LIMIT 30;
$$;

CREATE FUNCTION public.mark_my_community_notification_read(p_notification_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
    IF app_private.active_role() IS DISTINCT FROM 'player' THEN
        RAISE EXCEPTION 'Active Player required' USING ERRCODE = '42501';
    END IF;
    UPDATE public.notifications SET status = 'Read', read_at = coalesce(read_at, now())
    WHERE id = p_notification_id AND recipient_id = auth.uid() AND channel = 'in_app'
        AND related_entity_type = 'match' AND status IN ('Unread','Read')
        AND type IN ('match_invited','match_invitation_declined','match_confirmed','match_join_requested','match_player_left','match_updated');
    RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_community_match_edit(uuid),
    public.edit_my_community_match(uuid,timestamptz,timestamp,timestamp,integer,text,text,text),
    public.list_my_community_notifications(), public.mark_my_community_notification_read(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_community_match_edit(uuid),
    public.edit_my_community_match(uuid,timestamptz,timestamp,timestamp,integer,text,text,text),
    public.list_my_community_notifications(), public.mark_my_community_notification_read(uuid) TO authenticated;

COMMIT;
