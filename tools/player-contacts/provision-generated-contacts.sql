-- Reviewable DATA step for generated Player contacts. NOT a migration and never run automatically.
-- Requires migration 029.
--
-- DEFAULT (rehearsal) MODE changes nothing: after all assertions pass, the script ends with an exception that
-- carries a JSON before/after report and rolls the transaction back. The hosted CLI shows only the last result
-- or error of a script, so the report travels in that error ("REHEARSAL_REPORT (rolled back, nothing saved)").
-- To apply for real, after explicit owner approval: set the mode below to 'commit' AND replace the final
-- ROLLBACK with COMMIT; then run it once.
--
-- It only INSERTS missing rows for generated Players (internal provenance marker). A Player's number and
-- WhatsApp display setting depend only on that Player's rank, so reruns and partial states reproduce the same
-- assignments. The numbers are project-generated contact data (+88012XXXXXXXX): not known to be owned, active,
-- unallocated or registered on WhatsApp. 3 of every 5 ranks show the WhatsApp button; that is a display
-- setting, not a verification. Existing contacts, real Players and the legacy profiles.private_phone
-- (including the super_admin's) are never changed.
BEGIN;
SET LOCAL plpgsql.check_asserts = on;
SELECT set_config('pg.contacts_mode', 'rehearsal', true); -- 'rehearsal' (default) or 'commit'

DO $$ BEGIN
  ASSERT to_regprocedure('app_private.provision_generated_player_contacts()') IS NOT NULL, 'migration 029 must be applied first';
END $$;

CREATE TEMP TABLE pg_contacts_before AS
  SELECT (SELECT md5(coalesce(string_agg(to_jsonb(p)::text, '|' ORDER BY p.id), '')) FROM public.profiles p) AS profiles_digest,
         (SELECT md5(coalesce(string_agg(p.id || ':' || coalesce(p.private_phone, ''), '|' ORDER BY p.id), '')) FROM public.profiles p) AS private_phone_digest,
         (SELECT md5(coalesce(string_agg(to_jsonb(c)::text, '|' ORDER BY c.player_id), '')) FROM public.player_contacts c WHERE c.source <> 'project_generated') AS existing_digest,
         (SELECT count(*) FROM public.player_contacts) AS contacts_total,
         (SELECT count(*) FROM public.player_contacts WHERE source = 'project_generated') AS generated_rows,
         (SELECT count(*) FROM public.profiles p JOIN auth.users u ON u.id = p.id WHERE u.raw_app_meta_data ->> 'synthetic_seed' IN ('synergy-v1', 'synergy-v2')) AS generated_players,
         (SELECT count(*) FROM public.profiles p JOIN auth.users u ON u.id = p.id WHERE u.raw_app_meta_data ->> 'synthetic_seed' IN ('synergy-v1', 'synergy-v2')
            AND EXISTS (SELECT FROM public.player_contacts c WHERE c.player_id = p.id)) AS generated_with_contact;

-- Grant execute only if the executing role lacks it, and revoke exactly that grant afterwards.
DO $$ BEGIN
  IF NOT has_function_privilege(current_user, 'app_private.provision_generated_player_contacts()', 'EXECUTE') THEN
    EXECUTE format('GRANT EXECUTE ON FUNCTION app_private.provision_generated_player_contacts() TO %I', current_user);
    PERFORM set_config('pg.contacts_granted', 'yes', true);
  END IF;
END $$;
CREATE TEMP TABLE pg_contacts_result AS SELECT app_private.provision_generated_player_contacts() AS result;
DO $$ BEGIN
  IF current_setting('pg.contacts_granted', true) = 'yes' THEN
    EXECUTE format('REVOKE EXECUTE ON FUNCTION app_private.provision_generated_player_contacts() FROM %I', current_user);
  END IF;
END $$;

DO $$ DECLARE b record; r jsonb; covered integer; offered integer; hidden integer; distinct_numbers integer; report jsonb; BEGIN
  SELECT * INTO b FROM pg_contacts_before;
  SELECT result INTO r FROM pg_contacts_result;
  SELECT count(*), count(*) FILTER (WHERE c.whatsapp_available), count(*) FILTER (WHERE NOT c.whatsapp_available), count(DISTINCT c.phone_e164)
    INTO covered, offered, hidden, distinct_numbers
    FROM public.player_contacts c JOIN public.profiles p ON p.id = c.player_id JOIN auth.users u ON u.id = p.id
    WHERE u.raw_app_meta_data ->> 'synthetic_seed' IN ('synergy-v1', 'synergy-v2');

  ASSERT covered = b.generated_players, 'every generated Player must have a contact (none silently skipped)';
  ASSERT distinct_numbers = covered, 'numbers must be distinct among generated Players';
  ASSERT (SELECT count(*) = count(DISTINCT phone_e164) FROM public.player_contacts), 'no duplicate numbers anywhere';
  ASSERT NOT EXISTS (SELECT 1 FROM public.player_contacts WHERE source = 'project_generated' AND phone_e164 !~ '^\+88012[0-9]{8}$'), 'generated numbers must use +88012 + 8 digits';
  -- The display setting of every generated row must equal the rule for that Player's rank (exact, no tolerance).
  ASSERT NOT EXISTS (
    SELECT 1 FROM (SELECT p.id, (row_number() OVER (ORDER BY p.id) - 1)::integer AS rk FROM public.profiles p JOIN auth.users u ON u.id = p.id
                   WHERE u.raw_app_meta_data ->> 'synthetic_seed' IN ('synergy-v1', 'synergy-v2')) g
    JOIN public.player_contacts c ON c.player_id = g.id AND c.source = 'project_generated'
    WHERE c.whatsapp_available IS DISTINCT FROM app_private.generated_contact_whatsapp(g.rk)), 'WhatsApp display setting must follow the 3-of-5 rank rule';
  -- A fresh run for exactly 1,454 generated Players must give exactly 873 / 581.
  IF b.generated_players = 1454 AND b.generated_with_contact = 0 THEN
    ASSERT offered = 873 AND hidden = 581, format('expected exactly 873 with the button and 581 without, got %s / %s', offered, hidden);
  END IF;
  ASSERT NOT EXISTS (SELECT 1 FROM public.player_contacts WHERE source = 'project_generated' AND (whatsapp_verified_at IS NOT NULL OR whatsapp_verified_phone IS NOT NULL OR whatsapp_consent OR whatsapp_verification_ref IS NOT NULL)), 'no contact may be marked verified merely because the display flag is on';
  ASSERT NOT EXISTS (SELECT 1 FROM public.player_contacts WHERE source <> 'project_generated' AND whatsapp_available), 'display flag only on generated numbers';
  ASSERT (SELECT md5(coalesce(string_agg(to_jsonb(c)::text, '|' ORDER BY c.player_id), '')) FROM public.player_contacts c WHERE c.source <> 'project_generated') = b.existing_digest, 'existing contacts must be unchanged';
  ASSERT (SELECT md5(coalesce(string_agg(p.id || ':' || coalesce(p.private_phone, ''), '|' ORDER BY p.id), '')) FROM public.profiles p) = b.private_phone_digest, 'legacy private_phone values (including the super_admin) must be unchanged';
  ASSERT (SELECT md5(coalesce(string_agg(to_jsonb(p)::text, '|' ORDER BY p.id), '')) FROM public.profiles p) = b.profiles_digest, 'profiles must be unchanged';
  ASSERT (SELECT count(*) FROM public.player_contacts) - b.contacts_total = covered - b.generated_with_contact, 'only missing generated contacts were added';
  ASSERT (r->>'added')::integer = covered - b.generated_with_contact, 'the function result matches the table';

  report := jsonb_build_object(
    'before', jsonb_build_object('generated_players', b.generated_players, 'generated_with_contact', b.generated_with_contact, 'project_generated_rows', b.generated_rows, 'total_contacts', b.contacts_total),
    'provisioning', r,
    'after', jsonb_build_object('generated_with_contact', covered, 'whatsapp_button', offered, 'whatsapp_not_available', hidden, 'distinct_numbers', distinct_numbers,
                                'total_contacts', (SELECT count(*) FROM public.player_contacts), 'added', (SELECT count(*) FROM public.player_contacts) - b.contacts_total),
    'unchanged', jsonb_build_object('existing_contacts', true, 'profiles_and_private_phone', true, 'verification_flags_set', 0),
    'checks', 'all assertions passed');
  CREATE TEMP TABLE pg_contacts_report AS SELECT report;
  IF current_setting('pg.contacts_mode', true) IS DISTINCT FROM 'commit' THEN
    RAISE EXCEPTION 'REHEARSAL_REPORT (rolled back, nothing saved): %', report;
  END IF;
END $$;

-- Never reached in rehearsal mode (the exception above rolls back). Replace with COMMIT only after explicit owner approval.
ROLLBACK;
