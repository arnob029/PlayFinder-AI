-- Draft; separate owner authorization required before any hosted application.
-- Additive and read-only: one new function that summarises a public Player's recorded activity.
-- No table, column, policy or existing function is changed.
BEGIN;

-- Public-safe summary for the Player profile page: XP and level, rating, completed matches and recent reviews.
-- Only Players already visible in the community directory are returned. Venue details, emails, phone numbers,
-- identifiers and internal provenance never leave this boundary. A reviewer's display name is returned only
-- when the reviewer is also a visible community Player; otherwise the neutral name 'Player' is returned.
CREATE FUNCTION public.get_community_player_activity(p_username text)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
 target uuid; xp integer; played integer; rated integer; result jsonb;
BEGIN
 IF auth.uid() IS NULL THEN
  RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
 END IF;
 SELECT p.id INTO target
 FROM public.profiles p
 WHERE p.username = lower(btrim(p_username))
  AND EXISTS (SELECT FROM app_private.community_public_players c WHERE c.username = p.username);
 IF target IS NULL THEN RETURN NULL; END IF;

 SELECT pp.xp_points INTO xp FROM public.player_profiles pp WHERE pp.user_id = target;

 SELECT count(*) INTO played
 FROM public.match_members mm JOIN public.matches m ON m.id = mm.match_id
 WHERE mm.player_id = target AND mm.status = 'Confirmed' AND m.status IN ('Completed', 'Verified');

 SELECT count(*) INTO rated
 FROM public.reviews r JOIN public.matches m ON m.id = r.match_id
 WHERE r.reviewed_player_id = target AND r.status = 'Published' AND m.status IN ('Completed', 'Verified');

 SELECT jsonb_build_object(
  'xp_points', coalesce(xp, 0),
  'level', 1 + coalesce(xp, 0) / 500,
  'xp_into_level', coalesce(xp, 0) % 500,
  'matches_completed', played,
  'rating_count', rated,
  'rating_average', (SELECT round(avg((r.teamwork + r.punctuality + r.sportsmanship + r.communication + r.reliability) / 5.0), 2)
     FROM public.reviews r JOIN public.matches m ON m.id = r.match_id
     WHERE r.reviewed_player_id = target AND r.status = 'Published' AND m.status IN ('Completed', 'Verified')),
  'rating_dimensions', (SELECT jsonb_build_object(
       'teamwork', round(avg(r.teamwork), 2), 'punctuality', round(avg(r.punctuality), 2),
       'sportsmanship', round(avg(r.sportsmanship), 2), 'communication', round(avg(r.communication), 2),
       'reliability', round(avg(r.reliability), 2))
     FROM public.reviews r JOIN public.matches m ON m.id = r.match_id
     WHERE r.reviewed_player_id = target AND r.status = 'Published' AND m.status IN ('Completed', 'Verified')
       AND rated > 0),
  'recent_matches', coalesce((SELECT jsonb_agg(recent.x ORDER BY recent.sort_at DESC) FROM (
     SELECT jsonb_build_object('sport', s.slug, 'title', m.title, 'district', m.district, 'played_on', m.starts_at) AS x, m.starts_at AS sort_at
     FROM public.match_members mm JOIN public.matches m ON m.id = mm.match_id JOIN public.sports s ON s.id = m.sport_id
     WHERE mm.player_id = target AND mm.status = 'Confirmed' AND m.status IN ('Completed', 'Verified')
     ORDER BY m.starts_at DESC LIMIT 10) recent), '[]'::jsonb),
  'recent_reviews', coalesce((SELECT jsonb_agg(recent.x ORDER BY recent.sort_at DESC) FROM (
     SELECT jsonb_build_object(
        'reviewer_name', CASE WHEN visible.username IS NOT NULL THEN rp.display_name ELSE 'Player' END,
        'reviewer_username', visible.username,
        'rating', round((r.teamwork + r.punctuality + r.sportsmanship + r.communication + r.reliability) / 5.0, 1),
        'comment', r.comment, 'reviewed_on', r.created_at, 'sport', s.slug) AS x, r.created_at AS sort_at
     FROM public.reviews r JOIN public.matches m ON m.id = r.match_id JOIN public.sports s ON s.id = m.sport_id
     JOIN public.profiles rp ON rp.id = r.reviewer_id
     LEFT JOIN app_private.community_public_players visible ON visible.username = rp.username
     WHERE r.reviewed_player_id = target AND r.status = 'Published' AND m.status IN ('Completed', 'Verified')
     ORDER BY r.created_at DESC LIMIT 10) recent), '[]'::jsonb)
 ) INTO result;
 RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_community_player_activity(text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_community_player_activity(text) TO authenticated;

COMMIT;
