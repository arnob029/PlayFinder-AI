BEGIN;

-- Canonical coarse districts and position keys from the existing Bangladesh reference data.
CREATE FUNCTION app_private.community_district(p_value text)
RETURNS TABLE (division text, district text, slug text)
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, pg_temp
AS $$
  SELECT ref.division, ref.district, ref.slug
  FROM (VALUES
    ('Dhaka', 'Dhaka', 'dhaka', 'ঢাকা'),
    ('Dhaka', 'Faridpur', 'faridpur', 'ফরিদপুর'),
    ('Dhaka', 'Gazipur', 'gazipur', 'গাজীপুর'),
    ('Dhaka', 'Gopalganj', 'gopalganj', 'গোপালগঞ্জ'),
    ('Dhaka', 'Kishoreganj', 'kishoreganj', 'কিশোরগঞ্জ'),
    ('Dhaka', 'Madaripur', 'madaripur', 'মাদারীপুর'),
    ('Dhaka', 'Manikganj', 'manikganj', 'মানিকগঞ্জ'),
    ('Dhaka', 'Munshiganj', 'munshiganj', 'মুন্সীগঞ্জ'),
    ('Dhaka', 'Narayanganj', 'narayanganj', 'নারায়ণগঞ্জ'),
    ('Dhaka', 'Narsingdi', 'narsingdi', 'নরসিংদী'),
    ('Dhaka', 'Rajbari', 'rajbari', 'রাজবাড়ী'),
    ('Dhaka', 'Shariatpur', 'shariatpur', 'শরীয়তপুর'),
    ('Dhaka', 'Tangail', 'tangail', 'টাঙ্গাইল'),
    ('Chattogram', 'Bandarban', 'bandarban', 'বান্দরবান'),
    ('Chattogram', 'Brahmanbaria', 'brahmanbaria', 'ব্রাহ্মণবাড়িয়া'),
    ('Chattogram', 'Chandpur', 'chandpur', 'চাঁদপুর'),
    ('Chattogram', 'Chattogram', 'chattogram', 'চট্টগ্রাম'),
    ('Chattogram', 'Cox''s Bazar', 'coxs-bazar', 'কক্সবাজার'),
    ('Chattogram', 'Cumilla', 'cumilla', 'কুমিল্লা'),
    ('Chattogram', 'Feni', 'feni', 'ফেনী'),
    ('Chattogram', 'Khagrachhari', 'khagrachhari', 'খাগড়াছড়ি'),
    ('Chattogram', 'Lakshmipur', 'lakshmipur', 'লক্ষ্মীপুর'),
    ('Chattogram', 'Noakhali', 'noakhali', 'নোয়াখালী'),
    ('Chattogram', 'Rangamati', 'rangamati', 'রাঙ্গামাটি'),
    ('Rajshahi', 'Bogura', 'bogura', 'বগুড়া'),
    ('Rajshahi', 'Chapainawabganj', 'chapainawabganj', 'চাঁপাইনবাবগঞ্জ'),
    ('Rajshahi', 'Joypurhat', 'joypurhat', 'জয়পুরহাট'),
    ('Rajshahi', 'Naogaon', 'naogaon', 'নওগাঁ'),
    ('Rajshahi', 'Natore', 'natore', 'নাটোর'),
    ('Rajshahi', 'Pabna', 'pabna', 'পাবনা'),
    ('Rajshahi', 'Rajshahi', 'rajshahi', 'রাজশাহী'),
    ('Rajshahi', 'Sirajganj', 'sirajganj', 'সিরাজগঞ্জ'),
    ('Khulna', 'Bagerhat', 'bagerhat', 'বাগেরহাট'),
    ('Khulna', 'Chuadanga', 'chuadanga', 'চুয়াডাঙ্গা'),
    ('Khulna', 'Jashore', 'jashore', 'যশোর'),
    ('Khulna', 'Jhenaidah', 'jhenaidah', 'ঝিনাইদহ'),
    ('Khulna', 'Khulna', 'khulna', 'খুলনা'),
    ('Khulna', 'Kushtia', 'kushtia', 'কুষ্টিয়া'),
    ('Khulna', 'Magura', 'magura', 'মাগুরা'),
    ('Khulna', 'Meherpur', 'meherpur', 'মেহেরপুর'),
    ('Khulna', 'Narail', 'narail', 'নড়াইল'),
    ('Khulna', 'Satkhira', 'satkhira', 'সাতক্ষীরা'),
    ('Barishal', 'Barguna', 'barguna', 'বরগুনা'),
    ('Barishal', 'Barishal', 'barishal', 'বরিশাল'),
    ('Barishal', 'Bhola', 'bhola', 'ভোলা'),
    ('Barishal', 'Jhalokati', 'jhalokati', 'ঝালকাঠি'),
    ('Barishal', 'Patuakhali', 'patuakhali', 'পটুয়াখালী'),
    ('Barishal', 'Pirojpur', 'pirojpur', 'পিরোজপুর'),
    ('Sylhet', 'Habiganj', 'habiganj', 'হবিগঞ্জ'),
    ('Sylhet', 'Moulvibazar', 'moulvibazar', 'মৌলভীবাজার'),
    ('Sylhet', 'Sunamganj', 'sunamganj', 'সুনামগঞ্জ'),
    ('Sylhet', 'Sylhet', 'sylhet', 'সিলেট'),
    ('Rangpur', 'Dinajpur', 'dinajpur', 'দিনাজপুর'),
    ('Rangpur', 'Gaibandha', 'gaibandha', 'গাইবান্ধা'),
    ('Rangpur', 'Kurigram', 'kurigram', 'কুড়িগ্রাম'),
    ('Rangpur', 'Lalmonirhat', 'lalmonirhat', 'লালমনিরহাট'),
    ('Rangpur', 'Nilphamari', 'nilphamari', 'নীলফামারী'),
    ('Rangpur', 'Panchagarh', 'panchagarh', 'পঞ্চগড়'),
    ('Rangpur', 'Rangpur', 'rangpur', 'রংপুর'),
    ('Rangpur', 'Thakurgaon', 'thakurgaon', 'ঠাকুরগাঁও'),
    ('Mymensingh', 'Jamalpur', 'jamalpur', 'জামালপুর'),
    ('Mymensingh', 'Mymensingh', 'mymensingh', 'ময়মনসিংহ'),
    ('Mymensingh', 'Netrokona', 'netrokona', 'নেত্রকোণা'),
    ('Mymensingh', 'Sherpur', 'sherpur', 'শেরপুর')
  ) AS ref(division, district, slug, bangla)
  WHERE lower(btrim(p_value)) IN (lower(ref.district), ref.slug, ref.bangla);
