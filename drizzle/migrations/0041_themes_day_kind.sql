-- Allow admin day themes: kind=day, period_key=YYYY-MM-DD.
ALTER TABLE public.themes DROP CONSTRAINT IF EXISTS themes_kind_check;
ALTER TABLE public.themes ADD CONSTRAINT themes_kind_check CHECK (kind IN ('month', 'week', 'day'));

ALTER TABLE public.themes DROP CONSTRAINT IF EXISTS themes_period_key_check;
ALTER TABLE public.themes ADD CONSTRAINT themes_period_key_check CHECK (
  (kind IN ('month', 'week') AND period_key ~ '^\d{4}-\d{2}$')
  OR (kind = 'day' AND period_key ~ '^\d{4}-\d{2}-\d{2}$')
);
