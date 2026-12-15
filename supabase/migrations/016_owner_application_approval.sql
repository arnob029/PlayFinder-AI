-- Forward-only draft. Requires explicit authorization before hosted application.
BEGIN;

CREATE TABLE public.owner_applications (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE RESTRICT,
  business_name text NOT NULL CHECK (length(btrim(business_name)) BETWEEN 1 AND 100),
  business_email text NOT NULL CHECK (length(business_email) <= 254 AND business_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  decision_reason text CHECK (length(decision_reason) <= 1000),
  CHECK ((status = 'pending' AND reviewed_at IS NULL AND reviewed_by IS NULL)
    OR (status <> 'pending' AND reviewed_at IS NOT NULL AND reviewed_by IS NOT NULL))
);
ALTER TABLE public.owner_applications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.owner_applications FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.owner_registration_policy()
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, pg_temp
AS $$ SELECT 'approval_required_v1'::text; $$;
REVOKE ALL ON FUNCTION public.owner_registration_policy() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.owner_registration_policy() TO anon, authenticated;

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
  -- Client metadata expresses an application intent, never an authorized Owner role.
  INSERT INTO public.profiles (id,username,display_name,role_key)
    VALUES (NEW.id,profile_username,requested_display,'player');
  IF requested_role = 'owner' THEN
    INSERT INTO public.owner_applications(user_id,business_name,business_email)
      VALUES (NEW.id,requested_name,lower(NEW.email));
  ELSE
    INSERT INTO public.player_profiles(user_id) VALUES (NEW.id);
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.provision_account_profile() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.protect_profile_identity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND (
    NEW.id IS DISTINCT FROM OLD.id
    OR (NEW.role_key IS DISTINCT FROM OLD.role_key AND NOT (
      OLD.role_key = 'player' AND NEW.role_key = 'owner'
      AND app_private.active_role() IS NOT DISTINCT FROM 'super_admin'
      AND EXISTS (SELECT 1 FROM public.owner_applications a
        WHERE a.user_id = OLD.id AND a.status = 'approved' AND a.reviewed_by = auth.uid())
    ))
    OR (NEW.account_status IS DISTINCT FROM OLD.account_status
      AND app_private.active_role() IS DISTINCT FROM 'super_admin')
  ) THEN RAISE EXCEPTION 'Protected account fields' USING ERRCODE = '42501'; END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.get_my_owner_application()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL OR app_private.active_role() IS NULL THEN
    RAISE EXCEPTION 'Active account required' USING ERRCODE = '42501';
  END IF;
  RETURN (SELECT jsonb_build_object('status',a.status,'business_name',a.business_name,
    'submitted_at',a.submitted_at,'decision_reason',a.decision_reason)
    FROM public.owner_applications a WHERE a.user_id = auth.uid());
END;
$$;

CREATE FUNCTION public.list_owner_applications(p_after uuid DEFAULT NULL, p_limit integer DEFAULT 25)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF app_private.active_role() IS DISTINCT FROM 'super_admin' THEN
    RAISE EXCEPTION 'Active Super Admin required' USING ERRCODE = '42501';
  END IF;
  IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Invalid page size' USING ERRCODE = '22023';
  END IF;
  RETURN (SELECT coalesce(jsonb_agg(to_jsonb(rows) ORDER BY user_id),'[]'::jsonb) FROM (
    SELECT a.user_id,a.business_name,a.business_email,a.submitted_at,
      p.display_name,(u.email_confirmed_at IS NOT NULL) AS email_confirmed
    FROM public.owner_applications a JOIN public.profiles p ON p.id = a.user_id
    JOIN auth.users u ON u.id = a.user_id
    WHERE a.status = 'pending' AND (p_after IS NULL OR a.user_id > p_after)
    ORDER BY a.user_id LIMIT p_limit
  ) rows);
END;
$$;

CREATE FUNCTION public.review_owner_application(p_user_id uuid,p_decision text,p_reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE actor uuid := auth.uid(); application public.owner_applications;
BEGIN
  IF actor IS NULL OR app_private.active_role() IS DISTINCT FROM 'super_admin' THEN
    RAISE EXCEPTION 'Active Super Admin required' USING ERRCODE = '42501';
  END IF;
  IF p_decision IS NULL OR p_decision NOT IN ('approved','rejected')
    OR coalesce(length(btrim(p_reason)),0) NOT BETWEEN 1 AND 1000 OR p_user_id = actor THEN
    RAISE EXCEPTION 'Invalid decision' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO application FROM public.owner_applications WHERE user_id = p_user_id FOR UPDATE;
  IF NOT FOUND OR application.status <> 'pending' THEN
    RAISE EXCEPTION 'Pending application required' USING ERRCODE = '22023';
  END IF;
  PERFORM 1 FROM public.profiles WHERE id = p_user_id AND role_key = 'player' AND account_status = 'active' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Active applicant required' USING ERRCODE = '42501'; END IF;
  IF p_decision = 'approved' AND NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id AND email_confirmed_at IS NOT NULL) THEN
    RAISE EXCEPTION 'Email confirmation required' USING ERRCODE = '22023';
  END IF;
  UPDATE public.owner_applications SET status = p_decision, reviewed_at = now(), reviewed_by = actor,
    decision_reason = btrim(p_reason) WHERE user_id = p_user_id;
  IF p_decision = 'approved' THEN
    INSERT INTO public.owners(user_id,business_name,business_email)
      VALUES (p_user_id,application.business_name,application.business_email);
    UPDATE public.profiles SET role_key = 'owner' WHERE id = p_user_id;
  END IF;
  INSERT INTO public.audit_logs(actor_id,actor_role,action,target_entity_type,target_entity_id,reason,metadata)
    VALUES (actor,'super_admin','owner_application_review','profile',p_user_id::text,btrim(p_reason),
      jsonb_build_object('previous_state','pending','new_state',p_decision));
END;
$$;
REVOKE ALL ON FUNCTION public.get_my_owner_application(),public.list_owner_applications(uuid,integer),public.review_owner_application(uuid,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_owner_application(),public.list_owner_applications(uuid,integer),public.review_owner_application(uuid,text,text) TO authenticated;
COMMIT;
