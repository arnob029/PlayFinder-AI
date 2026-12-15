-- Forward-only draft. Public catalog, statuses, owners, pins and slots remain untouched.
BEGIN;
CREATE FUNCTION public.list_pending_facility_previews(p_after uuid DEFAULT NULL,p_limit integer DEFAULT 100,p_slug text DEFAULT NULL)
RETURNS TABLE(id uuid,slug text,name text,division text,district text,area text,
  facility_type text,ground_type text,verification_status text,sports text[])
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT (
    app_private.active_role() IS NOT DISTINCT FROM 'super_admin'
    OR (app_private.active_role() IS NOT DISTINCT FROM 'player'
      AND EXISTS(SELECT 1 FROM public.player_profiles p JOIN auth.users u ON u.id = p.user_id
        WHERE p.user_id = auth.uid() AND u.email_confirmed_at IS NOT NULL))
  ) THEN RAISE EXCEPTION 'Verified Player or Super Admin required' USING ERRCODE = '42501'; END IF;
  IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 500 OR length(p_slug) > 200 THEN
    RAISE EXCEPTION 'Invalid preview query' USING ERRCODE = '22023';
  END IF;
  RETURN QUERY SELECT f.id,f.slug,f.name,f.division,f.district,f.area,f.facility_type,
    f.ground_type,f.verification_status,
    ARRAY(SELECT s.slug FROM public.facility_sports fs JOIN public.sports s ON s.id = fs.sport_id
      WHERE fs.facility_id = f.id ORDER BY s.slug)
  FROM public.facilities f WHERE f.verification_status = 'pending_verification'
    AND (p_after IS NULL OR f.id > p_after) AND (p_slug IS NULL OR f.slug = p_slug)
  ORDER BY f.id LIMIT p_limit;
END;
$$;
REVOKE ALL ON FUNCTION public.list_pending_facility_previews(uuid,integer,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_pending_facility_previews(uuid,integer,text) TO authenticated;
COMMIT;
