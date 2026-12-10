-- Batched trust + practice badge signals for list pages (admin / directory).
-- Same signal shape as member_badges; never returns raw membership/enrollment rows.

CREATE OR REPLACE FUNCTION public.member_badges_batch(_member_ids uuid[])
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_result jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  IF NOT public.is_full_member() AND NOT public.is_staff(v_uid) THEN
    RETURN NULL;
  END IF;

  IF _member_ids IS NULL OR cardinality(_member_ids) = 0 THEN
    RETURN '{}'::jsonb;
  END IF;

  WITH target AS (
    SELECT DISTINCT u AS member_id
    FROM unnest(_member_ids[1:100]) AS u
    WHERE u IS NOT NULL
  ),
  latest_corr AS (
    SELECT DISTINCT ON (c.event_id, c.user_id)
      c.event_id,
      c.user_id,
      c.new_attended
    FROM public.event_attendance_corrections c
    WHERE c.user_id IN (SELECT member_id FROM target)
      AND c.status = 'approved'
    ORDER BY c.event_id, c.user_id, c.reviewed_at DESC NULLS LAST, c.created_at DESC
  ),
  pairs AS (
    SELECT DISTINCT x.member_id, x.event_id
    FROM (
      SELECT r.user_id AS member_id, r.event_id
      FROM public.event_rsvps r
      WHERE r.user_id IN (SELECT member_id FROM target)
      UNION
      SELECT lc.user_id AS member_id, lc.event_id
      FROM latest_corr lc
    ) x
    INNER JOIN public.events e ON e.id = x.event_id AND e.event_type = 'meditation'
  ),
  attended AS (
    SELECT
      p.member_id,
      coalesce(lc.new_attended, r.attended, false) AS attended
    FROM pairs p
    LEFT JOIN latest_corr lc
      ON lc.event_id = p.event_id AND lc.user_id = p.member_id
    LEFT JOIN public.event_rsvps r
      ON r.event_id = p.event_id AND r.user_id = p.member_id
  ),
  practice AS (
    SELECT member_id, count(*) FILTER (WHERE attended)::integer AS practice_count
    FROM attended
    GROUP BY member_id
  ),
  pod AS (
    SELECT DISTINCT pe.user_id
    FROM public.pod_enrollments pe
    WHERE pe.user_id IN (SELECT member_id FROM target)
      AND pe.status = 'paid'
  ),
  lifetime AS (
    SELECT DISTINCT m.user_id
    FROM public.memberships m
    WHERE m.user_id IN (SELECT member_id FROM target)
      AND m.kind = 'founding'
      AND m.active
  ),
  vetted AS (
    SELECT DISTINCT ur.user_id
    FROM public.user_roles ur
    WHERE ur.user_id IN (SELECT member_id FROM target)
      AND ur.role = 'facilitator'
  )
  SELECT coalesce(
    jsonb_object_agg(
      t.member_id::text,
      jsonb_build_object(
        'pod_member', EXISTS (SELECT 1 FROM pod p WHERE p.user_id = t.member_id),
        'lifetime_member', EXISTS (SELECT 1 FROM lifetime l WHERE l.user_id = t.member_id),
        'vetted_facilitator', EXISTS (SELECT 1 FROM vetted v WHERE v.user_id = t.member_id),
        'practice_count', coalesce((SELECT pr.practice_count FROM practice pr WHERE pr.member_id = t.member_id), 0)
      )
    ),
    '{}'::jsonb
  )
  INTO v_result
  FROM target t;

  RETURN v_result;
END;
$$;

COMMENT ON FUNCTION public.member_badges_batch(uuid[]) IS
  'SECURITY DEFINER returns pod/lifetime/facilitator flags and verified meditation attendance counts for up to 100 members. Requires is_full_member() or is_staff().';

REVOKE ALL ON FUNCTION public.member_badges_batch(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.member_badges_batch(uuid[]) TO authenticated, service_role;
