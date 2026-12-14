-- PlayFinder AI — Initial PostgreSQL + PostGIS Schema (Phase 10 Coordination)
-- Covers: Profiles, Roles, Permissions, Facilities, Facility Images, Sports, Amenities,
-- Availability, Bookings, Matches, Invitations, Match Members, Notifications, Reviews,
-- Feedback, Promotions, Events, Moderation, Audit Logs.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 1. Roles & Permissions
CREATE TABLE IF NOT EXISTS public.roles (
  role_key text PRIMARY KEY CHECK (role_key IN ('player', 'owner', 'super_admin', 'moderator')),
  description text NOT NULL
);

CREATE TABLE IF NOT EXISTS public.permissions (
  permission_key text PRIMARY KEY,
  description text NOT NULL
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_key text NOT NULL REFERENCES public.roles(role_key) ON DELETE CASCADE,
  permission_key text NOT NULL REFERENCES public.permissions(permission_key) ON DELETE CASCADE,
  PRIMARY KEY (role_key, permission_key)
);

-- 2. Profiles (1:1 with Supabase auth.users; never duplicates password hashes)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE RESTRICT,
  username text UNIQUE NOT NULL,
  display_name text NOT NULL,
  role_key text NOT NULL DEFAULT 'player' REFERENCES public.roles(role_key),
  account_status text NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended', 'banned')),
  avatar_url text,
  bio text,
  -- Private fields (protected by RLS — never exposed in public player views)
  private_phone text,
  private_contact_consent boolean NOT NULL DEFAULT false,
  ai_training_consent boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Player Profiles & Sport-Specific Positions
CREATE TABLE IF NOT EXISTS public.sports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name_en text NOT NULL,
  name_bn text NOT NULL
);

CREATE TABLE IF NOT EXISTS public.player_profiles (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  skill_level text NOT NULL DEFAULT 'intermediate' CHECK (skill_level IN ('beginner', 'intermediate', 'advanced', 'professional')),
  playing_style text DEFAULT 'balanced' CHECK (playing_style IN ('attacking', 'balanced', 'defensive', 'strategic', 'supportive')),
  experience_years integer NOT NULL DEFAULT 0 CHECK (experience_years >= 0),
  preferred_division text,
  preferred_district text,
  preferred_area text,
  availability_windows jsonb NOT NULL DEFAULT '[]'::jsonb,
  reliability_score numeric(4, 3) NOT NULL DEFAULT 0.900,
  xp_points integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.player_sport_positions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL REFERENCES public.player_profiles(user_id) ON DELETE CASCADE,
  sport_id uuid NOT NULL REFERENCES public.sports(id) ON DELETE CASCADE,
  position_key text NOT NULL,
  UNIQUE (player_id, sport_id, position_key)
);

-- 4. Owners & Facilities
CREATE TABLE IF NOT EXISTS public.owners (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE RESTRICT,
  business_name text NOT NULL,
  business_phone text,
  business_email text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.amenities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name_en text NOT NULL,
  name_bn text NOT NULL
);

CREATE TABLE IF NOT EXISTS public.facilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  owner_id uuid REFERENCES public.owners(user_id) ON DELETE SET NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  facility_type text NOT NULL CHECK (facility_type IN ('commercial_turf', 'public_playground', 'other')),
  ground_type text CHECK (ground_type IN ('indoor_turf', 'outdoor_turf')),
  verification_status text NOT NULL DEFAULT 'pending_verification' CHECK (verification_status IN ('active', 'pending_verification', 'suspended', 'under_construction')),
  booking_mode text NOT NULL DEFAULT 'request' CHECK (booking_mode IN ('request', 'instant')),
  cancellation_policy text,
  division text NOT NULL,
  district text NOT NULL,
  area text NOT NULL,
  display_address text NOT NULL,
  location geography(Point, 4326),
  iana_timezone text NOT NULL DEFAULT 'Asia/Dhaka',
  business_phone text,
  business_email text,
  expected_opening_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_facilities_location ON public.facilities USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_facilities_admin_geo ON public.facilities (division, district, area);

CREATE TABLE IF NOT EXISTS public.facility_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.facility_sports (
  facility_id uuid NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
  sport_id uuid NOT NULL REFERENCES public.sports(id) ON DELETE CASCADE,
  PRIMARY KEY (facility_id, sport_id)
);

CREATE TABLE IF NOT EXISTS public.facility_amenities (
  facility_id uuid NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
  amenity_id uuid NOT NULL REFERENCES public.amenities(id) ON DELETE CASCADE,
  PRIMARY KEY (facility_id, amenity_id)
);

-- 5. Availability & Slot Configuration (supports 30, 60, 90 min + custom durations)
CREATE TABLE IF NOT EXISTS public.facility_slot_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
  duration_min integer NOT NULL CHECK (duration_min >= 15 AND duration_min <= 480),
  price_paisa integer NOT NULL CHECK (price_paisa >= 0),
  currency text NOT NULL DEFAULT 'BDT' CHECK (currency = 'BDT'),
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS public.facility_blocked_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  reason text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  CHECK (ends_at > starts_at)
);

