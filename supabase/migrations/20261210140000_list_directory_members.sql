-- Directory listing ranked by trust crest, then newest. Staff or full members.
-- Crest rank mirrors src/lib/member-badges.ts CREST_PRIORITY (0 = vetted … 5 = none).

CREATE OR REPLACE FUNCTION public.list_directory_members(
  _q text DEFAULT NULL,
  _location text DEFAULT NULL,
  _intention text DEFAULT NULL,
  _badge text DEFAULT NULL,
  _limit integer DEFAULT 24,
  _cursor_rank integer DEFAULT NULL,
  _cursor_created_at timestamptz DEFAULT NULL,
  _cursor_id uuid DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  display_name text,
  photo_url text,
  location text,
  intentions text[],
  created_at timestamptz,
  crest_rank integer,
  badges jsonb
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_limit integer := greatest(1, least(coalesce(_limit, 24), 48));
  v_q text := nullif(trim(coalesce(_q, '')), '');
  v_loc text := nullif(trim(coalesce(_location, '')), '');
  v_intention text := nullif(trim(coalesce(_intention, '')), '');
  v_badge text := nullif(trim(coalesce(_badge, '')), '');
BEGIN
  IF v_uid IS NULL THEN
    RETURN;
  END IF;

  IF NOT public.is_full_member() AND NOT public.is_staff(v_uid) THEN
    RETURN;
  END IF;

  IF v_badge IS NOT NULL AND v_badge NOT IN (
    'vetted_facilitator', 'pod_member', 'lifetime_member', 'practice_30', 'practice_108'
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  WITH filtered AS (
    SELECT
      p.id,
      p.display_name,
      p.photo_url,
      p.location,
      p.intentions,
      p.created_at
    FROM public.profiles p
    WHERE (v_q IS NULL OR p.display_name ILIKE '%' || v_q || '%')
      AND (v_loc IS NULL OR p.location ILIKE '%' || v_loc || '%')
      AND (v_intention IS NULL OR p.intentions @> ARRAY[v_intention]::text[])
  ),
  latest_corr AS (
    SELECT DISTINCT ON (c.event_id, c.user_id)
      c.event_id,
      c.user_id,
      c.new_attended
    FROM public.event_attendance_corrections c
    WHERE c.user_id IN (SELECT f.id FROM filtered f)
      AND c.status = 'approved'
    ORDER BY c.event_id, c.user_id, c.reviewed_at DESC NULLS LAST, c.created_at DESC
  ),
  pairs AS (
    SELECT DISTINCT x.member_id, x.event_id
    FROM (
      SELECT r.user_id AS member_id, r.event_id
      FROM public.event_rsvps r
      WHERE r.user_id IN (SELECT f.id FROM filtered f)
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
    WHERE pe.user_id IN (SELECT f.id FROM filtered f)
      AND pe.status = 'paid'
  ),
  lifetime AS (
    SELECT DISTINCT m.user_id
    FROM public.memberships m
    WHERE m.user_id IN (SELECT f.id FROM filtered f)
      AND m.kind = 'founding'
      AND m.active
  ),
  vetted AS (
    SELECT DISTINCT ur.user_id
    FROM public.user_roles ur
    WHERE ur.user_id IN (SELECT f.id FROM filtered f)
      AND ur.role = 'facilitator'
  ),
  ranked AS (
    SELECT
      f.id,
      f.display_name,
      f.photo_url,
      f.location,
      f.intentions,
      f.created_at,
      EXISTS (SELECT 1 FROM pod po WHERE po.user_id = f.id) AS pod_member,
      EXISTS (SELECT 1 FROM lifetime li WHERE li.user_id = f.id) AS lifetime_member,
      EXISTS (SELECT 1 FROM vetted ve WHERE ve.user_id = f.id) AS vetted_facilitator,
      coalesce((SELECT pr.practice_count FROM practice pr WHERE pr.member_id = f.id), 0) AS practice_count
    FROM filtered f
  ),
  scored AS (
    SELECT
      r.*,
      CASE
        WHEN r.vetted_facilitator THEN 0
        WHEN r.pod_member THEN 1
        WHEN r.lifetime_member THEN 2
        WHEN r.practice_count >= 108 THEN 3
        WHEN r.practice_count >= 30 THEN 4
        ELSE 5
      END AS crest_rank
    FROM ranked r
  ),
  matched AS (
    SELECT s.*
    FROM scored s
    WHERE v_badge IS NULL
      OR (v_badge = 'vetted_facilitator' AND s.vetted_facilitator)
      OR (v_badge = 'pod_member' AND s.pod_member)
      OR (v_badge = 'lifetime_member' AND s.lifetime_member)
      OR (v_badge = 'practice_108' AND s.practice_count >= 108)
      OR (v_badge = 'practice_30' AND s.practice_count >= 30 AND s.practice_count < 108)
  )
  SELECT
    m.id,
    m.display_name,
    m.photo_url,
    m.location,
    m.intentions,
    m.created_at,
    m.crest_rank,
    jsonb_build_object(
      'pod_member', m.pod_member,
      'lifetime_member', m.lifetime_member,
      'vetted_facilitator', m.vetted_facilitator,
      'practice_count', m.practice_count
    ) AS badges
  FROM matched m
  WHERE
    _cursor_rank IS NULL
    OR _cursor_created_at IS NULL
    OR _cursor_id IS NULL
    OR m.crest_rank > _cursor_rank
    OR (m.crest_rank = _cursor_rank AND m.created_at < _cursor_created_at)
    OR (m.crest_rank = _cursor_rank AND m.created_at = _cursor_created_at AND m.id < _cursor_id)
  ORDER BY m.crest_rank ASC, m.created_at DESC, m.id DESC
  LIMIT v_limit + 1;
END;
$$;

COMMENT ON FUNCTION public.list_directory_members(text, text, text, text, integer, integer, timestamptz, uuid) IS
  'SECURITY DEFINER directory page: badge-first crest rank then newest. Requires is_full_member() or is_staff().';

REVOKE ALL ON FUNCTION public.list_directory_members(text, text, text, text, integer, integer, timestamptz, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_directory_members(text, text, text, text, integer, integer, timestamptz, uuid) TO authenticated, service_role;
