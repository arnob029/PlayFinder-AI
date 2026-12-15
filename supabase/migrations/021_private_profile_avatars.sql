-- Draft; requires separate staging authorization. Private, owner-scoped Storage.
BEGIN;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 VALUES('profile-avatars','profile-avatars',false,2097152,ARRAY['image/jpeg','image/png','image/webp'])
 ON CONFLICT(id) DO NOTHING;
DO $$ BEGIN
 IF NOT EXISTS(SELECT FROM storage.buckets WHERE id='profile-avatars' AND NOT public AND file_size_limit=2097152
 AND allowed_mime_types=ARRAY['image/jpeg','image/png','image/webp']) THEN
 RAISE EXCEPTION 'Existing avatar bucket configuration differs'; END IF;
END; $$;
CREATE FUNCTION app_private.can_read_avatar(p_name text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $$ SELECT app_private.active_role() IS NOT NULL AND EXISTS(
 SELECT FROM public.profiles p WHERE p.avatar_url=p_name AND p.account_status='active'
 AND (p.id=auth.uid() OR EXISTS(SELECT FROM app_private.community_public_players c WHERE c.username=p.username))); $$;
REVOKE ALL ON FUNCTION app_private.can_read_avatar(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION app_private.can_read_avatar(text) TO authenticated;
CREATE POLICY profile_avatar_read ON storage.objects FOR SELECT TO authenticated
 USING(bucket_id='profile-avatars' AND (app_private.can_read_avatar(name) OR
  (split_part(name,'/',1)=auth.uid()::text AND app_private.active_role() IS NOT NULL)));
CREATE POLICY profile_avatar_insert ON storage.objects FOR INSERT TO authenticated
 WITH CHECK(bucket_id='profile-avatars' AND app_private.active_role() IS NOT NULL
 AND name ~ ('^'||auth.uid()::text||'/[0-9a-f-]{36}\.(jpg|png|webp)$'));
-- No object updates or upserts. A replacement always gets a fresh opaque key.
CREATE POLICY profile_avatar_delete ON storage.objects FOR DELETE TO authenticated
 USING(bucket_id='profile-avatars' AND split_part(name,'/',1)=auth.uid()::text AND app_private.active_role() IS NOT NULL
 AND NOT app_private.can_read_avatar(name));
CREATE FUNCTION public.get_my_avatar()
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $$ BEGIN
 IF auth.uid() IS NULL OR app_private.active_role() IS NULL THEN RAISE EXCEPTION 'Active account required' USING ERRCODE='42501'; END IF;
 RETURN (SELECT avatar_url FROM public.profiles WHERE id=auth.uid());
END; $$;
CREATE FUNCTION public.set_my_avatar(p_path text,p_expected text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $$ DECLARE actor uuid:=auth.uid(); previous text;
BEGIN
 IF actor IS NULL OR app_private.active_role() IS NULL THEN RAISE EXCEPTION 'Active account required' USING ERRCODE='42501'; END IF;
 IF p_path IS NOT NULL AND (p_path !~ ('^'||actor::text||'/[0-9a-f-]{36}\.(jpg|png|webp)$')
 OR NOT EXISTS(SELECT FROM storage.objects WHERE bucket_id='profile-avatars' AND name=p_path)) THEN
 RAISE EXCEPTION 'Invalid avatar object' USING ERRCODE='22023'; END IF;
 SELECT avatar_url INTO previous FROM public.profiles WHERE id=actor FOR UPDATE;
 IF previous IS DISTINCT FROM p_expected THEN RETURN false; END IF;
 UPDATE public.profiles SET avatar_url=p_path,updated_at=now() WHERE id=actor;
 RETURN true;
END; $$;
CREATE FUNCTION public.get_profile_avatar_paths(p_usernames text[])
RETURNS TABLE(username text,path text) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $$ BEGIN
 IF app_private.active_role() IS NULL THEN RAISE EXCEPTION 'Active account required' USING ERRCODE='42501'; END IF;
 IF p_usernames IS NULL OR cardinality(p_usernames)>26 OR coalesce(array_ndims(p_usernames),1)<>1 THEN
 RAISE EXCEPTION 'Invalid avatar lookup' USING ERRCODE='22023'; END IF;
 RETURN QUERY SELECT p.username,p.avatar_url FROM public.profiles p WHERE p.username=ANY(p_usernames)
 AND p.avatar_url IS NOT NULL AND p.account_status='active' AND
 (p.id=auth.uid() OR EXISTS(SELECT FROM app_private.community_public_players c WHERE c.username=p.username));
END; $$;
REVOKE ALL ON FUNCTION public.get_my_avatar(),public.set_my_avatar(text,text),public.get_profile_avatar_paths(text[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_avatar(),public.set_my_avatar(text,text),public.get_profile_avatar_paths(text[]) TO authenticated;
COMMIT;
