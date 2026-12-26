-- Optional migration to persist player check-in details directly on sessions
-- (The app already stores & reads them safely via audit_logs until this is run)
ALTER TABLE public.sessions
  ADD COLUMN IF NOT EXISTS player_name text,
  ADD COLUMN IF NOT EXISTS player_phone text;

CREATE INDEX IF NOT EXISTS idx_sessions_player_phone
  ON public.sessions (player_phone)
  WHERE player_phone IS NOT NULL;
