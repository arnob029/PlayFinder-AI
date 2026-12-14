-- Fixed SELECT for the 012, 013, 014 and 015 boundaries.
WITH expected(version,name) AS (VALUES
    ('001','initial_schema'),('002','rls_policies'),('003','security_rls_fixes'),
    ('004','supported_roles_and_account_security'),('005','contact_requests'),('006','public_facility_catalog'),
    ('007','published_booking_slots'),('008','data_api_authorization'),('009','admin_authorization_commands'),
    ('010','owner_facility_persistence'),('011','connected_community'),('012','public_player_email_confirmation'),
    ('013','player_profile_preferences'),('014','community_match_invitations'),('015','community_event_enrollment')
), ledger AS (
    SELECT max(version) AS last_version, array_agg(version || '/' || coalesce(name,'') ORDER BY version COLLATE "C") AS entries,
        md5(jsonb_agg(to_jsonb(m) ORDER BY version)::text) AS full_fingerprint,
        md5((jsonb_agg(to_jsonb(m) ORDER BY version) FILTER (WHERE version <= '012'))::text) AS fingerprint_001_012,
        md5((jsonb_agg(to_jsonb(m) ORDER BY version) FILTER (WHERE version <= '013'))::text) AS fingerprint_001_013,
        md5((jsonb_agg(to_jsonb(m) ORDER BY version) FILTER (WHERE version <= '014'))::text) AS fingerprint_001_014
    FROM supabase_migrations.schema_migrations m
), routines(version,signature,definer,anonymous,signed_in) AS (VALUES
    ('013','app_private.editable_player_positions()',false,false,false),
    ('013','public.get_my_player_preferences()',true,false,true),
    ('013','public.save_my_player_preferences(text,text[])',true,false,true),
    ('014','public.invite_community_player(uuid,text)',true,false,true),
    ('014','public.list_my_community_invitations()',true,false,true),
    ('014','public.respond_community_invitation(uuid,text)',true,false,true),
    ('014','app_private.notify_match_participation()',true,false,false),
    ('014','public.get_my_community_match_edit(uuid)',true,false,true),
    ('014','public.edit_my_community_match(uuid,timestamptz,timestamp,timestamp,integer,text,text,text)',true,false,true),
    ('014','public.list_my_community_notifications()',true,false,true),
    ('014','public.mark_my_community_notification_read(uuid)',true,false,true),
    ('015','public.submit_community_event(uuid,text,text,timestamp,timestamp,integer)',true,false,true),
    ('015','public.list_manageable_community_events()',true,false,true),
    ('015','public.configure_community_event_capacity(uuid,integer)',true,false,true),
    ('015','public.list_community_events()',true,true,true),
    ('015','public.set_my_event_enrollment(uuid,boolean)',true,false,true),
    ('015','app_private.clear_stale_facility_pin()',false,false,false),
    ('015','public.list_verified_facility_pins(uuid[])',true,true,true),
    ('015','public.list_facility_pin_reviews()',true,false,true),
    ('015','public.verify_facility_map_pin(uuid,text,text,double precision,double precision)',true,false,true)
), failures(reason) AS (
    SELECT 'Unexpected transaction mode or database role'
    WHERE current_setting('transaction_read_only') <> 'on' OR current_database() <> 'postgres' OR current_user <> 'postgres'
    UNION ALL
    SELECT 'Unexpected migration ledger'
    FROM ledger l WHERE l.last_version IS NULL OR l.last_version NOT BETWEEN '012' AND '015' OR l.entries IS DISTINCT FROM (
        SELECT array_agg(e.version || '/' || e.name ORDER BY e.version) FROM expected e WHERE e.version <= l.last_version
    )
    UNION ALL
    SELECT 'Unexpected migration ledger structure'
    WHERE NOT EXISTS (
        SELECT FROM pg_catalog.pg_attribute a WHERE a.attrelid = to_regclass('supabase_migrations.schema_migrations')
            AND a.attname = 'statements' AND a.atttypid = 'text[]'::regtype AND NOT a.attisdropped
    )
    UNION ALL
    SELECT 'Missing 012 legacy confirmation filter'
    WHERE NOT EXISTS (
        SELECT FROM pg_catalog.pg_proc p WHERE p.oid = to_regprocedure('public.list_public_players(integer)')
            AND p.prosecdef AND p.prosrc LIKE '%account.email_confirmed_at IS NOT NULL%'
    )
    UNION ALL
    SELECT 'Routine presence differs: ' || r.signature FROM routines r CROSS JOIN ledger l
    WHERE (to_regprocedure(r.signature) IS NOT NULL) IS DISTINCT FROM (r.version <= l.last_version)
    UNION ALL
    SELECT 'Routine contract differs: ' || r.signature FROM routines r
    JOIN pg_catalog.pg_proc p ON p.oid = to_regprocedure(r.signature)
    WHERE p.proowner <> 'postgres'::regrole::oid OR p.prosecdef IS DISTINCT FROM r.definer
        OR p.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog, pg_temp']
        OR has_function_privilege('anon',p.oid,'EXECUTE') IS DISTINCT FROM r.anonymous
        OR has_function_privilege('authenticated',p.oid,'EXECUTE') IS DISTINCT FROM r.signed_in
        OR has_function_privilege('anon',p.oid,'EXECUTE WITH GRANT OPTION')
        OR has_function_privilege('authenticated',p.oid,'EXECUTE WITH GRANT OPTION')
        OR EXISTS (SELECT FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE acl.grantee = 0)
    UNION ALL
    SELECT 'Existing protected table access differs: ' || r.name
    FROM (VALUES ('public.player_profiles'),('public.player_sport_positions'),('public.match_invitations'),
            ('public.notifications'),('public.match_members'),('public.match_private_details'),
            ('public.promotions_events')) r(name)
    WHERE to_regclass(r.name) IS NULL OR EXISTS (
        SELECT FROM (VALUES ('anon'),('authenticated')) browser(role_name)
        WHERE has_any_column_privilege(browser.role_name,to_regclass(r.name),'SELECT,INSERT,UPDATE,REFERENCES')
            OR has_table_privilege(browser.role_name,to_regclass(r.name),'DELETE,TRUNCATE,TRIGGER')
    )
    UNION ALL
    SELECT 'Match notification trigger differs: ' || expected.trigger_name
    FROM (VALUES ('public.match_invitations'::regclass,'notify_community_invitation'),
                 ('public.match_members'::regclass,'notify_community_membership')) expected(relid,trigger_name)
    CROSS JOIN ledger l
    WHERE EXISTS (SELECT FROM pg_catalog.pg_trigger t WHERE t.tgrelid = expected.relid
        AND t.tgname = expected.trigger_name AND t.tgenabled = 'O' AND t.tgtype = 21 AND NOT t.tgisinternal
        AND t.tgfoid = to_regprocedure('app_private.notify_match_participation()')) IS DISTINCT FROM (l.last_version >= '014')
    UNION ALL
    SELECT 'Match notification inbox index differs' FROM ledger l
    WHERE EXISTS (SELECT FROM pg_catalog.pg_index i WHERE i.indexrelid = to_regclass('public.community_notification_inbox')
        AND i.indrelid = 'public.notifications'::regclass AND i.indisvalid AND i.indisready) IS DISTINCT FROM (l.last_version >= '014')
    UNION ALL
    SELECT 'Facility pin verification differs' FROM ledger l
    WHERE EXISTS (SELECT FROM pg_catalog.pg_attribute a WHERE a.attrelid = 'public.facilities'::regclass
        AND a.attname = 'map_pin_verified_at' AND a.atttypid = 'timestamptz'::regtype AND NOT a.attisdropped
        AND NOT a.attnotnull AND NOT a.atthasdef
        AND NOT has_column_privilege('anon',a.attrelid,a.attnum,'SELECT,INSERT,UPDATE,REFERENCES')
        AND NOT has_column_privilege('authenticated',a.attrelid,a.attnum,'SELECT,INSERT,UPDATE,REFERENCES'))
        IS DISTINCT FROM (l.last_version = '015')
        OR EXISTS (SELECT FROM pg_catalog.pg_trigger t WHERE t.tgrelid = 'public.facilities'::regclass
            AND t.tgname = 'clear_stale_facility_pin' AND t.tgenabled = 'O' AND t.tgtype = 19 AND NOT t.tgisinternal
            AND t.tgfoid = to_regprocedure('app_private.clear_stale_facility_pin()')) IS DISTINCT FROM (l.last_version = '015')
        OR (to_regclass('app_private.facility_map_evidence') IS NOT NULL) IS DISTINCT FROM (l.last_version = '015')
        OR EXISTS (SELECT FROM (VALUES ('anon'),('authenticated')) browser(role_name)
            WHERE has_any_column_privilege(browser.role_name,to_regclass('app_private.facility_map_evidence'),'SELECT,INSERT,UPDATE,REFERENCES'))
    UNION ALL
    SELECT 'Private event table contract differs: ' || r.name
    FROM (VALUES ('app_private.event_enrollment_limits'),('app_private.event_enrollments')) r(name) CROSS JOIN ledger l
    WHERE (to_regclass(r.name) IS NOT NULL) IS DISTINCT FROM (l.last_version = '015') OR EXISTS (
        SELECT FROM pg_catalog.pg_class c WHERE c.oid = to_regclass(r.name) AND (
            NOT c.relrowsecurity OR EXISTS (SELECT FROM (VALUES ('anon'),('authenticated')) browser(role_name)
                WHERE has_any_column_privilege(browser.role_name,c.oid,'SELECT,INSERT,UPDATE,REFERENCES')
                    OR has_table_privilege(browser.role_name,c.oid,'DELETE,TRUNCATE,TRIGGER'))
        )
    )
)
SELECT l.*, (SELECT count(*) FROM failures) AS failure_count,
    (SELECT string_agg(reason,'; ' ORDER BY reason) FROM failures) AS failures
FROM ledger l;
