BEGIN;

CREATE TABLE public.contact_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_name text NOT NULL CHECK (length(sender_name) BETWEEN 1 AND 100),
  sender_email text NOT NULL CHECK (length(sender_email) <= 254),
  sender_type text NOT NULL CHECK (sender_type IN ('player', 'owner', 'guest')),
  message text NOT NULL CHECK (length(message) BETWEEN 1 AND 3000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX contact_requests_sender_created_idx
  ON public.contact_requests (sender_email, created_at DESC);

ALTER TABLE public.contact_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.contact_requests FROM anon, authenticated, PUBLIC;
GRANT SELECT ON public.contact_requests TO authenticated;
CREATE POLICY contact_requests_super_admin_read ON public.contact_requests
  FOR SELECT TO authenticated USING (public.current_user_role() = 'super_admin');

CREATE FUNCTION public.submit_contact_request(
  p_name text, p_email text, p_sender_type text, p_message text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  normalized_email text := lower(btrim(p_email));
BEGIN
  IF coalesce(length(btrim(p_name)), 0) NOT BETWEEN 1 AND 100
    OR coalesce(length(normalized_email), 0) NOT BETWEEN 3 AND 254
    OR normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    OR coalesce(p_sender_type, '') NOT IN ('player', 'owner', 'guest')
    OR coalesce(length(btrim(p_message)), 0) NOT BETWEEN 1 AND 3000 THEN
    RAISE EXCEPTION 'Invalid contact request' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(normalized_email, 34));
  IF (SELECT count(*) FROM public.contact_requests
      WHERE sender_email = normalized_email AND created_at >= now() - interval '1 hour') >= 3 THEN
    RAISE EXCEPTION 'Contact submission rate limit' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.contact_requests (sender_name, sender_email, sender_type, message)
  VALUES (btrim(p_name), normalized_email, p_sender_type, btrim(p_message));
END;
$$;

REVOKE ALL ON FUNCTION public.submit_contact_request(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_contact_request(text, text, text, text) TO anon, authenticated;

COMMIT;
