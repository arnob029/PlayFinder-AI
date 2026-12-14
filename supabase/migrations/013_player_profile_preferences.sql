-- Forward-only draft. The browser uses self-scoped RPCs, without raw table privileges.
CREATE FUNCTION app_private.editable_player_positions()
RETURNS TABLE (sport_slug text, position_key text)
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, pg_temp
AS $$
    VALUES ('football','goalkeeper'),('football','defender'),('football','midfielder'),('football','forward'),
           ('cricket','batter'),('cricket','bowler'),('cricket','all_rounder'),('cricket','wicket_keeper'),
           ('badminton','singles'),('badminton','doubles');
$$;
REVOKE ALL ON FUNCTION app_private.editable_player_positions() FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.get_my_player_preferences()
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
        )
    );
END;
$$;

CREATE FUNCTION public.save_my_player_preferences(p_skill text, p_positions text[])
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE actor uuid := auth.uid();
BEGIN
    IF actor IS NULL OR app_private.active_role() IS DISTINCT FROM 'player' THEN
        RAISE EXCEPTION 'Active Player required' USING ERRCODE = '42501';
    END IF;
    IF p_skill IS NULL OR p_skill NOT IN ('beginner','intermediate','advanced','professional') OR p_positions IS NULL
        OR cardinality(p_positions) > 10 OR coalesce(array_ndims(p_positions), 1) <> 1 OR EXISTS (
            SELECT FROM unnest(p_positions) requested(key)
            WHERE NOT EXISTS (
                SELECT FROM app_private.editable_player_positions() allowed JOIN public.sports s ON s.slug = allowed.sport_slug
                WHERE s.slug || ':' || allowed.position_key = requested.key
            )
        ) THEN
        RAISE EXCEPTION 'Invalid Player preferences' USING ERRCODE = '22023';
    END IF;

    -- The row lock also serializes the position replacement for the same Player.
    UPDATE public.player_profiles SET skill_level = p_skill, updated_at = now() WHERE user_id = actor;
    IF NOT FOUND THEN RAISE EXCEPTION 'Player profile required' USING ERRCODE = '42501'; END IF;

    DELETE FROM public.player_sport_positions p USING public.sports s, app_private.editable_player_positions() allowed
    WHERE p.player_id = actor AND p.sport_id = s.id AND s.slug = allowed.sport_slug AND p.position_key = allowed.position_key
        AND NOT (s.slug || ':' || p.position_key = ANY(p_positions));
    INSERT INTO public.player_sport_positions (player_id,sport_id,position_key)
    SELECT actor,s.id,allowed.position_key
    FROM app_private.editable_player_positions() allowed JOIN public.sports s ON s.slug = allowed.sport_slug
    WHERE s.slug || ':' || allowed.position_key = ANY(p_positions)
    ON CONFLICT (player_id,sport_id,position_key) DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_player_preferences(), public.save_my_player_preferences(text,text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_player_preferences(), public.save_my_player_preferences(text,text[]) TO authenticated;
