ALTER TABLE public.event_rsvps ADD COLUMN IF NOT EXISTS participant_confirmed_at timestamptz;

CREATE OR REPLACE FUNCTION public.event_rsvps_confirmation_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user IN ('postgres', 'service_role', 'supabase_admin') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.participant_confirmed_at IS NOT NULL THEN
      RAISE EXCEPTION 'Use your own attendance confirmation' USING ERRCODE = '42501';
    END IF;
  ELSIF NEW.participant_confirmed_at IS DISTINCT FROM OLD.participant_confirmed_at
     OR NEW.event_id IS DISTINCT FROM OLD.event_id
     OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Attendance confirmation and RSVP ownership are protected' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.event_rsvps_confirmation_guard() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.event_rsvps_confirmation_guard() TO service_role;
DROP TRIGGER IF EXISTS event_rsvps_guard_confirmation ON public.event_rsvps;
CREATE TRIGGER event_rsvps_guard_confirmation BEFORE INSERT OR UPDATE ON public.event_rsvps
FOR EACH ROW EXECUTE FUNCTION public.event_rsvps_confirmation_guard();

CREATE OR REPLACE FUNCTION public.confirm_my_event_attendance(_event_id uuid)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE uid uuid := auth.uid(); confirmed timestamptz;
BEGIN
  IF uid IS NULL OR EXISTS (SELECT 1 FROM public.member_suspensions WHERE user_id = uid) THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;
  UPDATE public.event_rsvps r
  SET participant_confirmed_at = coalesce(r.participant_confirmed_at, now())
  FROM public.events e
  WHERE r.event_id = _event_id AND r.user_id = uid AND r.status = 'going'
    AND e.id = r.event_id AND e.status IN ('published', 'completed')
    AND coalesce(e.ends_at, e.starts_at) <= now()
    AND e.host_id IS DISTINCT FROM uid AND e.created_by IS DISTINCT FROM uid
  RETURNING r.participant_confirmed_at INTO confirmed;
  IF confirmed IS NULL THEN
    RAISE EXCEPTION 'Only participants may confirm their own past event RSVP' USING ERRCODE = '42501';
  END IF;
  RETURN confirmed;
END;
$$;
REVOKE ALL ON FUNCTION public.confirm_my_event_attendance(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_my_event_attendance(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.sync_event_contributions()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.event_contributions (event_id, host_id, base_points, verified_attendees)
  SELECT e.id, e.host_id, 10,
    (SELECT count(*) FROM public.event_rsvps r
     WHERE r.event_id = e.id AND r.status = 'going'
       AND r.participant_confirmed_at IS NOT NULL
       AND r.user_id IS DISTINCT FROM e.host_id
       AND r.user_id IS DISTINCT FROM e.created_by)
  FROM public.events e
  WHERE e.status = 'completed' AND e.host_id IS NOT NULL
  ON CONFLICT (event_id) DO UPDATE SET
    verified_attendees = EXCLUDED.verified_attendees,
    updated_at = now();
END;
$$;
