-- Reviewable DATA step that removes ONLY project-generated contact assignments (source = 'project_generated').
-- Player-entered and real contacts, profiles and the legacy private_phone are never touched. Requires migration 029.
-- Same safety model as provision-generated-contacts.sql: the default (rehearsal) mode proves the result and ends
-- with an exception carrying a JSON before/after report, which rolls everything back. To apply for real, after
-- explicit owner approval: set the mode to 'commit' AND replace the final ROLLBACK with COMMIT.
BEGIN;
SET LOCAL plpgsql.check_asserts = on;
SELECT set_config('pg.contacts_mode', 'rehearsal', true); -- 'rehearsal' (default) or 'commit'

DO $$ BEGIN
  ASSERT to_regprocedure('app_private.retire_generated_player_contacts()') IS NOT NULL, 'migration 029 must be applied first';
END $$;

CREATE TEMP TABLE pg_retire_before AS
  SELECT (SELECT md5(coalesce(string_agg(to_jsonb(c)::text, '|' ORDER BY c.player_id), '')) FROM public.player_contacts c WHERE c.source <> 'project_generated') AS kept_digest,
         (SELECT md5(coalesce(string_agg(p.id || ':' || coalesce(p.private_phone, ''), '|' ORDER BY p.id), '')) FROM public.profiles p) AS phones_digest,
         (SELECT md5(coalesce(string_agg(to_jsonb(p)::text, '|' ORDER BY p.id), '')) FROM public.profiles p) AS profiles_digest,
         (SELECT count(*) FROM public.player_contacts) AS contacts_total,
         (SELECT count(*) FROM public.player_contacts WHERE source = 'project_generated') AS generated_rows,
         (SELECT count(*) FROM public.player_contacts WHERE source <> 'project_generated') AS other_rows;

DO $$ BEGIN
  IF NOT has_function_privilege(current_user, 'app_private.retire_generated_player_contacts()', 'EXECUTE') THEN
    EXECUTE format('GRANT EXECUTE ON FUNCTION app_private.retire_generated_player_contacts() TO %I', current_user);
    PERFORM set_config('pg.contacts_granted', 'yes', true);
  END IF;
END $$;
CREATE TEMP TABLE pg_retire_result AS SELECT app_private.retire_generated_player_contacts() AS result;
DO $$ BEGIN
  IF current_setting('pg.contacts_granted', true) = 'yes' THEN
    EXECUTE format('REVOKE EXECUTE ON FUNCTION app_private.retire_generated_player_contacts() FROM %I', current_user);
  END IF;
END $$;

DO $$ DECLARE b record; r jsonb; report jsonb; BEGIN
  SELECT * INTO b FROM pg_retire_before;
  SELECT result INTO r FROM pg_retire_result;
  ASSERT NOT EXISTS (SELECT 1 FROM public.player_contacts WHERE source = 'project_generated'), 'all generated assignments removed';
  ASSERT (r->>'removed')::integer = b.generated_rows, 'removed count matches the generated rows that existed';
  ASSERT (SELECT md5(coalesce(string_agg(to_jsonb(c)::text, '|' ORDER BY c.player_id), '')) FROM public.player_contacts c) = b.kept_digest, 'other contacts unchanged';
  ASSERT (SELECT count(*) FROM public.player_contacts) = b.other_rows, 'only generated rows were removed';
  ASSERT (SELECT md5(coalesce(string_agg(p.id || ':' || coalesce(p.private_phone, ''), '|' ORDER BY p.id), '')) FROM public.profiles p) = b.phones_digest, 'private_phone values (including the super_admin) unchanged';
  ASSERT (SELECT md5(coalesce(string_agg(to_jsonb(p)::text, '|' ORDER BY p.id), '')) FROM public.profiles p) = b.profiles_digest, 'profiles unchanged';
  report := jsonb_build_object(
    'before', jsonb_build_object('total_contacts', b.contacts_total, 'project_generated_rows', b.generated_rows, 'other_contacts', b.other_rows),
    'retirement', r,
    'after', jsonb_build_object('total_contacts', (SELECT count(*) FROM public.player_contacts), 'project_generated_rows', 0, 'other_contacts', (SELECT count(*) FROM public.player_contacts)),
    'unchanged', jsonb_build_object('other_contacts', true, 'profiles_and_private_phone', true),
    'checks', 'all assertions passed');
  CREATE TEMP TABLE pg_retire_report AS SELECT report;
  IF current_setting('pg.contacts_mode', true) IS DISTINCT FROM 'commit' THEN
    RAISE EXCEPTION 'REHEARSAL_REPORT (rolled back, nothing saved): %', report;
  END IF;
END $$;

-- Never reached in rehearsal mode (the exception above rolls back). Replace with COMMIT only after explicit owner approval.
ROLLBACK;
