-- Draft; separate owner authorization required before any hosted application.
-- Player-managed contact numbers with consent-gated sharing and server-side WhatsApp verification state.
-- Why a new table: profiles.private_phone stores free text, has no uniqueness, no consent, and no verification state.
-- It is left untouched (existing values are preserved); the new table is the single source for Player contact sharing.
BEGIN;

-- E.164 normalisation. Bangladesh national forms (01XXXXXXXXX, 8801XXXXXXXXX, +8801XXXXXXXXX) map to one value.
CREATE FUNCTION app_private.normalize_phone(p_phone text)
RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog, pg_temp
AS $$
DECLARE digits text; raw text := btrim(coalesce(p_phone, ''));
BEGIN
  IF raw !~ '^\+?[0-9 ()-]{7,24}$' THEN RETURN NULL; END IF;
  digits := regexp_replace(raw, '[^0-9]', '', 'g');
  IF left(raw, 1) = '+' THEN
    NULL;
  ELSIF left(digits, 2) = '00' THEN
    digits := substr(digits, 3);
  ELSIF left(digits, 3) = '880' AND length(digits) = 13 THEN
    NULL;
  ELSIF left(digits, 2) = '01' AND length(digits) = 11 THEN
    digits := '880' || substr(digits, 2);
  ELSE
    RETURN NULL;
  END IF;
  IF digits !~ '^[1-9][0-9]{7,14}$' THEN RETURN NULL; END IF;
  IF left(digits, 3) = '880' AND digits !~ '^8801[3-9][0-9]{8}$' THEN RETURN NULL; END IF;
  RETURN '+' || digits;
END;
$$;
REVOKE ALL ON FUNCTION app_private.normalize_phone(text) FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public.player_contacts (
  player_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  phone_e164 text NOT NULL CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  share_with_players boolean NOT NULL DEFAULT false,
  whatsapp_consent boolean NOT NULL DEFAULT false,
  -- Written only by the server-side verification function; the verified number is kept beside the flag.
  whatsapp_verified_phone text,
  whatsapp_verified_at timestamptz,
  whatsapp_verification_ref text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((whatsapp_verified_phone IS NULL) = (whatsapp_verified_at IS NULL))
);
-- One Player per normalised number.
CREATE UNIQUE INDEX player_contacts_phone_unique ON public.player_contacts (phone_e164);
ALTER TABLE public.player_contacts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.player_contacts FROM PUBLIC, anon, authenticated, service_role;

-- A changed number never inherits the previous verification.
CREATE FUNCTION app_private.reset_whatsapp_verification()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF NEW.phone_e164 IS DISTINCT FROM OLD.phone_e164 THEN
    NEW.whatsapp_verified_phone := NULL; NEW.whatsapp_verified_at := NULL; NEW.whatsapp_verification_ref := NULL;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION app_private.reset_whatsapp_verification() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER player_contacts_reset_verification BEFORE UPDATE ON public.player_contacts
  FOR EACH ROW EXECUTE FUNCTION app_private.reset_whatsapp_verification();

-- A Player manages only their own contact. Returns 'saved' or 'duplicate' (without revealing the owner).
CREATE FUNCTION public.save_my_player_contact(p_phone text, p_share boolean, p_whatsapp_consent boolean)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE actor uuid := auth.uid(); normalized text := app_private.normalize_phone(p_phone);
BEGIN
  IF actor IS NULL OR app_private.active_role() IS DISTINCT FROM 'player' THEN
    RAISE EXCEPTION 'Active Player required' USING ERRCODE = '42501';
  END IF;
  IF p_phone IS NULL OR btrim(p_phone) = '' THEN
    DELETE FROM public.player_contacts WHERE player_id = actor;
    RETURN 'saved';
  END IF;
  IF normalized IS NULL OR p_share IS NULL OR p_whatsapp_consent IS NULL THEN
    RAISE EXCEPTION 'Invalid contact' USING ERRCODE = '22023';
  END IF;
  BEGIN
    INSERT INTO public.player_contacts (player_id, phone_e164, share_with_players, whatsapp_consent)
    VALUES (actor, normalized, p_share, p_whatsapp_consent)
    ON CONFLICT (player_id) DO UPDATE SET phone_e164 = excluded.phone_e164,
      share_with_players = excluded.share_with_players, whatsapp_consent = excluded.whatsapp_consent;
  EXCEPTION WHEN unique_violation THEN
    RETURN 'duplicate';
  END;
  RETURN 'saved';
END;
$$;

CREATE FUNCTION public.get_my_player_contact()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
  SELECT jsonb_build_object('phone', c.phone_e164, 'share', c.share_with_players, 'whatsapp_consent', c.whatsapp_consent,
    'whatsapp_verified', c.whatsapp_verified_at IS NOT NULL AND c.whatsapp_verified_phone = c.phone_e164)
  FROM public.player_contacts c WHERE c.player_id = auth.uid() AND app_private.active_role() = 'player';
$$;

-- Contact of a visible Player, for signed-in active Players only, and only when that Player chose to share it.
-- WhatsApp is reported available only for a verified, consented number that still matches the current number.
CREATE FUNCTION public.get_community_player_contact(p_username text)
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
  wa := c.whatsapp_consent AND c.whatsapp_verified_at IS NOT NULL AND c.whatsapp_verified_phone = c.phone_e164;
  RETURN jsonb_build_object('shared', true, 'phone', c.phone_e164,
    'whatsapp', CASE WHEN wa THEN c.phone_e164 ELSE NULL END);
END;
$$;

-- Server-side only: called after an external provider confirmed ownership of a WhatsApp number.
CREATE FUNCTION public.record_player_whatsapp_verification(p_player_id uuid, p_phone text, p_reference text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE normalized text := app_private.normalize_phone(p_phone);
BEGIN
  IF normalized IS NULL OR p_reference IS NULL OR btrim(p_reference) = '' THEN
    RAISE EXCEPTION 'Invalid verification' USING ERRCODE = '22023';
  END IF;
  UPDATE public.player_contacts SET whatsapp_verified_phone = normalized, whatsapp_verified_at = now(),
    whatsapp_verification_ref = left(btrim(p_reference), 200)
  WHERE player_id = p_player_id AND phone_e164 = normalized AND whatsapp_consent;
  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.save_my_player_contact(text,boolean,boolean), public.get_my_player_contact(),
  public.get_community_player_contact(text), public.record_player_whatsapp_verification(uuid,text,text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.save_my_player_contact(text,boolean,boolean), public.get_my_player_contact(),
  public.get_community_player_contact(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_player_whatsapp_verification(uuid,text,text) TO service_role;

COMMIT;
