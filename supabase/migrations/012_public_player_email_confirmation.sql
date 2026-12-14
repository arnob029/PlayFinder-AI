CREATE OR REPLACE FUNCTION public.list_public_players(p_limit integer DEFAULT 100)
RETURNS TABLE (username text, display_name text, skill_level text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT p.username, p.display_name, player.skill_level
  FROM public.profiles p
  JOIN public.player_profiles player ON player.user_id = p.id
  WHERE p.role_key = 'player'
    AND p.account_status = 'active'
    AND EXISTS (
      SELECT 1
      FROM auth.users account
      WHERE account.id = p.id
        AND account.email_confirmed_at IS NOT NULL
    )
  ORDER BY p.username
  LIMIT least(greatest(coalesce(p_limit, 100), 0), 100);
$$;