-- 6. Bookings (Database-level double-booking prevention + payment-ready nullable fields)
CREATE TABLE IF NOT EXISTS public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES public.facilities(id) ON DELETE RESTRICT,
  player_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  duration_min integer NOT NULL CHECK (duration_min >= 15),
  booking_mode text NOT NULL CHECK (booking_mode IN ('request', 'instant')),
  status text NOT NULL CHECK (status IN ('Pending', 'Confirmed', 'Rejected', 'Cancelled', 'Expired', 'Completed')),
  -- Historical price snapshot
  booked_price_paisa integer NOT NULL CHECK (booked_price_paisa >= 0),
  currency text NOT NULL DEFAULT 'BDT' CHECK (currency = 'BDT'),
  -- Payment-ready nullable fields (SSLCommerz explicitly paused)
  payment_status text,
  payment_provider text,
  payment_reference text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at),
  CONSTRAINT no_overlapping_confirmed_bookings
    EXCLUDE USING gist (facility_id WITH =, tstzrange(starts_at, ends_at) WITH &&)
    WHERE (status IN ('Confirmed'))
);

-- 7. Matches, Invitations & Match Members (separate from Bookings, nullable booking_id)
CREATE TABLE IF NOT EXISTS public.matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  sport_id uuid NOT NULL REFERENCES public.sports(id) ON DELETE RESTRICT,
  booking_id uuid REFERENCES public.bookings(id) ON DELETE SET NULL,
  title text,
  division text NOT NULL,
  district text NOT NULL,
  area text NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  iana_timezone text NOT NULL DEFAULT 'Asia/Dhaka',
  required_players integer NOT NULL CHECK (required_players >= 2),
  skill_level text NOT NULL DEFAULT 'any' CHECK (skill_level IN ('beginner', 'intermediate', 'advanced', 'professional', 'any')),
  status text NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Recruiting', 'Ready', 'Confirmed', 'Ongoing', 'Open', 'Full', 'In Progress', 'Completed', 'Verified', 'Cancelled', 'Disputed')),
  position_requirements jsonb NOT NULL DEFAULT '[]'::jsonb,
  description text,
  -- Tier 3 private fields (protected via RLS / server view)
  exact_venue_details text,
  meeting_instructions text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.match_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('Invited', 'Joined', 'Confirmed', 'Left', 'Removed')),
  team_label text,
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (match_id, player_id)
);

CREATE TABLE IF NOT EXISTS public.match_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  inviter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  invitee_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Accepted', 'Declined', 'Cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz
);

-- 8. Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL,
  title text,
  message text NOT NULL,
  related_entity_type text NOT NULL,
  related_entity_id text,
  status text NOT NULL DEFAULT 'Unread' CHECK (status IN ('Unread', 'Read', 'Dismissed')),
  channel text NOT NULL DEFAULT 'in_app',
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);

-- 9. Verified Peer Reviews & Consented Teamwork Feedback (for future AI retraining)
CREATE TABLE IF NOT EXISTS public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE RESTRICT,
  reviewer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  reviewed_player_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  teamwork smallint NOT NULL CHECK (teamwork BETWEEN 1 AND 5),
  punctuality smallint NOT NULL CHECK (punctuality BETWEEN 1 AND 5),
  sportsmanship smallint NOT NULL CHECK (sportsmanship BETWEEN 1 AND 5),
  communication smallint NOT NULL CHECK (communication BETWEEN 1 AND 5),
  reliability smallint NOT NULL CHECK (reliability BETWEEN 1 AND 5),
  comment text,
  status text NOT NULL DEFAULT 'Published' CHECK (status IN ('Published', 'Reported', 'Under Review', 'Removed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (match_id, reviewer_id, reviewed_player_id),
  CHECK (reviewer_id <> reviewed_player_id)
);

CREATE TABLE IF NOT EXISTS public.post_match_ai_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE RESTRICT,
  reviewer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  teammate_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  teamwork_rating numeric(3, 2) NOT NULL CHECK (teamwork_rating BETWEEN 1 AND 5),
  would_play_again boolean NOT NULL,
  consented_for_training boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (match_id, reviewer_id, teammate_id)
);

-- 10. Promotions & Events
CREATE TABLE IF NOT EXISTS public.promotions_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES public.owners(user_id) ON DELETE RESTRICT,
  promo_type text NOT NULL CHECK (promo_type IN ('offer', 'event', 'announcement')),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Active', 'Pending', 'Expired', 'Draft', 'Removed')),
  is_sponsored boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 11. Moderation & Immutable Audit Logs
CREATE TABLE IF NOT EXISTS public.misconduct_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  reported_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  match_id uuid REFERENCES public.matches(id) ON DELETE SET NULL,
  category text NOT NULL,
  description text NOT NULL,
  evidence_refs jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'Submitted' CHECK (status IN ('Submitted', 'Under Review', 'Resolved', 'Dismissed', 'Appealed')),
  assigned_moderator_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  decision_notes text,
  appeal_text text,
  appeal_decision text,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role text NOT NULL,
  action text NOT NULL,
  target_entity_type text NOT NULL,
  target_entity_id text NOT NULL,
  reason text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
