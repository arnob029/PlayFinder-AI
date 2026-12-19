-- Additive only: one function. No table, row, constraint, policy or table-grant changes.
-- Lets the sign-up form tell a visitor whether a Player username is free. It answers only
-- 'available', 'taken' or 'invalid' and exposes no profile data. The unique constraint on
-- profiles.username and the registration trigger remain the authority when the account is created.
BEGIN;

CREATE FUNCTION public.check_username_availability(p_username text)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE candidate text := btrim(p_username);
BEGIN
    IF candidate IS NULL OR candidate !~ '^[A-Za-z0-9_]{3,32}$' THEN
        RETURN 'invalid';
    END IF;
    candidate := lower(candidate);
    IF EXISTS (SELECT FROM public.profiles WHERE lower(username) = candidate) THEN
        RETURN 'taken';
    END IF;
    RETURN 'available';
END;
$$;

REVOKE ALL ON FUNCTION public.check_username_availability(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_username_availability(text) TO anon, authenticated;

COMMIT;
