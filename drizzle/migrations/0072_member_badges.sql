-- Public member trust + practice badge signals.
-- Returns only booleans and a count — never raw membership/enrollment rows.

CREATE OR REPLACE FUNCTION public.member_badges(_member_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_practice integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  -- Own profile always; otherwise require full membership (same gate as member content).
  IF v_uid IS DISTINCT FROM _member_id AND NOT public.is_full_member() THEN
    RETURN NULL;
  END IF;

  IF _member_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT count(*)::integer INTO v_practice
  FROM public.events e
  WHERE e.event_type = 'meditation'
    AND coalesce(
      (
        SELECT c.new_attended
        FROM public.event_attendance_corrections c
        WHERE c.event_id = e.id
          AND c.user_id = _member_id
          AND c.status = 'approved'
        ORDER BY c.reviewed_at DESC NULLS LAST, c.created_at DESC
        LIMIT 1
      ),
      (
        SELECT r.attended
        FROM public.event_rsvps r
        WHERE r.event_id = e.id AND r.user_id = _member_id
      ),
      false
    );

  RETURN jsonb_build_object(
    'pod_member', EXISTS (
      SELECT 1 FROM public.pod_enrollments pe
      WHERE pe.user_id = _member_id AND pe.status = 'paid'
    ),
    'lifetime_member', EXISTS (
      SELECT 1 FROM public.memberships m
      WHERE m.user_id = _member_id AND m.kind = 'founding' AND m.active
    ),
    'vetted_facilitator', EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = _member_id AND ur.role = 'facilitator'
    ),
    'practice_count', v_practice
  );
END;
$$;

COMMENT ON FUNCTION public.member_badges(uuid) IS
  'SECURITY DEFINER returns pod/lifetime/facilitator flags and verified meditation attendance count for one member. Callers see own badges always, or any member when is_full_member().';

REVOKE ALL ON FUNCTION public.member_badges(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.member_badges(uuid) TO authenticated, service_role;
