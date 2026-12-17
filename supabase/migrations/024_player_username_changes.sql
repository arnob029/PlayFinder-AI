-- Additive only: two functions. No table, row, constraint, policy or table-grant changes.
-- Neither function accepts a target user; both act on auth.uid() alone, and direct
-- UPDATE of profiles.username remains ungranted.
BEGIN;

CREATE FUNCTION public.check_my_username_availability(p_username text)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE actor uuid := auth.uid(); candidate text := btrim(p_username);
BEGIN
    IF actor IS NULL OR app_private.active_role() IS DISTINCT FROM 'player' THEN
        RAISE EXCEPTION 'Active Player required' USING ERRCODE = '42501';
    END IF;
    -- Validate before lowercasing, so only ASCII input is accepted.
    IF candidate IS NULL OR candidate !~ '^[A-Za-z0-9_]{3,32}$' THEN
        RETURN 'invalid';
    END IF;
    candidate := lower(candidate);
    IF EXISTS (SELECT FROM public.profiles WHERE id = actor AND username = candidate) THEN
        RETURN 'unchanged';
    END IF;
    IF EXISTS (SELECT FROM public.profiles WHERE id <> actor AND lower(username) = candidate) THEN
        RETURN 'taken';
    END IF;
    RETURN 'available';
END;
$$;

CREATE FUNCTION public.change_my_username(p_username text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE actor uuid := auth.uid(); candidate text := btrim(p_username);
BEGIN
    IF actor IS NULL OR app_private.active_role() IS DISTINCT FROM 'player' THEN
        RAISE EXCEPTION 'Active Player required' USING ERRCODE = '42501';
    END IF;
    IF candidate IS NULL OR candidate !~ '^[A-Za-z0-9_]{3,32}$' THEN
        RETURN 'invalid';
    END IF;
    candidate := lower(candidate);
    IF EXISTS (SELECT FROM public.profiles WHERE id <> actor AND lower(username) = candidate) THEN
        RETURN 'taken';
    END IF;
    -- A concurrent claim of the same name can pass the check above; the unique
    -- constraint on profiles.username decides the winner.
    BEGIN
        UPDATE public.profiles SET username = candidate, updated_at = now()
        WHERE id = actor AND username <> candidate;
        IF NOT FOUND THEN
            RETURN 'unchanged';
        END IF;
    EXCEPTION WHEN unique_violation THEN
        RETURN 'taken';
    END;
    RETURN 'saved';
END;
$$;

REVOKE ALL ON FUNCTION public.check_my_username_availability(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.change_my_username(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_my_username_availability(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.change_my_username(text) TO authenticated;

COMMIT;
