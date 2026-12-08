-- Link repeating occurrences and cascade join RSVPs across a series.
-- Single-day cancel stays on cancel_rsvp; cancel_series_rsvp clears upcoming dates.

ALTER TABLE public.events ADD COLUMN IF NOT EXISTS series_id uuid;

CREATE INDEX IF NOT EXISTS events_series_id_idx
  ON public.events (series_id)
  WHERE series_id IS NOT NULL;

COMMENT ON COLUMN public.events.series_id IS
  'Shared id for occurrences created together as a repeating series; null for one-offs.';

-- Backfill batches that share the soft identity used by groupEventSeries.
WITH batches AS (
  SELECT
    created_at,
    created_by,
    title,
    event_type,
    format,
    timezone,
    photo_url,
    description,
    capacity,
    status,
    gen_random_uuid() AS new_series_id
  FROM public.events
  WHERE series_id IS NULL
  GROUP BY
    created_at,
    created_by,
    title,
    event_type,
    format,
    timezone,
    photo_url,
    description,
    capacity,
    status
  HAVING count(*) > 1
)
UPDATE public.events e
SET series_id = b.new_series_id
FROM batches b
WHERE e.series_id IS NULL
  AND e.created_at IS NOT DISTINCT FROM b.created_at
  AND e.created_by IS NOT DISTINCT FROM b.created_by
  AND e.title = b.title
  AND e.event_type = b.event_type
  AND e.format = b.format
  AND e.timezone IS NOT DISTINCT FROM b.timezone
  AND e.photo_url IS NOT DISTINCT FROM b.photo_url
  AND e.description IS NOT DISTINCT FROM b.description
  AND e.capacity IS NOT DISTINCT FROM b.capacity
  AND e.status = b.status;

