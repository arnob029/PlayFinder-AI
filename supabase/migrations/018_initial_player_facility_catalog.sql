-- Forward-only draft. Apply only after separate owner authorization.
-- Listing publication is independent of moderation and booking eligibility.
-- Requires 001-017; preserves source facilities, moderation status and public catalog.
BEGIN;
CREATE TABLE public.player_facility_publications (
  facility_id uuid PRIMARY KEY REFERENCES public.facilities(id) ON DELETE RESTRICT,
  publication_scope text NOT NULL CHECK (publication_scope = 'initial_owner_supplied_20'),
  published_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.player_facility_publications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.player_facility_publications FROM PUBLIC, anon, authenticated;

DO $$
DECLARE expected_slugs text[] := ARRAY[
    'turf-nation-tejgaon',
    'jaff-arena-bashundhara',
    'chatto-turf-chattogram',
    'riverview-sports-arena-firingi-bazar',
    'oxygen-sports-zone-bayazid',
    'game-on-khulna-sonadanga',
    'rajshahi-turf-chondrima',
    'kick-off-rajshahi-shyampur',
    'play-land-rajshahi',
    'futsal-arena-sports-center-boroikandi',
    'goal-indoor-sports-centre-kumarpara',
    'ball-park-sports-center-sadar-para',
    'crossbar-indoor-football-sylhet',
    'sk-sports-arena-shashongachha',
    'cumilla-turf-zone-noapara',
    'k-ali-sports-complex-noapara',
    'ashrafpur-turf-swimming-zone-cumilla',
    'bhuiyan-turf-ground-cumilla',
    'doctors-sports-arena-bahubal',
    'the-hub-tangail'
  ];
BEGIN
  IF (SELECT count(*) FROM public.facilities WHERE slug = ANY(expected_slugs)) <> 20 THEN
    RAISE EXCEPTION 'All 20 original supplied facilities must exist before catalog publication';
  END IF;
  INSERT INTO public.player_facility_publications(facility_id,publication_scope)
    SELECT id,'initial_owner_supplied_20' FROM public.facilities WHERE slug = ANY(expected_slugs)
    ON CONFLICT (facility_id) DO NOTHING;
END;
$$;

CREATE FUNCTION public.list_player_facility_catalog(p_after uuid DEFAULT NULL,p_limit integer DEFAULT 100,p_slug text DEFAULT NULL)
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
    RAISE EXCEPTION 'Invalid catalog query' USING ERRCODE = '22023';
  END IF;
  RETURN QUERY SELECT f.id,f.slug,f.name,f.division,f.district,f.area,f.facility_type,
    f.ground_type,f.verification_status,
    ARRAY(SELECT s.slug FROM public.facility_sports fs JOIN public.sports s ON s.id = fs.sport_id
      WHERE fs.facility_id = f.id ORDER BY s.slug)
  FROM public.facilities f JOIN public.player_facility_publications c ON c.facility_id = f.id
  WHERE f.verification_status IN ('pending_verification','active','under_construction')
    AND (p_after IS NULL OR f.id > p_after) AND (p_slug IS NULL OR f.slug = p_slug)
  ORDER BY f.id LIMIT p_limit;
END;
$$;
REVOKE ALL ON FUNCTION public.list_player_facility_catalog(uuid,integer,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_player_facility_catalog(uuid,integer,text) TO authenticated;
COMMIT;
