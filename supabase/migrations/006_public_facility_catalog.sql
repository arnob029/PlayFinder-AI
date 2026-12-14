BEGIN;

CREATE VIEW public.facility_catalog WITH (security_invoker = true) AS
SELECT
  f.id, f.slug, f.name, NULL::uuid AS owner_id, f.area, f.district, f.division, f.facility_type,
  f.ground_type, f.verification_status, f.description, f.display_address, f.iana_timezone,
  f.business_phone, f.business_email, f.booking_mode, f.cancellation_policy,
  f.expected_opening_date,
  ST_Y(f.location::geometry) AS lat,
  ST_X(f.location::geometry) AS lng,
  ARRAY(SELECT s.slug FROM public.facility_sports fs JOIN public.sports s ON s.id = fs.sport_id
    WHERE fs.facility_id = f.id ORDER BY s.slug) AS sports,
  ARRAY(SELECT a.name_en FROM public.facility_amenities fa JOIN public.amenities a ON a.id = fa.amenity_id
    WHERE fa.facility_id = f.id ORDER BY a.name_en) AS amenities,
  ARRAY(SELECT i.storage_path FROM public.facility_images i
    WHERE i.facility_id = f.id AND i.storage_path LIKE 'https://%' ORDER BY i.sort_order, i.id) AS image_paths,
  COALESCE((SELECT jsonb_agg(jsonb_build_object('slotDurationMin', c.duration_min,
      'pricePerSlot', c.price_paisa, 'currency', c.currency) ORDER BY c.duration_min, c.price_paisa)
    FROM public.facility_slot_configs c WHERE c.facility_id = f.id AND c.is_active), '[]'::jsonb) AS slot_prices
FROM public.facilities f
WHERE f.verification_status IN ('active', 'under_construction');

-- Related-table RLS policies read facilities.owner_id; the view projects NULL.
GRANT SELECT (
  id, slug, name, owner_id, area, district, division, facility_type, ground_type,
  verification_status, description, display_address, iana_timezone, business_phone,
  business_email, booking_mode, cancellation_policy, expected_opening_date, location
) ON public.facilities TO anon, authenticated;
GRANT SELECT (facility_id, sport_id) ON public.facility_sports TO anon, authenticated;
GRANT SELECT (id, slug) ON public.sports TO anon, authenticated;
GRANT SELECT (facility_id, amenity_id) ON public.facility_amenities TO anon, authenticated;
GRANT SELECT (id, name_en) ON public.amenities TO anon, authenticated;
GRANT SELECT (id, facility_id, storage_path, sort_order) ON public.facility_images TO anon, authenticated;
GRANT SELECT (facility_id, duration_min, price_paisa, currency, is_active)
  ON public.facility_slot_configs TO anon, authenticated;

REVOKE ALL ON public.facility_catalog FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.facility_catalog TO anon, authenticated;

COMMIT;
