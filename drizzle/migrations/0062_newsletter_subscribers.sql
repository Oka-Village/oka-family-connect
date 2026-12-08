-- Shared newsletter consent list for oneworldfamily.app + Okavillage (email-unique, no duplicates).
CREATE TABLE public.newsletter_subscribers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  source text NOT NULL CHECK (source IN ('oneworldfamily', 'okavillage', 'other')),
  member_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  opted_in boolean NOT NULL,
  opted_in_at timestamptz,
  opted_out_at timestamptz,
  consent_version text NOT NULL,
  exported_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT newsletter_subscribers_email_normalized CHECK (email = lower(trim(email)))
);
CREATE UNIQUE INDEX newsletter_subscribers_email_uidx ON public.newsletter_subscribers (email);
CREATE INDEX newsletter_subscribers_opted_in_exported_idx
  ON public.newsletter_subscribers (opted_in, exported_at)
  WHERE opted_in = true;
COMMENT ON TABLE public.newsletter_subscribers IS
  'Shared Substack/newsletter consent keyed by email; service-role writes only; staff export via server functions.';

-- No authenticated grants: client never reads/writes this table directly.
GRANT ALL ON public.newsletter_subscribers TO service_role;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
-- Intentionally no policies for authenticated/anon — service_role bypasses RLS.

CREATE TRIGGER newsletter_subscribers_updated_at
  BEFORE UPDATE ON public.newsletter_subscribers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
