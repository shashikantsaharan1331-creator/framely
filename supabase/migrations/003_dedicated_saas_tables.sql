-- Dedicated SaaS tables so club metadata, lockouts, support tickets,
-- and peak-hour waitlists scale cleanly past thousands of clubs/sessions.

CREATE TABLE IF NOT EXISTS public.club_configs (
  club_id uuid PRIMARY KEY REFERENCES public.clubs(id) ON DELETE CASCADE,
  slug text UNIQUE NOT NULL,
  owner_name text,
  owner_email text,
  owner_phone text,
  password_hash text,
  plan_status text NOT NULL DEFAULT 'trial',
  plan_tier text NOT NULL DEFAULT 'pro',
  trial_ends_at timestamptz,
  pricing_rules jsonb NOT NULL DEFAULT '{}'::jsonb,
  table_pricing jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_club_configs_slug ON public.club_configs (lower(slug));

CREATE TABLE IF NOT EXISTS public.staff_lock_states (
  club_id uuid PRIMARY KEY REFERENCES public.clubs(id) ON DELETE CASCADE,
  failed_count integer NOT NULL DEFAULT 0,
  locked boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id uuid NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  club_name text,
  slug text,
  owner_name text,
  owner_email text,
  owner_phone text,
  type text NOT NULL DEFAULT 'issue',
  subject text NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_support_tickets_club_created ON public.support_tickets (club_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.waitlist_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id uuid NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  player_name text NOT NULL,
  player_phone text,
  player_count integer NOT NULL DEFAULT 2,
  notes text,
  status text NOT NULL DEFAULT 'waiting',
  notified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_waitlist_club_status ON public.waitlist_entries (club_id, status, created_at ASC);
