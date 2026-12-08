-- Riverside virtual studio pool: conflict-proof bookings + host-only host links.
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;

-- ---------------------------------------------------------------------
-- virtual_studios (staff-readable; members never select this table)
-- ---------------------------------------------------------------------
CREATE TABLE public.virtual_studios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  guest_link text NOT NULL,
  host_link text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.virtual_studios TO service_role;
ALTER TABLE public.virtual_studios ENABLE ROW LEVEL SECURITY;

CREATE POLICY virtual_studios_staff_select ON public.virtual_studios
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'));

CREATE POLICY virtual_studios_staff_update ON public.virtual_studios
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'));

INSERT INTO public.virtual_studios (name, guest_link, host_link, display_order) VALUES
  ('Oka Studio 1', 'https://riverside.com/studio/oka-studio-1/hzmn-rvgi', 'https://riverside.com/studio/oka-studio-1?t=1b5058cb44c5af32b4db', 1),
  ('Oka Studio 2', 'https://riverside.com/studio/oka-studio-2/azno-enjr', 'https://riverside.com/studio/oka-studio-2?t=7095ca2e25a52245cbe0', 2),
  ('Oka Studio 3', 'https://riverside.com/studio/oka-studio-3/adeh-orie', 'https://riverside.com/studio/oka-studio-3?t=b8867c42b8fd12582c66', 3),
  ('Oka Studio 4', 'https://riverside.com/studio/oka-studio-4/kmxy-ymbn', 'https://riverside.com/studio/oka-studio-4?t=92dbef0b162a4b1472e6', 4),
  ('Oka Studio 5', 'https://riverside.com/studio/oka-studio-5/mbob-igmh', 'https://riverside.com/studio/oka-studio-5?t=2454c31627f8ac54609d', 5);

-- ---------------------------------------------------------------------
-- event_studio_bookings (service/RPC only; no member policies)
-- ---------------------------------------------------------------------
CREATE TABLE public.event_studio_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL UNIQUE REFERENCES public.events(id) ON DELETE CASCADE,
  studio_id uuid NOT NULL REFERENCES public.virtual_studios(id),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at),
  CONSTRAINT event_studio_bookings_no_overlap EXCLUDE USING gist (
    studio_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  )
);

GRANT ALL ON public.event_studio_bookings TO service_role;
ALTER TABLE public.event_studio_bookings ENABLE ROW LEVEL SECURITY;

CREATE INDEX idx_event_studio_bookings_studio_range
  ON public.event_studio_bookings (studio_id, starts_at, ends_at);

-- ---------------------------------------------------------------------
-- meeting_platform on event_locations (nullable for legacy rows)
-- ---------------------------------------------------------------------
ALTER TABLE public.event_locations
  ADD COLUMN meeting_platform text;

CREATE OR REPLACE FUNCTION public.event_locations_meeting_platform_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.meeting_platform IS NOT NULL
     AND NEW.meeting_platform NOT IN ('riverside', 'zoom', 'google_meet', 'other') THEN
    RAISE EXCEPTION 'Invalid meeting_platform';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER event_locations_meeting_platform_guard
  BEFORE INSERT OR UPDATE ON public.event_locations
  FOR EACH ROW EXECUTE FUNCTION public.event_locations_meeting_platform_guard();

-- ---------------------------------------------------------------------
-- Helpers: host or staff may manage studio assignment for an event
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.caller_manages_event_studio(p_event_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'moderator')
    OR EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = p_event_id
        AND (e.host_id = auth.uid() OR e.created_by = auth.uid())
    )
  );
$$;

