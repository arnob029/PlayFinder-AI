-- Draft; local verification only. Separate owner authorization is required before any hosted application.
-- Booking payments for the university-project demonstration (ADR-001 payment deferral is lifted for this
-- scoped demo by the project owner's request). Adds a payment-attempt table, server-only payment transitions,
-- and routes every interactive reservation through a payment attempt. Card data, wallet PINs and OTPs are never stored.
-- Provider values: demo_simulated (no money, no gateway) and shurjopay_sandbox (server-verified sandbox gateway).
-- Existing booking status values are reused: Pending (+payment_status pending/failed/cancelled) = awaiting payment,
-- Confirmed = paid (instant facilities) or owner-approved (request facilities).
BEGIN;

CREATE TABLE app_private.payment_settings (key text PRIMARY KEY, value text NOT NULL);
INSERT INTO app_private.payment_settings (key, value) VALUES ('demo_payments_enabled', 'true');
REVOKE ALL ON app_private.payment_settings FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public.booking_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE RESTRICT,
  player_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  reference text NOT NULL UNIQUE CHECK (reference ~ '^PF[0-9A-F]{12}$'),
  provider text NOT NULL CHECK (provider IN ('demo_simulated', 'shurjopay_sandbox')),
  method text NOT NULL CHECK (method IN ('bkash', 'nagad', 'rocket', 'card', 'gateway')),
  amount_paisa integer NOT NULL CHECK (amount_paisa >= 0),
  currency text NOT NULL DEFAULT 'BDT' CHECK (currency = 'BDT'),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'successful', 'failed', 'cancelled')),
  provider_txn_id text CHECK (provider_txn_id IS NULL OR char_length(provider_txn_id) BETWEEN 1 AND 100),
  provider_code text CHECK (provider_code IS NULL OR char_length(provider_code) <= 20),
  failure_reason text CHECK (failure_reason IS NULL OR char_length(failure_reason) <= 60),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz,
  CHECK ((status = 'successful') = (paid_at IS NOT NULL))
);
CREATE UNIQUE INDEX booking_payments_one_pending ON public.booking_payments (booking_id) WHERE status = 'pending';
CREATE UNIQUE INDEX booking_payments_provider_txn ON public.booking_payments (provider, provider_txn_id) WHERE provider_txn_id IS NOT NULL;
CREATE INDEX booking_payments_player ON public.booking_payments (player_id, created_at DESC);
ALTER TABLE public.booking_payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.booking_payments FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.booking_payments TO authenticated;
CREATE POLICY booking_payments_own_select ON public.booking_payments FOR SELECT TO authenticated USING (player_id = auth.uid());

ALTER TABLE public.bookings ADD CONSTRAINT bookings_payment_status_valid
  CHECK (payment_status IS NULL OR payment_status IN ('pending', 'successful', 'failed', 'cancelled'));

-- The existing row-level policies already scope bookings to the Player, the facility Owner and administrators.
GRANT SELECT (payment_status, payment_reference, payment_provider) ON public.bookings TO authenticated;

-- Payment fields stay protected from clients; only the payment functions below set a transaction-local flag.
CREATE OR REPLACE FUNCTION public.protect_booking_payment_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL OR current_setting('app.payment_transition', true) = 'on' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF public.current_user_role() IS DISTINCT FROM 'player'
      OR NEW.payment_status IS NOT NULL OR NEW.payment_provider IS NOT NULL
      OR NEW.payment_reference IS NOT NULL THEN
      RAISE EXCEPTION 'Invalid booking account or payment fields' USING ERRCODE = '42501';
    END IF;
  ELSIF NEW.id IS DISTINCT FROM OLD.id
    OR NEW.facility_id IS DISTINCT FROM OLD.facility_id
    OR NEW.player_id IS DISTINCT FROM OLD.player_id
    OR NEW.starts_at IS DISTINCT FROM OLD.starts_at
    OR NEW.ends_at IS DISTINCT FROM OLD.ends_at
    OR NEW.duration_min IS DISTINCT FROM OLD.duration_min
    OR NEW.booking_mode IS DISTINCT FROM OLD.booking_mode
    OR NEW.booked_price_paisa IS DISTINCT FROM OLD.booked_price_paisa
    OR NEW.currency IS DISTINCT FROM OLD.currency
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
    OR NEW.payment_status IS DISTINCT FROM OLD.payment_status
    OR NEW.payment_provider IS DISTINCT FROM OLD.payment_provider
    OR NEW.payment_reference IS DISTINCT FROM OLD.payment_reference THEN
    RAISE EXCEPTION 'Protected booking snapshot or payment fields' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