$$;
REVOKE ALL ON FUNCTION app_private.community_district(text) FROM PUBLIC, anon, authenticated;

CREATE VIEW app_private.community_public_players AS
SELECT profile.username, profile.display_name, player.skill_level,
       district.district AS preferred_district, district.slug AS district_slug,
       COALESCE(sport_info.sports, ARRAY[]::text[]) AS preferred_sports,
       COALESCE(sport_info.positions, '{}'::jsonb) AS sport_positions
FROM public.profiles profile
JOIN public.player_profiles player ON player.user_id = profile.id
JOIN auth.users account ON account.id = profile.id
LEFT JOIN LATERAL app_private.community_district(player.preferred_district) district ON true
LEFT JOIN LATERAL (
  SELECT array_agg(sport.slug ORDER BY sport.slug) AS sports,
         jsonb_object_agg(sport.slug, sport.positions) AS positions
  FROM (
    SELECT category.slug, COALESCE(array_agg(DISTINCT allowed.position ORDER BY allowed.position)
      FILTER (WHERE allowed.position IS NOT NULL), ARRAY[]::text[]) AS positions
    FROM public.player_sport_positions assignment
    JOIN public.sports category ON category.id = assignment.sport_id
    LEFT JOIN (VALUES
    ('football', 'goalkeeper'),
    ('football', 'defender'),
    ('football', 'midfielder'),
    ('football', 'forward'),
    ('cricket', 'batter'),
    ('cricket', 'bowler'),
    ('cricket', 'all_rounder'),
    ('cricket', 'wicket_keeper'),
    ('badminton', 'singles'),
    ('badminton', 'doubles')
    ) AS allowed(slug, position)
      ON allowed.slug = category.slug AND allowed.position = lower(btrim(assignment.position_key))
    WHERE assignment.player_id = profile.id
    GROUP BY category.slug
  ) sport
) sport_info ON true
WHERE profile.role_key = 'player' AND profile.account_status = 'active'
  AND account.email_confirmed_at IS NOT NULL;

