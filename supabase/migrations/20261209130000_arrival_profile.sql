-- Post-onboarding arrival questionnaire fields. Existing profile RLS still applies.
-- Legacy onboarded members are backfilled so they are not forced through the new screens.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS arrival_completed_at timestamptz,
  ADD COLUMN IF NOT EXISTS moves_around boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS arrival_brought_here text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS enjoy_meeting text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS enjoy_together text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS interest_tags text[] NOT NULL DEFAULT '{}';

COMMENT ON COLUMN public.profiles.arrival_completed_at IS 'Set when the member finishes or skips through the post-onboarding arrival screens.';
COMMENT ON COLUMN public.profiles.moves_around IS 'True when the member has no fixed base (nomad).';
COMMENT ON COLUMN public.profiles.arrival_brought_here IS 'Multi-select answers from arrival step “What brought you here?”.';
COMMENT ON COLUMN public.profiles.enjoy_meeting IS 'Multi-select answers from arrival step “Who would you enjoy meeting?”.';
COMMENT ON COLUMN public.profiles.enjoy_together IS 'Multi-select answers from arrival step “What would you enjoy doing together?”.';
COMMENT ON COLUMN public.profiles.interest_tags IS 'Selected interest chips from arrival step “What lights you up?”.';

UPDATE public.profiles
SET arrival_completed_at = COALESCE(onboarded_at, created_at, now())
WHERE onboarded_at IS NOT NULL
  AND arrival_completed_at IS NULL;
