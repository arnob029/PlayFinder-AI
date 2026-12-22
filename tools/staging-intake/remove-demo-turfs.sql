-- Removes only the two demo turfs created by create-demo-turfs.sql (slots, configs, sports tags, facilities).
-- Refuses to run if any booking exists for them. Never touches the 20 real facilities. NOT APPLIED.
BEGIN;
DO $$
DECLARE ids uuid[];
BEGIN
  SELECT array_agg(id) INTO ids FROM public.facilities WHERE slug IN ('demo-turf-bashundhara','demo-turf-tejgaon');
  IF ids IS NULL THEN RETURN; END IF;
  IF EXISTS (SELECT 1 FROM public.bookings WHERE facility_id = ANY(ids)) THEN
    RAISE EXCEPTION 'Bookings exist for the demo turfs; nothing was changed.';
  END IF;
  DELETE FROM public.facilities WHERE id = ANY(ids);  -- slots, configs and sports tags cascade
END
$$;
COMMIT;