-- Same transaction-local bypass for the existing update-invariants trigger (replaces the 003/008 definition; one condition added).
CREATE OR REPLACE FUNCTION public.enforce_booking_update_invariants()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_role text;
  v_is_owner boolean;
BEGIN
  -- Allow privileged postgres/service_role migrations or maintenance
  IF auth.uid() IS NULL OR current_setting('app.payment_transition', true) = 'on' THEN
    RETURN NEW;
  END IF;

  v_role := public.current_user_role();
  IF v_role = 'super_admin' THEN
    RETURN NEW;
  END IF;

  -- Prevent tampering with immutable booking snapshot fields
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.facility_id IS DISTINCT FROM OLD.facility_id
     OR NEW.player_id IS DISTINCT FROM OLD.player_id
     OR NEW.starts_at IS DISTINCT FROM OLD.starts_at
     OR NEW.ends_at IS DISTINCT FROM OLD.ends_at
     OR NEW.duration_min IS DISTINCT FROM OLD.duration_min
     OR NEW.booking_mode IS DISTINCT FROM OLD.booking_mode
     OR NEW.booked_price_paisa IS DISTINCT FROM OLD.booked_price_paisa
     OR NEW.currency IS DISTINCT FROM OLD.currency
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Protected booking snapshot fields cannot be modified' USING ERRCODE = '42501';
  END IF;

  v_is_owner := public.is_facility_owner(OLD.facility_id, auth.uid());

  IF v_is_owner THEN
    IF NOT (
      (OLD.status = 'Pending' AND NEW.status IN ('Confirmed', 'Rejected'))
      OR (OLD.status = 'Confirmed' AND NEW.status IN ('Cancelled', 'Completed'))
    ) THEN
      RAISE EXCEPTION 'Invalid owner booking status transition: % -> %', OLD.status, NEW.status USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF OLD.player_id = auth.uid() THEN
    IF NOT (OLD.status IN ('Pending', 'Confirmed') AND NEW.status = 'Cancelled') THEN
      RAISE EXCEPTION 'Players may only cancel Pending or Confirmed bookings' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Unauthorized booking update' USING ERRCODE = '42501';
END;
$$;

-- A booking awaiting or failing payment can never be confirmed (by an Owner or anyone else).
CREATE FUNCTION public.guard_booking_payment_confirmation()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF NEW.status = 'Confirmed' AND OLD.status IS DISTINCT FROM 'Confirmed'
     AND NEW.payment_status IS NOT NULL AND NEW.payment_status <> 'successful' THEN
    RAISE EXCEPTION 'Payment is required before confirmation' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_guard_booking_payment_confirmation BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.guard_booking_payment_confirmation();

-- Ending an unpaid booking ends its open payment attempt. Runs after the protection trigger by name order.
CREATE FUNCTION public.sync_booking_payment_on_end()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF NEW.status IN ('Cancelled', 'Rejected', 'Expired') AND OLD.status NOT IN ('Cancelled', 'Rejected', 'Expired')
     AND NEW.payment_status IN ('pending', 'failed') THEN
    NEW.payment_status := 'cancelled';
    UPDATE public.booking_payments SET status = 'cancelled', updated_at = now(),
      failure_reason = coalesce(failure_reason, 'booking_' || lower(NEW.status))
    WHERE booking_id = NEW.id AND status = 'pending';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_zz_sync_booking_payment_on_end BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.sync_booking_payment_on_end();

