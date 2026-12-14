-- Appendix A first-party corroborated records. Pending only, with no ownership or availability.
WITH candidates(slug, name, division, district, area, address, phone, sports) AS (VALUES
    ('turf-nation-tejgaon', 'Turf Nation', 'Dhaka', 'Dhaka', 'Tejgaon',
        'A, 115–116 Bir Uttam Mir Shawkat Sarak, Tejgaon, Dhaka 1208', '+8801814460000', ARRAY['football','cricket']),
    ('jaff-arena-bashundhara', 'JAFF Arena & Academy', 'Dhaka', 'Dhaka', 'Bashundhara',
        'Bashundhara Main Gate, opposite Jamuna Future Park side gate, Dhaka 1229', '+8801304229158', ARRAY['football']),
    ('oxygen-sports-zone-bayazid', 'Oxygen Sports Zone', 'Chattogram', 'Chattogram', 'Bayazid',
        '39 Bayazid Bostami Road, Chattogram 4209', '+8801833310862', ARRAY['football']),
    ('rajshahi-turf-chondrima', 'Rajshahi Turf', 'Rajshahi', 'Rajshahi', 'Chondrima',
        'Nader Hajir Mor, Biman Chottor Road, Chondrima, Rajshahi 6200', '+8801305624121', ARRAY['football','cricket']),
    ('kick-off-rajshahi-shyampur', 'Kick Off Rajshahi', 'Rajshahi', 'Rajshahi', 'Shyampur',
        'Katakhali Pourashova, Shyampur, Motihar, Rajshahi', '+8801735504211', ARRAY['football'])
), ledger AS (
    SELECT array_agg(version ORDER BY version COLLATE "C") AS versions,
        max(name) FILTER (WHERE version = '012') AS last_name,
        md5((jsonb_agg(to_jsonb(m) ORDER BY version) FILTER (WHERE version BETWEEN '001' AND '011'))::text) AS baseline
    FROM supabase_migrations.schema_migrations m
), gate AS (
    SELECT 1 FROM ledger
    WHERE versions = ARRAY['001','002','003','004','005','006','007','008','009','010','011','012']
        AND last_name = 'public_player_email_confirmation'
        AND baseline = '06bbd890413fe61cb2742ad54aee4b6d'
        AND current_user = 'postgres' AND current_database() = 'postgres'
        AND (SELECT count(*) FROM public.sports WHERE slug IN ('football','cricket')) = 2
), eligible AS (
    SELECT c.* FROM candidates c CROSS JOIN gate
    WHERE NOT EXISTS (
        SELECT FROM public.facilities f
        WHERE f.slug = c.slug
            OR (lower(f.district) = lower(c.district)
                AND regexp_replace(lower(f.name), '[^[:alnum:]]', '', 'g') =
                    regexp_replace(lower(c.name), '[^[:alnum:]]', '', 'g'))
            OR right(regexp_replace(f.business_phone, '[^0-9]', '', 'g'), 10) = right(c.phone, 10)
    )
), inserted AS (
    INSERT INTO public.facilities (slug, name, division, district, area, display_address, business_phone,
        facility_type, booking_mode, verification_status)
    SELECT slug, name, division, district, area, address, phone, 'commercial_turf', 'request', 'pending_verification'
    FROM eligible
    ON CONFLICT (slug) DO NOTHING
    RETURNING id, slug
), tags AS (
    INSERT INTO public.facility_sports (facility_id, sport_id)
    SELECT i.id, s.id FROM inserted i JOIN candidates c USING (slug)
    JOIN public.sports s ON s.slug = ANY(c.sports)
    RETURNING facility_id
)
SELECT c.slug,
    CASE WHEN NOT EXISTS (SELECT FROM gate) THEN 'blocked_baseline'
         WHEN i.id IS NOT NULL THEN 'inserted_pending'
         ELSE 'skipped_existing' END AS result,
    (SELECT count(*) FROM tags t WHERE t.facility_id = i.id) AS sports_inserted
FROM candidates c LEFT JOIN inserted i USING (slug)
ORDER BY c.slug;
