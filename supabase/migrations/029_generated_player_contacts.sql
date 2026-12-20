-- Draft; separate owner authorization required before any hosted application.
-- Migration 029: project-generated contact numbers for generated Player profiles.
--
-- Adds an internal provenance column and an application-level WhatsApp *display* state, a deterministic
-- Bangladesh-format number generator, a provisioning function and a retirement function. Applying this
-- migration does not create, change or delete any contact row; provisioning and retirement are separate,
-- explicitly authorized data steps (tools/player-contacts/*.sql).
--
-- What the generated numbers are: contact data produced by the project. They are NOT known to be owned,
-- active, unallocated or registered on WhatsApp, and no BTRC confirmation exists for any prefix. The
-- generator uses the 012 prefix only because it was reported as unused (never 013-019, which operators use);
-- that is a risk-reduction choice, not a guarantee. The availability flag controls whether the
-- "Contact via WhatsApp" button is displayed; it is not proof that a WhatsApp account exists.
BEGIN;

ALTER TABLE public.player_contacts
  ADD COLUMN source text NOT NULL DEFAULT 'player_provided'
    CONSTRAINT player_contacts_source_check CHECK (source IN ('player_provided', 'project_generated')),
  ADD COLUMN whatsapp_available boolean NOT NULL DEFAULT false,
  -- The display flag can only be set by the project on its own generated numbers. A Player-entered number
  -- still needs consent plus a provider verification (migration 028).
  ADD CONSTRAINT player_contacts_available_source CHECK (NOT whatsapp_available OR source = 'project_generated'),
  ADD CONSTRAINT player_contacts_generated_format CHECK (source <> 'project_generated' OR phone_e164 ~ '^\+88012[0-9]{8}$');

-- A changed number is a different number: it never inherits verification, the display flag or the generated source.
CREATE OR REPLACE FUNCTION app_private.reset_whatsapp_verification()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF NEW.phone_e164 IS DISTINCT FROM OLD.phone_e164 THEN
    NEW.whatsapp_verified_phone := NULL; NEW.whatsapp_verified_at := NULL; NEW.whatsapp_verification_ref := NULL;
    NEW.whatsapp_available := false;
    NEW.source := 'player_provided';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- Deterministic generator: +88012 followed by 8 digits. Multiplying by 48271 (coprime to 10^8) is a bijection
-- modulo 10^8, so distinct indexes always give distinct numbers.
CREATE FUNCTION app_private.generated_contact_phone(p_index integer)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, pg_temp
AS $$
  SELECT CASE WHEN p_index >= 0 AND p_index < 100000000
    THEN '+88012' || lpad((((p_index::bigint * 48271) + 31415927) % 100000000)::text, 8, '0') END
$$;

-- Deterministic 60 / 40 display split by the Player's rank: ranks 0, 1, 2 of every five show the button.
CREATE FUNCTION app_private.generated_contact_whatsapp(p_rank integer)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, pg_temp
AS $$ SELECT p_rank >= 0 AND p_rank % 5 < 3 $$;

-- Gives every generated Player that has no contact a generated number. A Player's number depends only on the
-- Player: the rank of their account among all generated accounts (by id) picks the generator position and the
-- WhatsApp display setting, so retiring and re-provisioning, or filling gaps after a partial removal, always
-- reproduces the same Player-to-number assignments. A candidate already used by any contact, or equal to a
-- legacy profile phone, moves only that Player to the next fixed offset (rank + j * 1,000,003) and is counted in
-- skipped_collisions; no Player is skipped and no other Player's number is affected. The function only inserts:
-- existing contacts are never changed. Generated Players are recognised by the internal provenance marker on
-- their account. A transaction-level advisory lock serialises concurrent runs.
CREATE FUNCTION app_private.provision_generated_player_contacts()
RETURNS jsonb LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
AS $$
DECLARE considered integer := 0; added integer := 0; offered integer := 0; skipped integer := 0; j integer;
  rec record; cand text; legacy text[]; show boolean;
BEGIN
  PERFORM pg_advisory_xact_lock(7029001);
  SELECT coalesce(array_agg(DISTINCT right(regexp_replace(private_phone, '[^0-9]', '', 'g'), 10)), ARRAY[]::text[])
    INTO legacy FROM public.profiles WHERE private_phone IS NOT NULL;
  FOR rec IN
    SELECT g.id, g.rk FROM (
      SELECT p.id, (row_number() OVER (ORDER BY p.id) - 1)::integer AS rk
      FROM public.profiles p JOIN auth.users u ON u.id = p.id
      WHERE u.raw_app_meta_data ->> 'synthetic_seed' IN ('synergy-v1', 'synergy-v2')
    ) g
    WHERE NOT EXISTS (SELECT FROM public.player_contacts c WHERE c.player_id = g.id)
    ORDER BY g.rk
  LOOP
    considered := considered + 1; j := 0;
    LOOP
      cand := app_private.generated_contact_phone(rec.rk + j * 1000003);
      IF cand IS NULL THEN RAISE EXCEPTION 'Generated contact range exhausted' USING ERRCODE = '54000'; END IF;
      EXIT WHEN NOT EXISTS (SELECT FROM public.player_contacts c WHERE c.phone_e164 = cand)
        AND right(regexp_replace(cand, '[^0-9]', '', 'g'), 10) <> ALL (legacy);
      j := j + 1; skipped := skipped + 1;
    END LOOP;
    show := app_private.generated_contact_whatsapp(rec.rk);
    INSERT INTO public.player_contacts(player_id, phone_e164, share_with_players, whatsapp_consent, source, whatsapp_available)
    VALUES (rec.id, cand, true, false, 'project_generated', show);
    added := added + 1; IF show THEN offered := offered + 1; END IF;
  END LOOP;
  RETURN jsonb_build_object('considered', considered, 'added', added, 'whatsapp_available', offered, 'skipped_collisions', skipped);
END;
$$;

-- Removes only project-generated assignments; Player-entered and real contacts are never touched.
CREATE FUNCTION app_private.retire_generated_player_contacts()
RETURNS jsonb LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
AS $$
DECLARE removed integer;
BEGIN
  PERFORM pg_advisory_xact_lock(7029001);
  DELETE FROM public.player_contacts WHERE source = 'project_generated';
  GET DIAGNOSTICS removed = ROW_COUNT;
  RETURN jsonb_build_object('removed', removed);
END;
$$;
REVOKE ALL ON FUNCTION app_private.generated_contact_phone(integer), app_private.generated_contact_whatsapp(integer),
  app_private.provision_generated_player_contacts(), app_private.retire_generated_player_contacts()
  FROM PUBLIC, anon, authenticated, service_role;

-- A shared number is always shown. WhatsApp is offered when the project display flag is set, or when a
-- Player-entered number is consented and provider-verified (migration 028). Only phone/shared/whatsapp are returned.
CREATE OR REPLACE FUNCTION public.get_community_player_contact(p_username text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE target uuid; c public.player_contacts%ROWTYPE; wa boolean;
BEGIN
  IF auth.uid() IS NULL OR app_private.active_role() IS DISTINCT FROM 'player' THEN
    RAISE EXCEPTION 'Active Player required' USING ERRCODE = '42501';
  END IF;
  SELECT p.id INTO target FROM public.profiles p
  WHERE p.username = lower(btrim(p_username))
    AND EXISTS (SELECT FROM app_private.community_public_players v WHERE v.username = p.username);
  IF target IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO c FROM public.player_contacts WHERE player_id = target;
  IF NOT FOUND OR NOT c.share_with_players THEN
    RETURN jsonb_build_object('shared', false, 'phone', NULL, 'whatsapp', NULL);
  END IF;
  wa := c.whatsapp_available
     OR (c.whatsapp_consent AND c.whatsapp_verified_at IS NOT NULL AND c.whatsapp_verified_phone = c.phone_e164);
  RETURN jsonb_build_object('shared', true, 'phone', c.phone_e164,
    'whatsapp', CASE WHEN wa THEN c.phone_e164 ELSE NULL END);
END;
$$;

COMMIT;