-- Unpaid bookings expire 30 minutes after creation. Lazily applied to the caller's own bookings.
CREATE FUNCTION app_private.expire_unpaid_bookings(p_player uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  PERFORM set_config('app.payment_transition', 'on', true);
  UPDATE public.bookings SET status = 'Expired'
  WHERE player_id = p_player AND status = 'Pending' AND payment_status IN ('pending', 'failed', 'cancelled')
    AND created_at < now() - interval '30 minutes';
  PERFORM set_config('app.payment_transition', 'off', true);
END;
$$;

CREATE FUNCTION app_private.booking_payment_json(p_booking_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
  SELECT jsonb_build_object(
    'booking', jsonb_build_object('id', b.id, 'status', b.status, 'payment_status', b.payment_status,
      'booking_mode', b.booking_mode, 'duration_min', b.duration_min, 'price_paisa', b.booked_price_paisa,
      'notes', b.notes, 'created_at', b.created_at,
      'date', to_char(b.starts_at AT TIME ZONE f.iana_timezone, 'YYYY-MM-DD'),
      'start_time', to_char(b.starts_at AT TIME ZONE f.iana_timezone, 'HH24:MI'),
      'end_time', to_char(b.ends_at AT TIME ZONE f.iana_timezone, 'HH24:MI'),
      'expires_at', b.created_at + interval '30 minutes'),
    'facility', jsonb_build_object('id', f.id, 'name', f.name, 'slug', f.slug, 'address', f.display_address),
    'payment', (SELECT jsonb_build_object('id', p.id, 'reference', p.reference, 'provider', p.provider, 'method', p.method,
        'status', p.status, 'amount_paisa', p.amount_paisa, 'paid_at', p.paid_at, 'failure_reason', p.failure_reason)
      FROM public.booking_payments p WHERE p.booking_id = b.id ORDER BY p.created_at DESC, p.id DESC LIMIT 1))
  FROM public.bookings b JOIN public.facilities f ON f.id = b.facility_id WHERE b.id = p_booking_id;
$$;

-- Moves a payment attempt to its final state and keeps the booking consistent. Idempotent.
-- Returns: successful | failed | cancelled | already | slot_lost
CREATE FUNCTION app_private.finish_payment(p_payment_id uuid, p_outcome text, p_txn text, p_code text, p_reason text, p_gateway boolean)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE pay public.booking_payments%ROWTYPE;
DECLARE bk public.bookings%ROWTYPE;
BEGIN
  SELECT * INTO pay FROM public.booking_payments WHERE id = p_payment_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment unavailable' USING ERRCODE = '42501'; END IF;
  IF pay.status = 'successful' THEN RETURN 'already'; END IF;
  IF pay.status <> 'pending' AND NOT (p_gateway AND p_outcome = 'successful') THEN RETURN 'already'; END IF;
  PERFORM set_config('app.payment_transition', 'on', true);
  SELECT * INTO bk FROM public.bookings WHERE id = pay.booking_id FOR UPDATE;
  IF p_outcome <> 'successful' THEN
    UPDATE public.booking_payments SET status = p_outcome, provider_txn_id = coalesce(p_txn, provider_txn_id),
      provider_code = p_code, failure_reason = p_reason, updated_at = now() WHERE id = pay.id;
    IF bk.status = 'Pending' THEN UPDATE public.bookings SET payment_status = p_outcome WHERE id = bk.id; END IF;
    PERFORM set_config('app.payment_transition', 'off', true);
    RETURN p_outcome;
  END IF;
  UPDATE public.booking_payments SET status = 'successful', paid_at = now(), provider_txn_id = coalesce(p_txn, provider_txn_id),
    provider_code = p_code, failure_reason = NULL, updated_at = now() WHERE id = pay.id;
  IF bk.status <> 'Pending' THEN
    UPDATE public.booking_payments SET failure_reason = 'booking_not_pending' WHERE id = pay.id;
    PERFORM set_config('app.payment_transition', 'off', true);
    RETURN 'slot_lost';
  END IF;
  BEGIN
    UPDATE public.bookings SET payment_status = 'successful',
      status = CASE WHEN booking_mode = 'instant' THEN 'Confirmed' ELSE 'Pending' END
    WHERE id = bk.id;
  EXCEPTION WHEN exclusion_violation THEN
    UPDATE public.bookings SET payment_status = 'successful', status = 'Cancelled' WHERE id = bk.id;
    UPDATE public.booking_payments SET failure_reason = 'slot_taken' WHERE id = pay.id;
    PERFORM set_config('app.payment_transition', 'off', true);
    RETURN 'slot_lost';
  END;
  PERFORM set_config('app.payment_transition', 'off', true);
  RETURN 'successful';
END;
$$;

CREATE FUNCTION app_private.open_payment_attempt(p_booking_id uuid, p_provider text, p_method text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE bk public.bookings%ROWTYPE;
DECLARE ref text := 'PF' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
DECLARE pid uuid;
BEGIN
  SELECT * INTO bk FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
  PERFORM set_config('app.payment_transition', 'on', true);
  UPDATE public.booking_payments SET status = 'cancelled', failure_reason = 'replaced', updated_at = now()
  WHERE booking_id = bk.id AND status = 'pending';
  INSERT INTO public.booking_payments (booking_id, player_id, reference, provider, method, amount_paisa)
  VALUES (bk.id, bk.player_id, ref, p_provider, p_method, bk.booked_price_paisa) RETURNING id INTO pid;
  UPDATE public.bookings SET payment_status = 'pending', payment_provider = p_provider, payment_reference = ref WHERE id = bk.id;
  PERFORM set_config('app.payment_transition', 'off', true);
  RETURN pid;
END;
$$;

CREATE FUNCTION public.create_booking_payment(p_slot_id uuid, p_notes text, p_provider text, p_method text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE actor uuid := auth.uid();
DECLARE v_slot record;
DECLARE v_facility_id uuid;
DECLARE v_booking_id uuid;
DECLARE v_payment_id uuid;
BEGIN
  IF actor IS NULL OR app_private.active_role() IS DISTINCT FROM 'player' OR length(p_notes) > 500 THEN
    RAISE EXCEPTION 'Booking requires an active Player account and valid notes' USING ERRCODE = '42501';
  END IF;
  IF p_provider NOT IN ('demo_simulated', 'shurjopay_sandbox') OR p_method NOT IN ('bkash', 'nagad', 'rocket', 'card', 'gateway') THEN
    RAISE EXCEPTION 'Invalid payment option' USING ERRCODE = '22023';
  END IF;
  IF p_provider = 'demo_simulated' AND coalesce((SELECT value FROM app_private.payment_settings WHERE key = 'demo_payments_enabled'), 'false') <> 'true' THEN
    RAISE EXCEPTION 'Demo payments are disabled' USING ERRCODE = '42501';
  END IF;
  PERFORM app_private.expire_unpaid_bookings(actor);

  SELECT facility_id INTO v_facility_id FROM public.facility_booking_slots WHERE id = p_slot_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Booking slot unavailable' USING ERRCODE = 'P0001'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(v_facility_id::text, 71));
  SELECT s.*, c.price_paisa, f.booking_mode INTO v_slot
  FROM public.facility_booking_slots s
  JOIN public.facilities f ON f.id = s.facility_id
  JOIN public.facility_slot_configs c ON c.id = s.config_id
  WHERE s.id = p_slot_id AND s.facility_id = v_facility_id AND f.verification_status = 'active'
    AND f.facility_type <> 'public_playground' AND c.is_active
  FOR SHARE OF f, c, s;
  IF NOT FOUND OR v_slot.starts_at <= now() THEN RAISE EXCEPTION 'Booking slot unavailable' USING ERRCODE = 'P0001'; END IF;
  IF EXISTS (SELECT 1 FROM public.facility_blocked_slots b WHERE b.facility_id = v_slot.facility_id
      AND tstzrange(b.starts_at, b.ends_at) && tstzrange(v_slot.starts_at, v_slot.ends_at))
    OR EXISTS (SELECT 1 FROM public.bookings b WHERE b.facility_id = v_slot.facility_id
      AND tstzrange(b.starts_at, b.ends_at) && tstzrange(v_slot.starts_at, v_slot.ends_at)
      AND (b.status = 'Confirmed' OR (b.status = 'Pending' AND b.player_id = actor))) THEN
    RAISE EXCEPTION 'Booking slot unavailable' USING ERRCODE = 'P0001';
  END IF;
  IF EXISTS (SELECT 1 FROM public.bookings b WHERE b.player_id = actor AND b.status IN ('Pending', 'Confirmed')
      AND tstzrange(b.starts_at, b.ends_at) && tstzrange(v_slot.starts_at, v_slot.ends_at)) THEN
    RAISE EXCEPTION 'Booking overlaps an existing booking' USING ERRCODE = 'P0001', HINT = 'overlap';
  END IF;

  PERFORM set_config('app.payment_transition', 'on', true);
  INSERT INTO public.bookings (facility_id, player_id, starts_at, ends_at, duration_min, booking_mode, status,
    booked_price_paisa, notes, payment_status)
  VALUES (v_slot.facility_id, actor, v_slot.starts_at, v_slot.ends_at, v_slot.duration_min, v_slot.booking_mode,
    'Pending', v_slot.price_paisa, nullif(btrim(p_notes), ''), 'pending') RETURNING id INTO v_booking_id;
  PERFORM set_config('app.payment_transition', 'off', true);
  v_payment_id := app_private.open_payment_attempt(v_booking_id, p_provider, p_method);
  RETURN jsonb_build_object('booking_id', v_booking_id, 'payment_id', v_payment_id);
END;
$$;

CREATE FUNCTION public.start_booking_payment(p_booking_id uuid, p_provider text, p_method text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE actor uuid := auth.uid();
DECLARE bk public.bookings%ROWTYPE;
DECLARE pid uuid;
BEGIN
  IF actor IS NULL OR app_private.active_role() IS DISTINCT FROM 'player' THEN
    RAISE EXCEPTION 'Active Player required' USING ERRCODE = '42501';
  END IF;
  IF p_provider NOT IN ('demo_simulated', 'shurjopay_sandbox') OR p_method NOT IN ('bkash', 'nagad', 'rocket', 'card', 'gateway') THEN
    RAISE EXCEPTION 'Invalid payment option' USING ERRCODE = '22023';
  END IF;
  IF p_provider = 'demo_simulated' AND coalesce((SELECT value FROM app_private.payment_settings WHERE key = 'demo_payments_enabled'), 'false') <> 'true' THEN
    RAISE EXCEPTION 'Demo payments are disabled' USING ERRCODE = '42501';
  END IF;
  PERFORM app_private.expire_unpaid_bookings(actor);
  SELECT * INTO bk FROM public.bookings WHERE id = p_booking_id AND player_id = actor;
  IF NOT FOUND OR bk.status <> 'Pending' OR bk.payment_status IS NULL OR bk.payment_status NOT IN ('pending', 'failed', 'cancelled') THEN
    RAISE EXCEPTION 'Payment unavailable' USING ERRCODE = '42501';
  END IF;
  pid := app_private.open_payment_attempt(bk.id, p_provider, p_method);
  RETURN jsonb_build_object('booking_id', bk.id, 'payment_id', pid);
END;
$$;

CREATE FUNCTION public.get_my_booking_payment(p_booking_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE actor uuid := auth.uid();
BEGIN
  IF actor IS NULL OR app_private.active_role() IS DISTINCT FROM 'player' THEN
    RAISE EXCEPTION 'Active Player required' USING ERRCODE = '42501';
  END IF;
  PERFORM app_private.expire_unpaid_bookings(actor);
  IF NOT EXISTS (SELECT 1 FROM public.bookings WHERE id = p_booking_id AND player_id = actor) THEN RETURN NULL; END IF;
  RETURN app_private.booking_payment_json(p_booking_id);
END;
$$;

-- Demonstration provider: no gateway and no money. Works only on the caller's own pending demo payment.
CREATE FUNCTION public.simulate_my_booking_payment(p_payment_id uuid, p_outcome text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE actor uuid := auth.uid();
DECLARE pay public.booking_payments%ROWTYPE;
BEGIN
  IF actor IS NULL OR app_private.active_role() IS DISTINCT FROM 'player' THEN
    RAISE EXCEPTION 'Active Player required' USING ERRCODE = '42501';
  END IF;
  IF p_outcome NOT IN ('successful', 'failed', 'cancelled') THEN RAISE EXCEPTION 'Invalid outcome' USING ERRCODE = '22023'; END IF;
  IF coalesce((SELECT value FROM app_private.payment_settings WHERE key = 'demo_payments_enabled'), 'false') <> 'true' THEN
    RAISE EXCEPTION 'Demo payments are disabled' USING ERRCODE = '42501';
  END IF;
  PERFORM app_private.expire_unpaid_bookings(actor);
  SELECT * INTO pay FROM public.booking_payments WHERE id = p_payment_id AND player_id = actor AND provider = 'demo_simulated';
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment unavailable' USING ERRCODE = '42501'; END IF;
  RETURN app_private.finish_payment(pay.id, p_outcome, NULL, NULL,
    CASE p_outcome WHEN 'successful' THEN NULL ELSE 'simulated_' || p_outcome END, false);
END;
$$;

-- Gateway functions: callable only by the server's service role, after the server verified the transaction with the provider.
CREATE FUNCTION public.get_gateway_payment(p_payment_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
  SELECT jsonb_build_object('payment_id', p.id, 'booking_id', p.booking_id, 'player_id', p.player_id,
    'reference', p.reference, 'provider', p.provider, 'status', p.status, 'amount_paisa', p.amount_paisa,
    'provider_txn_id', p.provider_txn_id, 'booking_status', b.status,
    'customer_name', pr.display_name, 'customer_email', u.email,
    'customer_phone', (SELECT c.phone_e164 FROM public.player_contacts c WHERE c.player_id = p.player_id))
  FROM public.booking_payments p JOIN public.bookings b ON b.id = p.booking_id
  JOIN public.profiles pr ON pr.id = p.player_id JOIN auth.users u ON u.id = p.player_id
  WHERE p.id = p_payment_id;
$$;

CREATE FUNCTION public.get_gateway_payment_by_reference(p_reference text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
  SELECT public.get_gateway_payment(p.id) FROM public.booking_payments p WHERE p.reference = p_reference AND p.provider = 'shurjopay_sandbox';
$$;

CREATE FUNCTION public.record_gateway_initiation(p_payment_id uuid, p_txn text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  UPDATE public.booking_payments SET provider_txn_id = p_txn, updated_at = now()
  WHERE id = p_payment_id AND provider = 'shurjopay_sandbox' AND status = 'pending' AND provider_txn_id IS NULL;
  RETURN FOUND;
END;
$$;

-- Outcomes: successful | failed | cancelled. Amount must equal the stored amount; a mismatch changes nothing.
CREATE FUNCTION public.finalize_gateway_payment(p_payment_id uuid, p_txn text, p_amount_paisa integer, p_outcome text, p_code text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE pay public.booking_payments%ROWTYPE;
BEGIN
  IF p_outcome NOT IN ('successful', 'failed', 'cancelled') THEN RAISE EXCEPTION 'Invalid outcome' USING ERRCODE = '22023'; END IF;
  SELECT * INTO pay FROM public.booking_payments WHERE id = p_payment_id AND provider = 'shurjopay_sandbox';
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment unavailable' USING ERRCODE = '42501'; END IF;
  IF p_outcome = 'successful' AND (p_amount_paisa IS DISTINCT FROM pay.amount_paisa
      OR (pay.provider_txn_id IS NOT NULL AND pay.provider_txn_id IS DISTINCT FROM p_txn)) THEN
    RETURN 'mismatch';
  END IF;
  RETURN app_private.finish_payment(pay.id, p_outcome, p_txn, p_code,
    CASE p_outcome WHEN 'successful' THEN NULL ELSE 'gateway_' || p_outcome END, true);
END;
$$;

-- Interactive reservations now always go through a payment attempt.
REVOKE EXECUTE ON FUNCTION public.reserve_published_slot(uuid, text), public.reserve_published_slot_summary(uuid, text) FROM authenticated;

-- Only a Confirmed booking can be used as an invitation venue (replaces the 027 definitions; one condition changed).
CREATE OR REPLACE FUNCTION public.get_my_booking_invitation_context(p_booking_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
  SELECT jsonb_build_object(
    'booking_id', b.id, 'facility_id', f.id, 'facility_name', f.name, 'facility_slug', f.slug,
    'location', f.display_address,
    'play_date', to_char(b.starts_at AT TIME ZONE f.iana_timezone, 'YYYY-MM-DD'),
    'play_time', to_char(b.starts_at AT TIME ZONE f.iana_timezone, 'HH24:MI'))
  FROM public.bookings b JOIN public.facilities f ON f.id = b.facility_id
  WHERE b.id = p_booking_id AND b.player_id = auth.uid() AND app_private.active_role() = 'player'
    AND b.status = 'Confirmed' AND b.starts_at > now()
    AND f.verification_status IN ('active', 'under_construction');
$$;

CREATE OR REPLACE FUNCTION public.send_player_invitation(p_username text, p_sport text, p_date date, p_time time,
  p_location text, p_facility_id uuid, p_manual_venue text, p_message text, p_booking_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $$
DECLARE actor uuid := auth.uid();
DECLARE receiver uuid;
DECLARE sport uuid;
DECLARE place text := btrim(p_location);
DECLARE venue text := nullif(btrim(p_manual_venue), '');
DECLARE note text := nullif(btrim(p_message), '');
DECLARE booking public.bookings%ROWTYPE;
DECLARE facility_zone text;
DECLARE existing uuid;
DECLARE invitation uuid;
BEGIN
  IF actor IS NULL OR app_private.active_role() IS DISTINCT FROM 'player' THEN
    RAISE EXCEPTION 'Active Player required' USING ERRCODE = '42501';
  END IF;
  SELECT p.id INTO receiver FROM public.profiles p
  WHERE p.username = lower(btrim(p_username)) AND p.id <> actor
    AND EXISTS (SELECT FROM app_private.community_public_players c WHERE c.username = p.username);
  IF receiver IS NULL THEN RAISE EXCEPTION 'Invitation unavailable' USING ERRCODE = '42501'; END IF;

  SELECT s.id INTO sport FROM public.sports s WHERE s.slug = p_sport;
  IF sport IS NULL THEN RAISE EXCEPTION 'Invalid invitation' USING ERRCODE = '22023', HINT = 'game'; END IF;
  IF p_date IS NULL OR NOT isfinite(p_date) THEN RAISE EXCEPTION 'Invalid invitation' USING ERRCODE = '22023', HINT = 'date'; END IF;
  IF p_time IS NULL THEN RAISE EXCEPTION 'Invalid invitation' USING ERRCODE = '22023', HINT = 'time'; END IF;
  IF (p_date + p_time) AT TIME ZONE 'Asia/Dhaka' <= now() THEN
    RAISE EXCEPTION 'Invalid invitation' USING ERRCODE = '22023', HINT = 'past';
  END IF;
  IF place IS NULL OR char_length(place) NOT BETWEEN 1 AND 200 THEN
    RAISE EXCEPTION 'Invalid invitation' USING ERRCODE = '22023', HINT = 'location';
  END IF;
  IF char_length(venue) > 120 OR char_length(note) > 500 THEN
    RAISE EXCEPTION 'Invalid invitation' USING ERRCODE = '22023', HINT = 'length';
  END IF;

  IF p_facility_id IS NOT NULL THEN
    SELECT f.iana_timezone INTO facility_zone FROM public.facilities f
    WHERE f.id = p_facility_id AND f.verification_status IN ('active', 'under_construction');
    IF NOT FOUND OR venue IS NOT NULL THEN
      RAISE EXCEPTION 'Invalid invitation' USING ERRCODE = '22023', HINT = 'facility';
    END IF;
  END IF;

  IF p_booking_id IS NOT NULL THEN
    SELECT * INTO booking FROM public.bookings b
    WHERE b.id = p_booking_id AND b.player_id = actor AND b.status = 'Confirmed' AND b.starts_at > now();
    IF NOT FOUND OR p_facility_id IS DISTINCT FROM booking.facility_id
       OR p_date <> (booking.starts_at AT TIME ZONE facility_zone)::date THEN
      RAISE EXCEPTION 'Invitation unavailable' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF (SELECT count(*) FROM public.player_invitations WHERE sender_id = actor AND created_at > now() - interval '1 hour') >= 30 THEN
    RAISE EXCEPTION 'Too many invitations' USING ERRCODE = '53400';
  END IF;

  SELECT i.id INTO existing FROM public.player_invitations i
  WHERE i.sender_id = actor AND i.receiver_id = receiver AND i.sport_id = sport
    AND i.play_date = p_date AND i.play_time = p_time AND i.status = 'Pending';
  IF existing IS NOT NULL THEN RETURN existing; END IF;

  INSERT INTO public.player_invitations (sender_id, receiver_id, sport_id, play_date, play_time, location,
    facility_id, manual_venue, message, booking_id)
  VALUES (actor, receiver, sport, p_date, p_time, place, p_facility_id, venue, note, p_booking_id)
  RETURNING id INTO invitation;

  INSERT INTO public.notifications (recipient_id, type, message, related_entity_type, related_entity_id)
  VALUES (receiver, 'player_invitation_received', 'player_invitation_received', 'player_invitation', invitation::text);
  RETURN invitation;
END;
$$;

REVOKE ALL ON FUNCTION public.create_booking_payment(uuid,text,text,text), public.start_booking_payment(uuid,text,text),
  public.get_my_booking_payment(uuid), public.simulate_my_booking_payment(uuid,text),
  public.get_gateway_payment(uuid), public.get_gateway_payment_by_reference(text), public.record_gateway_initiation(uuid,text),
  public.finalize_gateway_payment(uuid,text,integer,text,text), public.guard_booking_payment_confirmation(),
  public.sync_booking_payment_on_end() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION app_private.expire_unpaid_bookings(uuid), app_private.booking_payment_json(uuid),
  app_private.finish_payment(uuid,text,text,text,text,boolean), app_private.open_payment_attempt(uuid,text,text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_booking_payment(uuid,text,text,text), public.start_booking_payment(uuid,text,text),
  public.get_my_booking_payment(uuid), public.simulate_my_booking_payment(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_gateway_payment(uuid), public.get_gateway_payment_by_reference(text),
  public.record_gateway_initiation(uuid,text), public.finalize_gateway_payment(uuid,text,integer,text,text) TO service_role;
GRANT SELECT ON public.booking_payments TO service_role;
GRANT EXECUTE ON FUNCTION public.get_my_booking_invitation_context(uuid),
  public.send_player_invitation(text,text,date,time,text,uuid,text,text,uuid) TO authenticated;

COMMIT;
