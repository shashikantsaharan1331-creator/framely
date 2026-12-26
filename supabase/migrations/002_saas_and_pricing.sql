-- Optional migration for dedicated multi-tenant SaaS & flexible pricing columns
-- (Framely already persists these safely via audit_logs until this is run)
ALTER TABLE public.clubs
  ADD COLUMN IF NOT EXISTS slug text UNIQUE,
  ADD COLUMN IF NOT EXISTS plan_status text DEFAULT 'trial',
  ADD COLUMN IF NOT EXISTS trial_ends_at timestamptz DEFAULT (now() + interval '7 days'),
  ADD COLUMN IF NOT EXISTS pricing_rules jsonb DEFAULT '{}'::jsonb;

ALTER TABLE public.tables
  ADD COLUMN IF NOT EXISTS pricing_rules jsonb DEFAULT '{}'::jsonb;

ALTER TABLE public.sessions
  ADD COLUMN IF NOT EXISTS player_count integer DEFAULT 2,
  ADD COLUMN IF NOT EXISTS paused_seconds integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_paused boolean DEFAULT false;
