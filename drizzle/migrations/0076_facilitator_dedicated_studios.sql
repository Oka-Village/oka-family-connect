-- Dedicated facilitator Riverside studios (kept out of the general pool).
-- Mirrored by supabase/migrations/20261210150000_facilitator_dedicated_studios.sql

-- 1. Add facilitator_id column and partial unique index
ALTER TABLE public.virtual_studios
  ADD COLUMN IF NOT EXISTS facilitator_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_virtual_studios_facilitator
  ON public.virtual_studios (facilitator_id)
  WHERE facilitator_id IS NOT NULL;

-- 2. Seed the 7 dedicated facilitator studios (display_order 101-107)
INSERT INTO public.virtual_studios (name, guest_link, host_link, display_order, is_active, facilitator_id)
VALUES
  (
    'Prabodh Prem',
    'https://riverside.com/studio/prabodh-prem/mgbc-oaym',
    'https://riverside.com/studio/prabodh-prem?t=349942a035ea6dd1c43f',
    101,
    true,
    'b553b0ec-a068-45b0-bfb0-b5ea5f43dfc6'::uuid
  ),
  (
    'Jasmina Capellán',
    'https://riverside.com/studio/jasmina-capella/iylb-adtx',
    'https://riverside.com/studio/jasmina-capella?t=2056fa088d8b99371089',
    102,
    true,
    '995150e6-b924-4f5a-93e1-fa4f0c78a0b0'::uuid
  ),
  (
    'Anati Bloch',
    'https://riverside.com/studio/anati-bloch/bwhh-eyov',
    'https://riverside.com/studio/anati-bloch?t=5b47a110a112fc33c5e0',
    103,
    true,
    '985b1d9d-5eb2-4361-9f9f-09556fa5fdb2'::uuid
  ),
  (
    'Colinda',
    'https://riverside.com/studio/colinda/wquh-gsqw',
    'https://riverside.com/studio/colinda?t=5ca3203fc321cf7ba1ea',
    104,
    true,
    '89d71d83-4ee5-4b11-9e7f-fcb80327f2c8'::uuid
  ),
  (
    'Hanna',
    'https://riverside.com/studio/hannas-studio/ydqy-jovx',
    'https://riverside.com/studio/hannas-studio?t=4d4f40f3ea28ebefef2f',
    105,
    true,
    '46f6d968-0857-4b77-aa9c-1c5c93c4e0a7'::uuid
  ),
  (
    'Yoga with Shabana',
    'https://riverside.com/studio/yoga-with-shabana/lsmh-bphd',
    'https://riverside.com/studio/yoga-with-shabana?t=9695d7f1d4f45ad9b6fc',
    106,
    true,
    '2838be8d-b411-47b2-8b72-a2ac348a14e2'::uuid
  ),
  (
    'Liran''s Studio',
    'https://riverside.com/studio/lirans-studio/bcfn-rxtk',
    'https://riverside.com/studio/lirans-studio?t=8b74a148a032822a969f',
    107,
    true,
    'a4591bd4-f178-4eb1-b0db-6e690f055da5'::uuid
  )
ON CONFLICT (facilitator_id) WHERE (facilitator_id IS NOT NULL) DO NOTHING;

-- 3. Replace public.assign_event_studio to prioritize dedicated facilitator studios
CREATE OR REPLACE FUNCTION public.assign_event_studio(p_event_id uuid)
RETURNS TABLE (studio_id uuid, studio_name text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ev record;
  ev_host uuid;
  slot_start timestamptz;
  slot_end timestamptz;
  studio record;
  booked uuid;
  dedicated_studio record;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not signed in';
  END IF;
  IF NOT public.caller_manages_event_studio(p_event_id) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  SELECT e.id, e.starts_at, e.ends_at, e.format, e.host_id, e.created_by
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

  ev_host := coalesce(ev.host_id, ev.created_by);

  DELETE FROM public.event_studio_bookings WHERE event_id = p_event_id;

  -- Phase A: Check if the host has a dedicated facilitator studio
  IF ev_host IS NOT NULL THEN
    SELECT s.id, s.name, s.guest_link
      INTO dedicated_studio
    FROM public.virtual_studios s
    WHERE s.facilitator_id = ev_host AND s.is_active = true
    LIMIT 1;

    IF FOUND THEN
      BEGIN
        INSERT INTO public.event_studio_bookings (event_id, studio_id, starts_at, ends_at)
        VALUES (p_event_id, dedicated_studio.id, slot_start, slot_end)
        RETURNING event_studio_bookings.studio_id INTO booked;

        INSERT INTO public.event_locations (event_id, meeting_link, meeting_platform)
        VALUES (p_event_id, dedicated_studio.guest_link, 'riverside')
        ON CONFLICT (event_id) DO UPDATE
          SET meeting_link = excluded.meeting_link,
              meeting_platform = 'riverside',
              updated_at = now();

        studio_id := dedicated_studio.id;
        studio_name := dedicated_studio.name;
        RETURN NEXT;
        RETURN;
      EXCEPTION WHEN exclusion_violation THEN
        RAISE EXCEPTION 'FACILITATOR_STUDIO_BUSY';
      END;
    END IF;
  END IF;

  -- Phase B: Host has no dedicated studio; allocate from the general pool (facilitator_id IS NULL only)
  FOR studio IN
    SELECT s.id, s.name, s.guest_link
    FROM public.virtual_studios s
    WHERE s.is_active AND s.facilitator_id IS NULL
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

-- 4. studio_slot_available — dedicated studio for caller, else general pool only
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
  dedicated_id uuid;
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

  SELECT s.id INTO dedicated_id
  FROM public.virtual_studios s
  WHERE s.facilitator_id = auth.uid() AND s.is_active = true
  LIMIT 1;

  IF dedicated_id IS NOT NULL THEN
    SELECT count(*)::integer INTO free_count
    FROM public.virtual_studios s
    WHERE s.id = dedicated_id
      AND NOT EXISTS (
        SELECT 1
        FROM public.event_studio_bookings b
        WHERE b.studio_id = s.id
          AND (p_exclude_event_id IS NULL OR b.event_id IS DISTINCT FROM p_exclude_event_id)
          AND tstzrange(b.starts_at, b.ends_at, '[)') && tstzrange(p_starts, slot_end, '[)')
      );
    RETURN free_count > 0;
  END IF;

  SELECT count(*)::integer INTO free_count
  FROM public.virtual_studios s
  WHERE s.is_active
    AND s.facilitator_id IS NULL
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

-- 5. get_caller_dedicated_studio — form label for members (staff-only table)
CREATE OR REPLACE FUNCTION public.get_caller_dedicated_studio()
RETURNS TABLE (studio_id uuid, studio_name text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not signed in';
  END IF;

  RETURN QUERY
  SELECT s.id, s.name
  FROM public.virtual_studios s
  WHERE s.facilitator_id = auth.uid() AND s.is_active = true
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.get_caller_dedicated_studio() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_caller_dedicated_studio() TO authenticated, service_role;
