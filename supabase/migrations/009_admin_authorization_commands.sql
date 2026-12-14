-- Phase 1 draft. Account provisioning and role changes remain outside this command.
BEGIN;

CREATE FUNCTION public.admin_apply_operation(
  p_operation text, p_target_id uuid, p_state text, p_reason text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  actor_id uuid := auth.uid();
  previous_state text;
  entity_type text;
  operation_reason text := nullif(btrim(p_reason), '');
BEGIN
  IF actor_id IS NULL OR app_private.active_role() IS DISTINCT FROM 'super_admin' THEN
    RAISE EXCEPTION 'Active Super Admin required' USING ERRCODE = '42501';
  END IF;
  IF p_target_id IS NULL OR p_state IS NULL OR length(operation_reason) > 1000 THEN
    RAISE EXCEPTION 'Invalid administrative operation payload' USING ERRCODE = '22023';
  END IF;

  CASE p_operation
    WHEN 'facility_status' THEN
      entity_type := 'facility';
      SELECT verification_status INTO previous_state FROM public.facilities
        WHERE id = p_target_id FOR UPDATE;
      IF previous_state IS NOT NULL AND p_state IN ('active', 'suspended') AND p_state <> previous_state THEN
        UPDATE public.facilities SET verification_status = p_state WHERE id = p_target_id;
      ELSE
        RAISE EXCEPTION 'Facility status change unavailable' USING ERRCODE = '22023';
      END IF;
    WHEN 'account_status' THEN
      entity_type := 'profile';
      SELECT account_status INTO previous_state FROM public.profiles
        WHERE id = p_target_id AND role_key IN ('player', 'owner') FOR UPDATE;
      IF previous_state IN ('active', 'suspended') AND p_state IN ('active', 'suspended') AND p_state <> previous_state THEN
        UPDATE public.profiles SET account_status = p_state WHERE id = p_target_id;
      ELSE
        RAISE EXCEPTION 'Account status change unavailable' USING ERRCODE = '22023';
      END IF;
    WHEN 'report_decision' THEN
      entity_type := 'misconduct_report';
      SELECT status INTO previous_state FROM public.misconduct_reports WHERE id = p_target_id FOR UPDATE;
      IF previous_state IN ('Submitted', 'Under Review') AND p_state IN ('Resolved', 'Dismissed') THEN
        UPDATE public.misconduct_reports SET status = p_state, assigned_admin_id = actor_id,
          decision_notes = operation_reason, resolved_at = now() WHERE id = p_target_id;
      ELSE
        RAISE EXCEPTION 'Report decision unavailable' USING ERRCODE = '22023';
      END IF;
    WHEN 'promotion_status' THEN
      entity_type := 'promotion';
      SELECT p.status INTO previous_state
        FROM public.promotions_events p JOIN public.facilities f ON f.id = p.facility_id
        WHERE p.id = p_target_id AND (p_state = 'Removed' OR p.owner_id = f.owner_id)
        FOR UPDATE OF p, f;
      IF (previous_state = 'Pending' AND p_state = 'Active')
        OR (previous_state IN ('Pending', 'Active') AND p_state = 'Removed') THEN
        UPDATE public.promotions_events SET status = p_state WHERE id = p_target_id;
      ELSE
        RAISE EXCEPTION 'Promotion status change unavailable' USING ERRCODE = '22023';
      END IF;
    ELSE
      RAISE EXCEPTION 'Unsupported administrative operation' USING ERRCODE = '22023';
  END CASE;

  INSERT INTO public.audit_logs
    (actor_id, actor_role, action, target_entity_type, target_entity_id, reason, metadata)
  VALUES
    (actor_id, 'super_admin', p_operation, entity_type, p_target_id::text, operation_reason,
     jsonb_build_object('previous_state', previous_state, 'new_state', p_state));
END;
$$;

REVOKE ALL ON FUNCTION public.admin_apply_operation(text, uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_apply_operation(text, uuid, text, text) TO authenticated;

DROP POLICY audit_logs_admin_read ON public.audit_logs;
CREATE POLICY audit_logs_admin_read ON public.audit_logs FOR SELECT TO authenticated
  USING (app_private.active_role() = 'super_admin');
GRANT SELECT (id, actor_id, actor_role, action, target_entity_type, target_entity_id, reason, metadata, created_at)
  ON public.audit_logs TO authenticated;

COMMIT;
