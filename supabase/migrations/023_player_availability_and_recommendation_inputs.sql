-- Draft; separate owner authorization required before any hosted application.
-- Additive only: no existing rows are rewritten except by the requesting Player's own save.
BEGIN;

-- Supported availability windows (day type x part of day), matching the feature builder vocabulary.
CREATE FUNCTION app_private.player_availability_windows()
RETURNS TABLE (window_key text)
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, pg_temp
AS $$
  SELECT unnest(ARRAY['weekday_morning','weekday_afternoon','weekday_evening',
                      'weekend_morning','weekend_afternoon','weekend_evening']);
$$;
REVOKE ALL ON FUNCTION app_private.player_availability_windows() FROM PUBLIC, anon, authenticated;

-- Existing keys are unchanged; district, playing style and availability are added.
CREATE OR REPLACE FUNCTION public.get_my_player_preferences()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE actor uuid := auth.uid();
BEGIN
    IF actor IS NULL OR app_private.active_role() IS DISTINCT FROM 'player' THEN
        RAISE EXCEPTION 'Active Player required' USING ERRCODE = '42501';
    END IF;
    RETURN jsonb_build_object(
        'skill', (SELECT skill_level FROM public.player_profiles WHERE user_id = actor),
        'positions', coalesce((
            SELECT jsonb_agg(s.slug || ':' || p.position_key ORDER BY s.slug, p.position_key)
            FROM public.player_sport_positions p JOIN public.sports s ON s.id = p.sport_id
            JOIN app_private.editable_player_positions() allowed ON allowed.sport_slug = s.slug AND allowed.position_key = p.position_key
            WHERE p.player_id = actor
        ), '[]'::jsonb),
        'availablePositions', (
            SELECT coalesce(jsonb_agg(s.slug || ':' || allowed.position_key ORDER BY s.slug, allowed.position_key), '[]'::jsonb)
            FROM app_private.editable_player_positions() allowed JOIN public.sports s ON s.slug = allowed.sport_slug
        ),
        'district', (
            SELECT d.slug FROM public.player_profiles pp
            CROSS JOIN LATERAL app_private.community_district(pp.preferred_district) d
            WHERE pp.user_id = actor
        ),
        'style', (SELECT playing_style FROM public.player_profiles WHERE user_id = actor),
        'availability', coalesce((
            SELECT jsonb_agg(w.window_key ORDER BY w.window_key)
            FROM public.player_profiles pp
            CROSS JOIN LATERAL jsonb_array_elements_text(
                CASE WHEN jsonb_typeof(pp.availability_windows) = 'array' THEN pp.availability_windows ELSE '[]'::jsonb END
            ) saved(window_key)
            JOIN app_private.player_availability_windows() w ON w.window_key = saved.window_key
            WHERE pp.user_id = actor
        ), '[]'::jsonb)
    );
END;
$$;

