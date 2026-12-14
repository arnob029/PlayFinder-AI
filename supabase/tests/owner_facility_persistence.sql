-- Disposable SQL regression. All names, contacts and actors represent synthetic test data.
BEGIN;
SET LOCAL plpgsql.check_asserts = on;

INSERT INTO auth.users (id, raw_user_meta_data) VALUES
  ('b0100000-0000-4000-8000-000000000001', '{"registration_role":"owner","display_name":"Synthetic Owner A","account_name":"Synthetic A"}'),
  ('b0100000-0000-4000-8000-000000000002', '{"registration_role":"owner","display_name":"Synthetic Owner B","account_name":"Synthetic B"}'),
  ('b0100000-0000-4000-8000-000000000003', '{"registration_role":"player","display_name":"Synthetic Player","account_name":"qa_owner_010_player"}'),
  ('b0100000-0000-4000-8000-000000000004', '{}');
INSERT INTO public.profiles (id, username, display_name, role_key) VALUES
  ('b0100000-0000-4000-8000-000000000004', 'qa_owner_010_admin', 'Synthetic Super Admin', 'super_admin');

SELECT set_config('qa.owner_form', '{
  "name":"Synthetic QA Facility","description":"Synthetic record","facility_type":"commercial_turf",
  "ground_type":"indoor_turf","booking_mode":"request","division":"Dhaka","district":"Dhaka",
  "area":"Mirpur","display_address":"Synthetic test address","business_email":"qa-owner@example.test",
  "business_phone":"+880 1000000000","latitude":23.2,"longitude":90.1,
  "sports":["football","badminton"],"amenities":["parking"]
}', true);

SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.sub', '', true);
DO $$
BEGIN
  ASSERT NOT has_function_privilege('public.save_owned_facility(uuid,jsonb)', 'EXECUTE');
  ASSERT NOT has_function_privilege('public.list_owned_facilities()', 'EXECUTE');
END;
$$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'b0100000-0000-4000-8000-000000000001', true);
DO $$
DECLARE
  saved uuid;
  fields jsonb := current_setting('qa.owner_form')::jsonb;
  record jsonb;
BEGIN
  ASSERT NOT has_any_column_privilege('public.facilities', 'INSERT');
  ASSERT NOT has_any_column_privilege('public.facilities', 'UPDATE');
  ASSERT NOT has_any_column_privilege('public.facility_sports', 'INSERT');
  saved := public.save_owned_facility(NULL, fields);
  PERFORM set_config('qa.owner_facility_id', saved::text, true);
  SELECT item INTO record FROM jsonb_array_elements(public.list_owned_facilities()) AS result(item)
    WHERE item->>'id' = saved::text;
  ASSERT record->>'verification_status' = 'pending_verification';
  ASSERT record->'sports' = '["badminton","football"]'::jsonb AND record->'amenities' = '["parking"]'::jsonb;
  ASSERT (record->>'latitude')::numeric = 23.2 AND (record->>'longitude')::numeric = 90.1;
  ASSERT NOT record ? 'owner_id';
  PERFORM set_config('qa.owner_slug', record->>'slug', true);
  ASSERT NOT EXISTS (SELECT 1 FROM public.facility_catalog c WHERE c.id = saved);
  BEGIN
    PERFORM public.save_owned_facility(saved, fields || '{"verification_status":"active"}');
    RAISE EXCEPTION 'Owner self approval unexpectedly allowed';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  BEGIN
    PERFORM public.save_owned_facility(saved, fields || '{"owner_id":"b0100000-0000-4000-8000-000000000002"}');
    RAISE EXCEPTION 'Owner reassignment unexpectedly allowed';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  BEGIN
    PERFORM public.save_owned_facility(saved, fields || '{"name":"Invalid edit","sports":["unknown-qa-sport"]}');
    RAISE EXCEPTION 'Unknown sport unexpectedly allowed';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  ASSERT (public.list_owned_facilities()->0->>'name') = 'Synthetic QA Facility';
END;
$$;

SELECT set_config('request.jwt.claim.sub', 'b0100000-0000-4000-8000-000000000002', true);
DO $$
BEGIN
  ASSERT public.list_owned_facilities() = '[]'::jsonb;
  BEGIN
    PERFORM public.save_owned_facility(current_setting('qa.owner_facility_id')::uuid, current_setting('qa.owner_form')::jsonb);
    RAISE EXCEPTION 'Cross-owner edit unexpectedly allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$$;

SELECT set_config('request.jwt.claim.sub', 'b0100000-0000-4000-8000-000000000003', true);
DO $$
BEGIN
  BEGIN
    PERFORM public.save_owned_facility(NULL, current_setting('qa.owner_form')::jsonb);
    RAISE EXCEPTION 'Player create unexpectedly allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$$;

SELECT set_config('request.jwt.claim.sub', 'b0100000-0000-4000-8000-000000000004', true);
SELECT public.admin_apply_operation('facility_status', current_setting('qa.owner_facility_id')::uuid, 'active');
SELECT set_config('request.jwt.claim.sub', 'b0100000-0000-4000-8000-000000000001', true);
DO $$
DECLARE
  saved uuid := current_setting('qa.owner_facility_id')::uuid;
  edited uuid;
BEGIN
  edited := public.save_owned_facility(saved, current_setting('qa.owner_form')::jsonb ||
    '{"name":"Synthetic QA Facility Updated","latitude":null,"longitude":null,"sports":["cricket"],"amenities":[]}');
  ASSERT edited = saved;
  ASSERT (SELECT slug FROM public.facilities f WHERE f.id = saved) = current_setting('qa.owner_slug');
  ASSERT (public.list_owned_facilities()->0->>'verification_status') = 'active';
  ASSERT (public.list_owned_facilities()->0->'amenities') = '[]'::jsonb;
END;
$$;
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.sub', '', true);
DO $$
BEGIN
  ASSERT EXISTS (SELECT 1 FROM public.facility_catalog c WHERE c.id = current_setting('qa.owner_facility_id')::uuid
    AND c.verification_status = 'active' AND c.sports = ARRAY['cricket'] AND c.lat IS NULL AND c.lng IS NULL);
END;
$$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'b0100000-0000-4000-8000-000000000004', true);
SELECT public.admin_apply_operation('account_status', 'b0100000-0000-4000-8000-000000000001', 'suspended');
SELECT set_config('request.jwt.claim.sub', 'b0100000-0000-4000-8000-000000000001', true);
DO $$
BEGIN
  BEGIN
    PERFORM public.list_owned_facilities();
    RAISE EXCEPTION 'Suspended owner listing unexpectedly allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.save_owned_facility(NULL, current_setting('qa.owner_form')::jsonb);
    RAISE EXCEPTION 'Suspended owner create unexpectedly allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$$;

ROLLBACK;
