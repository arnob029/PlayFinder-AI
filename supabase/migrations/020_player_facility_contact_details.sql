-- Draft; separate authorization required. No facility source rows are changed.
BEGIN;
CREATE FUNCTION public.list_player_facility_details(p_after uuid DEFAULT NULL,p_limit integer DEFAULT 100,p_slug text DEFAULT NULL)
RETURNS TABLE(id uuid,slug text,name text,division text,district text,area text,
 facility_type text,ground_type text,verification_status text,sports text[],display_address text,business_phone text,
 latitude double precision,longitude double precision)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $$
BEGIN
 -- Reuse the installed verified-Player/Super-Admin boundary and bounded pagination.
 RETURN QUERY SELECT c.id,c.slug,c.name,c.division,c.district,c.area,c.facility_type,c.ground_type,c.verification_status,c.sports,
  f.display_address,f.business_phone,
  CASE WHEN f.map_pin_verified_at IS NOT NULL THEN public.ST_Y(f.location::public.geometry) END,
  CASE WHEN f.map_pin_verified_at IS NOT NULL THEN public.ST_X(f.location::public.geometry) END
 FROM public.list_player_facility_catalog(p_after,p_limit,p_slug) c JOIN public.facilities f ON f.id=c.id;
END; $$;
REVOKE ALL ON FUNCTION public.list_player_facility_details(uuid,integer,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.list_player_facility_details(uuid,integer,text) TO authenticated;
COMMIT;
