-- Draft; separate authorization required. Preserves contact history and all facility rows.
BEGIN;
ALTER TABLE public.contact_requests ADD COLUMN subject text CHECK(length(subject) BETWEEN 1 AND 160);
ALTER TABLE public.contact_requests ADD COLUMN sender_phone text CHECK(sender_phone ~ '^\+?[0-9 ()-]{7,24}$');
ALTER TABLE public.contact_requests ADD COLUMN status text NOT NULL DEFAULT 'New' CHECK(status IN ('New','Read','Closed','Spam'));
GRANT SELECT(subject,sender_phone,status) ON public.contact_requests TO authenticated;
CREATE FUNCTION public.submit_contact_request_v2(p_name text,p_email text,p_sender_type text,p_message text,p_subject text DEFAULT NULL,p_phone text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $$ DECLARE mail text:=lower(btrim(p_email)); BEGIN
 IF coalesce(length(btrim(p_name)),0) NOT BETWEEN 1 AND 100 OR coalesce(length(mail),0) NOT BETWEEN 3 AND 254
 OR mail !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' OR coalesce(p_sender_type,'') NOT IN ('guest','player','owner')
 OR coalesce(length(btrim(p_message)),0) NOT BETWEEN 1 AND 3000
 OR (p_subject IS NOT NULL AND length(btrim(p_subject)) NOT BETWEEN 1 AND 160)
 OR (p_phone IS NOT NULL AND p_phone !~ '^\+?[0-9 ()-]{7,24}$') THEN
 RAISE EXCEPTION 'Invalid contact request' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(7264192);
 IF (SELECT count(*) FROM public.contact_requests WHERE created_at>=now()-interval '1 hour')>=100
 OR (SELECT count(*) FROM public.contact_requests WHERE sender_email=mail AND created_at>=now()-interval '1 hour')>=3 THEN
 RAISE EXCEPTION 'Contact submission rate limit' USING ERRCODE='P0001'; END IF;
 INSERT INTO public.contact_requests(sender_name,sender_email,sender_type,message,subject,sender_phone)
 VALUES(btrim(p_name),mail,p_sender_type,btrim(p_message),nullif(btrim(p_subject),''),p_phone);
END; $$;
CREATE OR REPLACE FUNCTION public.submit_contact_request(p_name text,p_email text,p_sender_type text,p_message text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $$ SELECT public.submit_contact_request_v2(p_name,p_email,p_sender_type,p_message,NULL,NULL); $$;
CREATE FUNCTION public.set_contact_request_status(p_id uuid,p_status text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $$ BEGIN
 IF app_private.active_role() IS DISTINCT FROM 'super_admin' THEN RAISE EXCEPTION 'Super Admin required' USING ERRCODE='42501'; END IF;
 IF p_status IS NULL OR p_status NOT IN ('New','Read','Closed','Spam') THEN RAISE EXCEPTION 'Invalid status' USING ERRCODE='22023'; END IF;
 UPDATE public.contact_requests SET status=p_status WHERE id=p_id;
 IF NOT FOUND THEN RETURN false; END IF;
 INSERT INTO public.audit_logs(actor_id,actor_role,action,target_entity_type,target_entity_id,reason)
 VALUES(auth.uid(),'super_admin','contact_status','contact_request',p_id::text,p_status);
 RETURN true;
END; $$;
CREATE FUNCTION public.list_my_account_notifications(p_after uuid DEFAULT NULL,p_limit integer DEFAULT 25)
RETURNS TABLE(id uuid,title text,message text,status text,created_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $$ BEGIN
 IF app_private.active_role() IS NULL THEN RAISE EXCEPTION 'Active account required' USING ERRCODE='42501'; END IF;
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Invalid page' USING ERRCODE='22023'; END IF;
 RETURN QUERY SELECT n.id,n.title,n.message,n.status,n.created_at FROM public.notifications n
 WHERE n.recipient_id=auth.uid() AND n.channel='in_app' AND (p_after IS NULL OR n.id>p_after) ORDER BY n.id LIMIT p_limit;
END; $$;
CREATE FUNCTION public.mark_my_account_notification(p_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $$ BEGIN
 IF app_private.active_role() IS NULL THEN RAISE EXCEPTION 'Active account required' USING ERRCODE='42501'; END IF;
 UPDATE public.notifications SET status='Read',read_at=coalesce(read_at,now())
 WHERE id=p_id AND recipient_id=auth.uid() AND channel='in_app' AND status IN ('Unread','Read');
 RETURN FOUND;
END; $$;
CREATE FUNCTION public.list_admin_accounts(p_after uuid DEFAULT NULL,p_limit integer DEFAULT 25)
RETURNS TABLE(id uuid,username text,display_name text,role_key text,account_status text,email_confirmed boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $$ BEGIN
 IF app_private.active_role() IS DISTINCT FROM 'super_admin' THEN RAISE EXCEPTION 'Super Admin required' USING ERRCODE='42501'; END IF;
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Invalid page' USING ERRCODE='22023'; END IF;
 RETURN QUERY SELECT p.id,p.username,p.display_name,p.role_key,p.account_status,u.email_confirmed_at IS NOT NULL
 FROM public.profiles p JOIN auth.users u ON u.id=p.id WHERE p_after IS NULL OR p.id>p_after ORDER BY p.id LIMIT p_limit;
END; $$;
CREATE FUNCTION public.get_my_owner_profile()
RETURNS TABLE(business_name text,business_phone text,business_email text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $$ BEGIN
 IF app_private.active_role() IS DISTINCT FROM 'owner' THEN RAISE EXCEPTION 'Owner required' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT o.business_name,o.business_phone,o.business_email FROM public.owners o WHERE o.user_id=auth.uid();
END; $$;
CREATE FUNCTION public.save_my_owner_profile(p_name text,p_phone text,p_email text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $$ BEGIN
 IF app_private.active_role() IS DISTINCT FROM 'owner' THEN RAISE EXCEPTION 'Owner required' USING ERRCODE='42501'; END IF;
 IF coalesce(length(btrim(p_name)),0) NOT BETWEEN 1 AND 100 OR
 (p_phone IS NOT NULL AND p_phone !~ '^\+?[0-9 ()-]{7,24}$') OR
 (p_email IS NOT NULL AND (length(p_email)>254 OR p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')) THEN
 RAISE EXCEPTION 'Invalid business profile' USING ERRCODE='22023'; END IF;
 UPDATE public.owners SET business_name=btrim(p_name),business_phone=p_phone,business_email=lower(p_email) WHERE user_id=auth.uid();
 IF NOT FOUND THEN RAISE EXCEPTION 'Owner profile required' USING ERRCODE='42501'; END IF;
END; $$;
CREATE FUNCTION public.list_admin_reports(p_after uuid DEFAULT NULL,p_limit integer DEFAULT 25)
RETURNS TABLE(id uuid,reason text,status text,created_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $$ BEGIN
 IF app_private.active_role() IS DISTINCT FROM 'super_admin' THEN RAISE EXCEPTION 'Super Admin required' USING ERRCODE='42501'; END IF;
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Invalid page' USING ERRCODE='22023'; END IF;
 RETURN QUERY SELECT r.id,r.description,r.status,r.created_at FROM public.misconduct_reports r
 WHERE p_after IS NULL OR r.id>p_after ORDER BY r.id LIMIT p_limit;
END; $$;
CREATE FUNCTION public.list_admin_facilities(p_after uuid DEFAULT NULL,p_limit integer DEFAULT 25)
RETURNS TABLE(id uuid,slug text,name text,owner_id uuid,display_address text,business_phone text,verification_status text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $$ BEGIN
 IF app_private.active_role() IS DISTINCT FROM 'super_admin' THEN RAISE EXCEPTION 'Super Admin required' USING ERRCODE='42501'; END IF;
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Invalid page' USING ERRCODE='22023'; END IF;
 RETURN QUERY SELECT f.id,f.slug,f.name,f.owner_id,f.display_address,f.business_phone,f.verification_status FROM public.facilities f
 WHERE p_after IS NULL OR f.id>p_after ORDER BY f.id LIMIT p_limit;
END; $$;
REVOKE ALL ON FUNCTION public.submit_contact_request_v2(text,text,text,text,text,text),public.set_contact_request_status(uuid,text),public.list_admin_facilities(uuid,integer),
 public.list_my_account_notifications(uuid,integer),public.mark_my_account_notification(uuid),public.list_admin_accounts(uuid,integer),public.list_admin_reports(uuid,integer),public.get_my_owner_profile(),public.save_my_owner_profile(text,text,text)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.submit_contact_request_v2(text,text,text,text,text,text) TO anon,authenticated;
GRANT EXECUTE ON FUNCTION public.set_contact_request_status(uuid,text),public.list_my_account_notifications(uuid,integer),public.list_admin_facilities(uuid,integer),
 public.mark_my_account_notification(uuid),public.list_admin_accounts(uuid,integer),public.list_admin_reports(uuid,integer),public.get_my_owner_profile(),public.save_my_owner_profile(text,text,text) TO authenticated;
-- Home can still render its public featured facility catalog. Player/Match/booking data requires sign-in.
REVOKE EXECUTE ON FUNCTION public.list_public_players(integer),public.search_community_players(text,text,text,text,text,text,integer),
 public.get_community_player(text),public.list_bookable_slots(uuid,date,integer),public.list_community_events() FROM anon;
REVOKE SELECT ON public.matches FROM anon;
REVOKE SELECT(id,sport_id,division,district,area,starts_at,ends_at,required_players,skill_level,status) ON public.matches FROM anon;
COMMIT;