REVOKE ALL ON FUNCTION public.caller_manages_event_studio(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.caller_manages_event_studio(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------
-- assign_event_studio
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.assign_event_studio(p_event_id uuid)
RETURNS TABLE (studio_id uuid, studio_name text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ev record;
  slot_start timestamptz;
  slot_end timestamptz;
  studio record;
  booked uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not signed in';
  END IF;
  IF NOT public.caller_manages_event_studio(p_event_id) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  SELECT e.id, e.starts_at, e.ends_at, e.format
    INTO ev
  FROM public.events e
  WHERE e.id = p_event_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found';
  END IF;
  IF ev.format IS DISTINCT FROM 'virtual' THEN
    RAISE EXCEPTION 'Only virtual events can use Oka studios';
  END IF;

  slot_start := ev.starts_at;
  slot_end := coalesce(ev.ends_at, ev.starts_at + interval '2 hours');
  IF slot_end <= slot_start THEN
    RAISE EXCEPTION 'Event end must be after start';
  END IF;

  DELETE FROM public.event_studio_bookings WHERE event_id = p_event_id;

  FOR studio IN
    SELECT s.id, s.name, s.guest_link
    FROM public.virtual_studios s
    WHERE s.is_active
    ORDER BY s.display_order, s.name
  LOOP
    BEGIN
      INSERT INTO public.event_studio_bookings (event_id, studio_id, starts_at, ends_at)
      VALUES (p_event_id, studio.id, slot_start, slot_end)
      RETURNING event_studio_bookings.studio_id INTO booked;

      INSERT INTO public.event_locations (event_id, meeting_link, meeting_platform)
      VALUES (p_event_id, studio.guest_link, 'riverside')
      ON CONFLICT (event_id) DO UPDATE
        SET meeting_link = excluded.meeting_link,
            meeting_platform = 'riverside',
            updated_at = now();

      studio_id := studio.id;
      studio_name := studio.name;
      RETURN NEXT;
      RETURN;
    EXCEPTION WHEN exclusion_violation THEN
      CONTINUE;
    END;
  END LOOP;

  RAISE EXCEPTION 'ALL_STUDIOS_BOOKED';
END;
$$;

REVOKE ALL ON FUNCTION public.assign_event_studio(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_event_studio(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------
-- release_event_studio
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.release_event_studio(p_event_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not signed in';
  END IF;
  IF NOT public.caller_manages_event_studio(p_event_id) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  DELETE FROM public.event_studio_bookings WHERE event_id = p_event_id;
END;
$$;

REVOKE ALL ON FUNCTION public.release_event_studio(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.release_event_studio(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------
-- studio_slot_available — any active studio free for half-open range
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.studio_slot_available(
  p_starts timestamptz,
  p_ends timestamptz DEFAULT NULL,
  p_exclude_event_id uuid DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  slot_end timestamptz;
  free_count integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not signed in';
  END IF;
  IF p_starts IS NULL THEN
    RETURN false;
  END IF;
  slot_end := coalesce(p_ends, p_starts + interval '2 hours');
  IF slot_end <= p_starts THEN
    RETURN false;
  END IF;

  SELECT count(*)::integer INTO free_count
  FROM public.virtual_studios s
  WHERE s.is_active
    AND NOT EXISTS (
      SELECT 1
      FROM public.event_studio_bookings b
      WHERE b.studio_id = s.id
        AND (p_exclude_event_id IS NULL OR b.event_id IS DISTINCT FROM p_exclude_event_id)
        AND tstzrange(b.starts_at, b.ends_at, '[)') && tstzrange(p_starts, slot_end, '[)')
    );

  RETURN free_count > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.studio_slot_available(timestamptz, timestamptz, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.studio_slot_available(timestamptz, timestamptz, uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------
-- get_event_host_studio_link — host/staff only; never for attendees
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_event_host_studio_link(p_event_id uuid)
RETURNS TABLE (studio_name text, host_link text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not signed in';
  END IF;
  IF NOT public.caller_manages_event_studio(p_event_id) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  RETURN QUERY
  SELECT s.name, s.host_link
  FROM public.event_studio_bookings b
  JOIN public.virtual_studios s ON s.id = b.studio_id
  WHERE b.event_id = p_event_id
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.get_event_host_studio_link(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_event_host_studio_link(uuid) TO authenticated, service_role;