CREATE FUNCTION public.save_my_player_availability(p_district text, p_style text, p_windows text[])
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE actor uuid := auth.uid(); canonical_district text;
BEGIN
    IF actor IS NULL OR app_private.active_role() IS DISTINCT FROM 'player' THEN
        RAISE EXCEPTION 'Active Player required' USING ERRCODE = '42501';
    END IF;
    SELECT d.district INTO canonical_district FROM app_private.community_district(p_district) d;
    IF canonical_district IS NULL
        OR p_style IS NULL OR p_style NOT IN ('attacking','balanced','defensive','strategic','supportive')
        OR p_windows IS NULL OR cardinality(p_windows) > 6 OR coalesce(array_ndims(p_windows), 1) <> 1
        OR EXISTS (
            SELECT FROM unnest(p_windows) requested(key)
            WHERE requested.key IS NULL OR NOT EXISTS (
                SELECT FROM app_private.player_availability_windows() w WHERE w.window_key = requested.key
            )
        ) THEN
        RAISE EXCEPTION 'Invalid Player availability' USING ERRCODE = '22023';
    END IF;
    UPDATE public.player_profiles
    SET preferred_district = canonical_district,
        playing_style = p_style,
        availability_windows = coalesce((
            SELECT jsonb_agg(DISTINCT requested.key ORDER BY requested.key) FROM unnest(p_windows) requested(key)
        ), '[]'::jsonb),
        updated_at = now()
    WHERE user_id = actor;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Player profile missing' USING ERRCODE = '42501';
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.save_my_player_availability(text,text,text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_my_player_availability(text,text,text[]) TO authenticated;

-- Recommendation feature inputs. Exposes only public-safe Player fields plus a numeric feature vector;
-- no emails, phone numbers, identifiers or addresses leave this boundary.
-- Each 22023 failure carries a HINT so callers can distinguish an invalid request from an incomplete profile.
CREATE FUNCTION public.list_player_recommendation_inputs(
 p_after text DEFAULT NULL,p_sport text DEFAULT 'football',p_position text DEFAULT NULL,p_skill text DEFAULT NULL,
 p_district text DEFAULT NULL,p_style text DEFAULT NULL,p_limit integer DEFAULT 51)
RETURNS TABLE(username text,display_name text,skill_level text,preferred_district text,features jsonb)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $$
DECLARE actor uuid:=auth.uid(); viewer public.player_profiles%ROWTYPE; viewer_position text;
BEGIN
 IF actor IS NULL OR app_private.active_role() IS DISTINCT FROM 'player'
 OR NOT EXISTS(SELECT FROM auth.users WHERE id=actor AND email_confirmed_at IS NOT NULL) THEN
  RAISE EXCEPTION 'Verified active Player required' USING ERRCODE='42501'; END IF;
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 51 OR p_sport IS NULL OR p_sport NOT IN ('football','cricket','badminton')
 OR (p_position IS NOT NULL AND NOT EXISTS(SELECT FROM app_private.editable_player_positions() WHERE sport_slug=p_sport AND position_key=p_position))
 OR (p_skill IS NOT NULL AND p_skill NOT IN ('beginner','intermediate','advanced','professional'))
 OR (p_style IS NOT NULL AND p_style NOT IN ('attacking','balanced','defensive','strategic','supportive'))
 OR (p_district IS NOT NULL AND NOT EXISTS(SELECT FROM app_private.community_district(p_district))) THEN
  RAISE EXCEPTION 'Invalid recommendation preference' USING ERRCODE='22023', HINT='invalid'; END IF;
 SELECT pp.* INTO viewer FROM public.player_profiles pp WHERE pp.user_id=actor;
 SELECT c.sport_positions->p_sport->>0 INTO viewer_position FROM app_private.community_public_players c JOIN public.profiles p ON p.username=c.username WHERE p.id=actor;
 IF NOT FOUND OR viewer_position IS NULL OR viewer.playing_style IS NULL OR viewer.preferred_district IS NULL
 OR viewer.experience_years NOT BETWEEN 0 AND 50 OR viewer.reliability_score NOT BETWEEN 0 AND 1
 OR jsonb_typeof(viewer.availability_windows) IS DISTINCT FROM 'array' THEN
  RAISE EXCEPTION 'Requesting Player profile incomplete' USING ERRCODE='22023', HINT='profile_incomplete'; END IF;
 IF jsonb_array_length(viewer.availability_windows)=0 THEN
  RAISE EXCEPTION 'Requesting Player availability missing' USING ERRCODE='22023', HINT='profile_incomplete'; END IF;
 RETURN QUERY
 WITH candidates AS (
  SELECT c.*,p.id,pp.playing_style,pp.experience_years,pp.reliability_score,pp.availability_windows,
   c.sport_positions->p_sport->>0 AS candidate_position
  FROM app_private.community_public_players c JOIN public.profiles p ON p.username=c.username
  JOIN public.player_profiles pp ON pp.user_id=p.id
  WHERE p.id<>actor AND (p_after IS NULL OR c.username COLLATE "C">p_after COLLATE "C")
   AND p_sport=ANY(c.preferred_sports) AND (p_position IS NULL OR c.sport_positions->p_sport ? p_position)
   AND (p_skill IS NULL OR c.skill_level=p_skill) AND (p_district IS NULL OR c.district_slug=p_district)
   AND (p_style IS NULL OR pp.playing_style=p_style)
   AND pp.experience_years BETWEEN 0 AND 50 AND pp.reliability_score BETWEEN 0 AND 1
   AND pp.playing_style IS NOT NULL AND pp.preferred_district IS NOT NULL
   AND jsonb_typeof(pp.availability_windows)='array'
 ), pairs AS (
 SELECT c.*,overlap.common_count,overlap.total_count,
  (SELECT count(*) FROM public.match_members a JOIN public.match_members b ON b.match_id=a.match_id JOIN public.matches m ON m.id=a.match_id
   WHERE a.player_id=actor AND b.player_id=c.id AND a.status='Confirmed' AND b.status='Confirmed' AND m.status='Verified') AS shared_matches,
  (SELECT avg(r.teamwork) FROM public.reviews r JOIN public.matches m ON m.id=r.match_id
   WHERE m.status='Verified' AND r.status='Published' AND r.reviewer_id=actor AND r.reviewed_player_id=c.id) AS teamwork
 FROM candidates c CROSS JOIN LATERAL (
  SELECT (SELECT count(*) FROM (SELECT jsonb_array_elements_text(viewer.availability_windows) INTERSECT SELECT jsonb_array_elements_text(c.availability_windows)) i) AS common_count,
   (SELECT count(*) FROM (SELECT jsonb_array_elements_text(viewer.availability_windows) UNION SELECT jsonb_array_elements_text(c.availability_windows)) u) AS total_count
 ) overlap WHERE c.candidate_position IS NOT NULL
 )
 SELECT c.username,c.display_name,c.skill_level,c.preferred_district,
  jsonb_build_object('sport',p_sport,'position_pair',least(viewer_position,c.candidate_position)||'__'||greatest(viewer_position,c.candidate_position),
   'skill_gap',abs(array_position(ARRAY['beginner','intermediate','advanced','professional'],viewer.skill_level)-array_position(ARRAY['beginner','intermediate','advanced','professional'],c.skill_level)),
   'experience_gap_years',abs(viewer.experience_years-c.experience_years),
   'availability_overlap_ratio',c.common_count::numeric/nullif(c.total_count,0),
   -- Existing feature builder's documented district-distance approximation; never a GPS distance.
   'distance_km',CASE WHEN lower(viewer.preferred_district)=lower(c.preferred_district) THEN 6.5 ELSE 18.0 END,
   'previous_shared_matches',c.shared_matches,'prior_teamwork_rating',c.teamwork,
   'average_reliability_score',(viewer.reliability_score+c.reliability_score)/2,
   'playing_style_pair',least(viewer.playing_style,c.playing_style)||'__'||greatest(viewer.playing_style,c.playing_style))
 FROM pairs c WHERE c.common_count>0 AND c.shared_matches<=1000
 ORDER BY c.username COLLATE "C" LIMIT p_limit;
END; $$;
REVOKE ALL ON FUNCTION public.list_player_recommendation_inputs(text,text,text,text,text,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.list_player_recommendation_inputs(text,text,text,text,text,text,integer) TO authenticated;

COMMIT;