REVOKE ALL ON app_private.community_public_players FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.search_community_players(
  p_after text DEFAULT NULL, p_search text DEFAULT NULL, p_skill text DEFAULT NULL,
  p_sport text DEFAULT NULL, p_position text DEFAULT NULL, p_district text DEFAULT NULL,
  p_limit integer DEFAULT 25
)
RETURNS TABLE (username text, display_name text, skill_level text, preferred_district text,
  preferred_sports text[], sport_positions jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
  SELECT player.username, player.display_name, player.skill_level, player.preferred_district,
         player.preferred_sports, player.sport_positions
  FROM app_private.community_public_players player
  WHERE (p_after IS NULL OR player.username COLLATE "C" > p_after COLLATE "C")
    AND (NULLIF(btrim(p_search), '') IS NULL
      OR strpos(lower(player.username), lower(left(ltrim(btrim(p_search), '@'), 100))) > 0
      OR strpos(lower(player.display_name), lower(left(ltrim(btrim(p_search), '@'), 100))) > 0)
    AND (p_skill IS NULL OR player.skill_level = p_skill)
    AND (p_district IS NULL OR player.district_slug = p_district)
    AND (p_sport IS NULL OR p_sport = ANY(player.preferred_sports))
    AND (p_position IS NULL OR (p_sport IS NOT NULL AND (player.sport_positions -> p_sport) ? p_position))
  ORDER BY player.username COLLATE "C"
  LIMIT least(greatest(coalesce(p_limit, 25), 1), 51);
$$;

CREATE FUNCTION public.get_community_player(p_username text)
RETURNS TABLE (username text, display_name text, skill_level text, preferred_district text,
  preferred_sports text[], sport_positions jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
  SELECT player.username, player.display_name, player.skill_level, player.preferred_district,
         player.preferred_sports, player.sport_positions
  FROM app_private.community_public_players player
  WHERE player.username = p_username OR player.username = lower(p_username)
  ORDER BY (player.username = p_username) DESC
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.search_community_players(text,text,text,text,text,text,integer),
  public.get_community_player(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_community_players(text,text,text,text,text,text,integer),
  public.get_community_player(text) TO anon, authenticated;

CREATE FUNCTION public.create_community_match(p_sport text, p_district text,
  p_starts_at timestamp, p_ends_at timestamp, p_required_players integer, p_skill text,
  p_exact_venue text DEFAULT NULL, p_instructions text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_player uuid := auth.uid();
  v_district record;
  v_sport uuid;
  v_match uuid;
  v_start timestamptz := p_starts_at AT TIME ZONE 'Asia/Dhaka';
  v_end timestamptz := p_ends_at AT TIME ZONE 'Asia/Dhaka';
BEGIN
  IF v_player IS NULL OR app_private.active_role() IS DISTINCT FROM 'player' THEN
    RAISE EXCEPTION 'Active Player required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_district FROM app_private.community_district(p_district);
  SELECT id INTO v_sport FROM public.sports WHERE slug = p_sport;
  IF v_district.slug IS NULL OR v_sport IS NULL
    OR v_start IS NULL OR v_end IS NULL OR NOT isfinite(v_start) OR NOT isfinite(v_end)
    OR v_start <= now() OR v_end <= v_start
    OR p_required_players IS NULL OR p_required_players < 2
    OR p_skill IS NULL OR p_skill NOT IN ('any','beginner','intermediate','advanced','professional')
    OR length(p_exact_venue) > 500 OR length(p_instructions) > 500 THEN
    RAISE EXCEPTION 'Invalid match details' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.matches (organizer_id, sport_id, division, district, area, starts_at, ends_at,
    required_players, skill_level, status)
  VALUES (v_player, v_sport, v_district.division, v_district.district, v_district.district, v_start, v_end,
    p_required_players, p_skill, 'Open')
  RETURNING id INTO v_match;

  INSERT INTO public.match_private_details(match_id, exact_venue_details, meeting_instructions)
  VALUES (v_match, NULLIF(btrim(p_exact_venue), ''), NULLIF(btrim(p_instructions), ''));
  RETURN v_match;
END;
$$;

CREATE FUNCTION public.list_community_join_requests(p_match_id uuid)
RETURNS TABLE (username text, display_name text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF app_private.active_role() IS DISTINCT FROM 'player'
    OR NOT coalesce(public.is_match_organizer(p_match_id, auth.uid()), false) THEN
    RAISE EXCEPTION 'Match organizer required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT profile.username, profile.display_name
    FROM public.match_members member
    JOIN public.profiles profile ON profile.id = member.player_id
    WHERE member.match_id = p_match_id AND member.status = 'Joined'
      AND profile.role_key = 'player' AND profile.account_status = 'active'
    ORDER BY member.joined_at, profile.username;
END;
$$;

CREATE FUNCTION public.change_community_participation(p_match_id uuid, p_action text, p_username text DEFAULT NULL)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_subject uuid := v_actor;
  v_match public.matches%ROWTYPE;
  v_status text;
  v_confirmed integer;
BEGIN
  IF v_actor IS NULL OR app_private.active_role() IS DISTINCT FROM 'player' THEN
    RAISE EXCEPTION 'Active Player required' USING ERRCODE = '42501';
  END IF;
  IF p_action IS NULL OR p_action NOT IN ('request_join','leave','confirm')
    OR (p_action = 'confirm') <> (p_username IS NOT NULL) THEN
    RAISE EXCEPTION 'Invalid participation action' USING ERRCODE = '22023';
  END IF;

  -- Every participant write takes the same match lock before checking capacity.
  SELECT * INTO v_match FROM public.matches WHERE id = p_match_id FOR UPDATE;
  IF NOT FOUND OR v_match.starts_at <= now()
    OR v_match.status NOT IN ('Open','Recruiting','Full','Ready')
    OR (v_match.organizer_id = v_actor) <> (p_action = 'confirm') THEN
    RAISE EXCEPTION 'Participation unavailable' USING ERRCODE = '42501';
  END IF;

  IF p_action = 'confirm' THEN
    SELECT profile.id INTO v_subject FROM public.profiles profile
    WHERE profile.username = p_username AND profile.role_key = 'player'
      AND profile.account_status = 'active' AND profile.id <> v_actor;
    IF v_subject IS NULL THEN RAISE EXCEPTION 'Participation unavailable' USING ERRCODE = '42501'; END IF;
  END IF;

  SELECT status INTO v_status FROM public.match_members WHERE match_id = p_match_id AND player_id = v_subject;
  SELECT count(*) INTO v_confirmed FROM public.match_members WHERE match_id = p_match_id AND status = 'Confirmed';

  IF p_action = 'request_join' THEN
    IF v_status = 'Joined' THEN RETURN v_status; END IF;
    IF (v_status IS NOT NULL AND v_status <> 'Left')
      OR v_match.status NOT IN ('Open','Recruiting') OR v_confirmed >= v_match.required_players THEN
      RAISE EXCEPTION 'Participation unavailable' USING ERRCODE = '42501';
    END IF;
    INSERT INTO public.match_members(match_id, player_id, status)
    VALUES (p_match_id, v_actor, 'Joined')
    ON CONFLICT (match_id, player_id) DO UPDATE SET status = 'Joined', joined_at = now(), team_label = NULL;
    RETURN 'Joined';
  END IF;

  IF p_action = 'leave' THEN
    IF v_status = 'Left' THEN RETURN v_status; END IF;
    IF v_status IS NULL OR v_status NOT IN ('Joined','Confirmed') THEN
      RAISE EXCEPTION 'Participation unavailable' USING ERRCODE = '42501';
    END IF;
    UPDATE public.match_members SET status = 'Left', team_label = NULL
    WHERE match_id = p_match_id AND player_id = v_actor;
    IF v_status = 'Confirmed' AND v_confirmed = v_match.required_players AND v_match.status IN ('Full','Ready') THEN
      UPDATE public.matches SET status = CASE v_match.status WHEN 'Ready' THEN 'Recruiting' ELSE 'Open' END
      WHERE id = p_match_id;
    END IF;
    RETURN 'Left';
  END IF;

  IF v_status = 'Confirmed' THEN RETURN v_status; END IF;
  IF v_status IS DISTINCT FROM 'Joined' OR v_match.status NOT IN ('Open','Recruiting')
    OR v_confirmed >= v_match.required_players THEN
    RAISE EXCEPTION 'Participation unavailable' USING ERRCODE = '42501';
  END IF;
  UPDATE public.match_members SET status = 'Confirmed' WHERE match_id = p_match_id AND player_id = v_subject;
  IF v_confirmed + 1 = v_match.required_players THEN
    UPDATE public.matches SET status = CASE v_match.status WHEN 'Recruiting' THEN 'Ready' ELSE 'Full' END
    WHERE id = p_match_id;
  END IF;
  RETURN 'Confirmed';
END;
$$;

REVOKE ALL ON FUNCTION public.create_community_match(text,text,timestamp,timestamp,integer,text,text,text),
  public.list_community_join_requests(uuid), public.change_community_participation(uuid,text,text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_community_match(text,text,timestamp,timestamp,integer,text,text,text),
  public.list_community_join_requests(uuid), public.change_community_participation(uuid,text,text) TO authenticated;

COMMIT;
