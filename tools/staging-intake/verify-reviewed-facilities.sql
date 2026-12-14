SELECT f.slug, f.display_address, f.business_phone, f.verification_status,
    f.owner_id IS NULL AS unassigned, f.location IS NULL AS no_unverified_coordinates,
    NOT EXISTS (SELECT FROM public.facility_booking_slots slot WHERE slot.facility_id = f.id) AS no_published_slots,
    NOT EXISTS (SELECT FROM public.facility_catalog c WHERE c.id = f.id) AS hidden_from_catalog,
    array(SELECT s.slug FROM public.facility_sports fs JOIN public.sports s ON s.id = fs.sport_id
        WHERE fs.facility_id = f.id ORDER BY s.slug) AS sports
FROM public.facilities f
WHERE f.slug IN ('turf-nation-tejgaon','jaff-arena-bashundhara','oxygen-sports-zone-bayazid',
    'rajshahi-turf-chondrima','kick-off-rajshahi-shyampur')
ORDER BY f.slug;