CREATE OR REPLACE FUNCTION public.rsvp_event(_event_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  primary_ev public.events%ROWTYPE;
  sib public.events%ROWTYPE;
  cur text;
  new_status text;
  result_status text;
  target_id uuid;
  sid uuid;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;

  SELECT series_id INTO sid FROM public.events WHERE id = _event_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'This event is not open for RSVPs'; END IF;

  -- Lock the clicked row and every cascade candidate in id order to avoid deadlocks.
  IF sid IS NULL THEN
    PERFORM 1 FROM public.events WHERE id = _event_id FOR UPDATE;
  ELSE
    PERFORM 1 FROM public.events e
    WHERE e.id = _event_id
       OR (
         e.series_id = sid
         AND e.status = 'published'
         AND coalesce(e.ends_at, e.starts_at) >= now()
       )
    ORDER BY e.id
    FOR UPDATE OF e;
  END IF;

  SELECT * INTO primary_ev FROM public.events WHERE id = _event_id;
  IF NOT FOUND OR primary_ev.status <> 'published' THEN
    RAISE EXCEPTION 'This event is not open for RSVPs';
  END IF;
  IF coalesce(primary_ev.ends_at, primary_ev.starts_at) < now() THEN
    RAISE EXCEPTION 'This event has already happened';
  END IF;

  FOR target_id IN
    SELECT e.id
    FROM public.events e
    WHERE e.id = _event_id
       OR (
         primary_ev.series_id IS NOT NULL
         AND e.series_id = primary_ev.series_id
         AND e.id <> _event_id
         AND e.status = 'published'
         AND coalesce(e.ends_at, e.starts_at) >= now()
       )
    ORDER BY CASE WHEN e.id = _event_id THEN 0 ELSE 1 END, e.id
  LOOP
    SELECT * INTO sib FROM public.events WHERE id = target_id;

    SELECT status INTO cur FROM public.event_rsvps
    WHERE event_id = target_id AND user_id = uid FOR UPDATE;

    IF cur IN ('going', 'waitlist') THEN
      IF target_id = _event_id THEN result_status := cur; END IF;
      CONTINUE;
    END IF;

    IF cur = 'awaiting_reconfirmation' THEN
      UPDATE public.event_rsvps
      SET status = 'going', status_changed_at = now()
      WHERE event_id = target_id AND user_id = uid;
      IF target_id = _event_id THEN result_status := 'going'; END IF;
      CONTINUE;
    END IF;

    new_status := CASE
      WHEN sib.capacity IS NULL OR sib.going_count < sib.capacity THEN 'going'
      ELSE 'waitlist'
    END;
    INSERT INTO public.event_rsvps (event_id, user_id, status)
    VALUES (target_id, uid, new_status)
    ON CONFLICT (event_id, user_id) DO UPDATE
      SET status = EXCLUDED.status, created_at = now(), status_changed_at = now();

    PERFORM set_config('oka.rsvp_internal', 'on', true);
    UPDATE public.events SET
      going_count = going_count + (new_status = 'going')::int,
      waitlist_count = waitlist_count + (new_status = 'waitlist')::int
    WHERE id = target_id;
    PERFORM set_config('oka.rsvp_internal', 'off', true);

    IF target_id = _event_id THEN result_status := new_status; END IF;
  END LOOP;

  RETURN result_status;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_series_rsvp(_event_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  sid uuid;
  target_id uuid;
  cur text;
  held boolean;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;

  SELECT series_id INTO sid FROM public.events WHERE id = _event_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Event not found'; END IF;
  IF sid IS NULL THEN RAISE EXCEPTION 'This event is not part of a series'; END IF;

  FOR target_id IN
    SELECT e.id
    FROM public.events e
    WHERE e.series_id = sid
      AND e.status = 'published'
      AND coalesce(e.ends_at, e.starts_at) >= now()
    ORDER BY e.id
    FOR UPDATE OF e
  LOOP
    SELECT status INTO cur FROM public.event_rsvps
    WHERE event_id = target_id AND user_id = uid FOR UPDATE;

    IF cur IS NULL OR cur = 'cancelled' THEN
      CONTINUE;
    END IF;

    held := cur IN ('going', 'awaiting_reconfirmation');
    UPDATE public.event_rsvps
    SET status = 'cancelled', status_changed_at = now()
    WHERE event_id = target_id AND user_id = uid;

    PERFORM set_config('oka.rsvp_internal', 'on', true);
    UPDATE public.events SET
      going_count = going_count - held::int,
      waitlist_count = waitlist_count - (cur = 'waitlist')::int
    WHERE id = target_id;
    IF held THEN PERFORM public.promote_waitlist(target_id); END IF;
    PERFORM set_config('oka.rsvp_internal', 'off', true);
  END LOOP;

  RETURN 'cancelled';
END;
$$;

REVOKE ALL ON FUNCTION public.rsvp_event(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cancel_series_rsvp(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rsvp_event(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cancel_series_rsvp(uuid) TO authenticated, service_role;

-- Expose series_id on the public catalog so signed-in leave UI can see series membership.
CREATE OR REPLACE FUNCTION public.public_event_catalog()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', e.id, 'title', e.title, 'description', e.description,
    'event_type', e.event_type, 'format', e.format,
    'starts_at', e.starts_at, 'ends_at', e.ends_at, 'timezone', e.timezone,
    'capacity', e.capacity, 'going_count', e.going_count, 'waitlist_count', e.waitlist_count,
    'status', e.status, 'host_id', e.host_id, 'created_by', NULL,
    'created_at', e.created_at, 'join_slug', e.join_slug,
    'photo_url', e.photo_url, 'video_url', e.video_url,
    'series_id', e.series_id,
    'host', CASE WHEN p.id IS NULL THEN NULL ELSE jsonb_build_object(
      'id', p.id, 'display_name', p.display_name, 'photo_url', p.photo_url) END
  ) ORDER BY e.starts_at), '[]'::jsonb)
  FROM public.events e LEFT JOIN public.profiles p ON p.id = e.host_id
  WHERE e.status = 'published' AND e.pod_id IS NULL;
$$;
