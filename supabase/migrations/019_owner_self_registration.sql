-- Draft: requires separate authorization before hosted application. 001-018 are immutable.
BEGIN;
ALTER TABLE public.owner_applications DROP CONSTRAINT owner_applications_status_check;
ALTER TABLE public.owner_applications DROP CONSTRAINT owner_applications_check;
ALTER TABLE public.owner_applications ADD CHECK(status IN ('pending','approved','rejected','self_registered'));
ALTER TABLE public.owner_applications ADD CHECK(
 (status IN ('pending','self_registered') AND reviewed_at IS NULL AND reviewed_by IS NULL)
 OR (status IN ('approved','rejected') AND reviewed_at IS NOT NULL AND reviewed_by IS NOT NULL));
CREATE OR REPLACE FUNCTION public.owner_registration_policy()
RETURNS text LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp
AS $$ SELECT 'self_service_owner_v1'::text; $$;
CREATE OR REPLACE FUNCTION public.provision_account_profile()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  requested_role text := NEW.raw_user_meta_data ->> 'registration_role';
  requested_name text := btrim(NEW.raw_user_meta_data ->> 'account_name');
  requested_display text := btrim(NEW.raw_user_meta_data ->> 'display_name');
  profile_username text;
BEGIN
  IF requested_role IS NULL THEN RETURN NEW; END IF;
  IF requested_role NOT IN ('player','owner')
    OR coalesce(length(requested_display),0) NOT BETWEEN 1 AND 100
    OR coalesce(length(requested_name),0) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Invalid public account profile' USING ERRCODE = '23514';
  END IF;
  IF requested_role = 'player' THEN
    IF requested_name !~ '^[A-Za-z0-9_]{3,32}$' THEN
      RAISE EXCEPTION 'Invalid username' USING ERRCODE = '23514';
    END IF;
    profile_username := lower(requested_name);
  ELSE
    profile_username := 'applicant-' || NEW.id::text;
  END IF;
  -- Only the server-validated public roles player/owner are provisioned; email gating is enforced below.
  INSERT INTO public.profiles (id,username,display_name,role_key)
    VALUES (NEW.id,profile_username,requested_display,requested_role);
  IF requested_role = 'owner' THEN
    INSERT INTO public.owners(user_id,business_name,business_email) VALUES(NEW.id,requested_name,lower(NEW.email));
    INSERT INTO public.owner_applications(user_id,business_name,business_email,status)
      VALUES (NEW.id,requested_name,lower(NEW.email),'self_registered');
  ELSE
    INSERT INTO public.player_profiles(user_id) VALUES (NEW.id);
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.provision_account_profile() FROM PUBLIC, anon, authenticated;


CREATE OR REPLACE FUNCTION app_private.active_role()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $$ SELECT p.role_key FROM public.profiles p JOIN auth.users u ON u.id=p.id
 WHERE p.id=auth.uid() AND p.account_status='active' AND (p.role_key<>'owner' OR u.email_confirmed_at IS NOT NULL); $$;
CREATE OR REPLACE FUNCTION public.protect_profile_identity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $$
BEGIN
 IF auth.uid() IS NOT NULL AND (NEW.id IS DISTINCT FROM OLD.id
 OR (NEW.role_key IS DISTINCT FROM OLD.role_key AND NOT (
  OLD.role_key='player' AND NEW.role_key='owner' AND (
   (app_private.active_role()='super_admin' AND EXISTS(SELECT FROM public.owner_applications a WHERE a.user_id=OLD.id AND a.status='approved' AND a.reviewed_by=auth.uid()))
   OR EXISTS(SELECT FROM public.owner_applications a JOIN public.owners o ON o.user_id=a.user_id JOIN auth.users u ON u.id=a.user_id
    WHERE a.user_id=OLD.id AND a.status='self_registered' AND u.email_confirmed_at IS NOT NULL AND u.raw_user_meta_data->>'registration_role'='owner'
    AND NOT EXISTS(SELECT FROM public.player_profiles pp WHERE pp.user_id=OLD.id)))))
 OR (NEW.account_status IS DISTINCT FROM OLD.account_status AND app_private.active_role() IS DISTINCT FROM 'super_admin')) THEN
 RAISE EXCEPTION 'Protected account fields' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END; $$;
CREATE FUNCTION app_private.activate_registered_owner()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $$
BEGIN
 IF NEW.email_confirmed_at IS NOT NULL AND NEW.raw_user_meta_data->>'registration_role'='owner'
 AND EXISTS(SELECT FROM public.owner_applications a JOIN public.profiles p ON p.id=a.user_id
  WHERE a.user_id=NEW.id AND a.status='pending' AND p.role_key='player' AND p.account_status='active')
 AND NOT EXISTS(SELECT FROM public.player_profiles p WHERE p.user_id=NEW.id) THEN
 INSERT INTO public.owners(user_id,business_name,business_email)
 SELECT user_id,business_name,business_email FROM public.owner_applications WHERE user_id=NEW.id ON CONFLICT(user_id) DO NOTHING;
 UPDATE public.owner_applications SET status='self_registered',reviewed_at=NULL,reviewed_by=NULL WHERE user_id=NEW.id AND status='pending';
 UPDATE public.profiles SET role_key='owner' WHERE id=NEW.id;
 END IF;
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION app_private.activate_registered_owner() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER activate_registered_owner AFTER UPDATE OF email_confirmed_at ON auth.users
 FOR EACH ROW EXECUTE FUNCTION app_private.activate_registered_owner();
-- Convert only legitimate, verified pending Owner registrations; rejected applications and Player accounts are preserved.
INSERT INTO public.owners(user_id,business_name,business_email)
SELECT a.user_id,a.business_name,a.business_email FROM public.owner_applications a JOIN auth.users u ON u.id=a.user_id
 JOIN public.profiles p ON p.id=a.user_id WHERE a.status='pending' AND u.email_confirmed_at IS NOT NULL
 AND u.raw_user_meta_data->>'registration_role'='owner' AND p.role_key='player' AND p.account_status='active'
 AND NOT EXISTS(SELECT FROM public.player_profiles pp WHERE pp.user_id=a.user_id) ON CONFLICT(user_id) DO NOTHING;
UPDATE public.owner_applications a SET status='self_registered',reviewed_at=NULL,reviewed_by=NULL
FROM public.owners o,auth.users u WHERE o.user_id=a.user_id AND u.id=a.user_id AND a.status='pending'
 AND u.email_confirmed_at IS NOT NULL AND u.raw_user_meta_data->>'registration_role'='owner'
 AND NOT EXISTS(SELECT FROM public.player_profiles pp WHERE pp.user_id=a.user_id);
UPDATE public.profiles p SET role_key='owner' FROM public.owner_applications a
 WHERE a.user_id=p.id AND a.status='self_registered' AND p.role_key='player' AND p.account_status='active';
COMMIT;
