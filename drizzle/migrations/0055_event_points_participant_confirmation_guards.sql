REVOKE INSERT, UPDATE ON public.event_reviews FROM authenticated;
REVOKE INSERT ON public.event_shares FROM authenticated;
DROP POLICY IF EXISTS event_reviews_insert_own ON public.event_reviews;
DROP POLICY IF EXISTS event_reviews_update_own ON public.event_reviews;
DROP POLICY IF EXISTS event_shares_insert_own ON public.event_shares;

DROP POLICY IF EXISTS event_reviews_select_own_or_staff ON public.event_reviews;
CREATE POLICY event_reviews_select_own_or_staff ON public.event_reviews
  FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.is_staff((select auth.uid()))));

DROP POLICY IF EXISTS event_attendance_corrections_insert_host_or_staff ON public.event_attendance_corrections;
CREATE POLICY event_attendance_corrections_insert_host_or_staff ON public.event_attendance_corrections
  FOR INSERT TO authenticated
  WITH CHECK (
    (select public.is_staff((select auth.uid())))
    OR (
      status = 'pending'
      AND reviewed_by IS NULL
      AND EXISTS (
        SELECT 1 FROM public.events e
        WHERE e.id = event_attendance_corrections.event_id
          AND (e.host_id = (select auth.uid()) OR e.created_by = (select auth.uid()))
      )
    )
  );

CREATE INDEX IF NOT EXISTS idx_event_attendance_corrections_reviewed_by ON public.event_attendance_corrections (reviewed_by);
CREATE INDEX IF NOT EXISTS idx_event_rsvp_start_snapshots_user ON public.event_rsvp_start_snapshots (user_id);
CREATE INDEX IF NOT EXISTS idx_facilitator_statement_lines_ledger ON public.facilitator_statement_lines (ledger_id);

CREATE OR REPLACE FUNCTION public.rebuild_event_point_actions(_event_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_host_id uuid;
  v_creator_id uuid;
BEGIN
  SELECT host_id, created_by INTO v_host_id, v_creator_id FROM public.events WHERE id = _event_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found';
  END IF;

  PERFORM public.freeze_event_rsvp_at_start(_event_id);

  DELETE FROM public.event_point_actions WHERE event_id = _event_id;

  WITH members AS (
    SELECT user_id FROM public.event_rsvp_start_snapshots WHERE event_id = _event_id
    UNION
    SELECT user_id FROM public.event_rsvps WHERE event_id = _event_id
    UNION
    SELECT user_id FROM public.event_reviews WHERE event_id = _event_id
    UNION
    SELECT user_id FROM public.event_shares WHERE event_id = _event_id
    UNION
    SELECT user_id FROM public.event_attendance_corrections
    WHERE event_id = _event_id AND status = 'approved'
  ),
  scored AS (
    SELECT
      m.user_id,
      coalesce(snap.active_at_start, false) AS rsvp_ok,
      (
        coalesce(
          (
            SELECT c.new_attended
            FROM public.event_attendance_corrections c
            WHERE c.event_id = _event_id
              AND c.user_id = m.user_id
              AND c.status = 'approved'
            ORDER BY c.reviewed_at DESC NULLS LAST, c.created_at DESC
            LIMIT 1
          ),
          (
            SELECT r.attended
            FROM public.event_rsvps r
            WHERE r.event_id = _event_id AND r.user_id = m.user_id
          ),
          false
        )
        -- Participant must confirm their own attendance before it counts.
        AND (
          rev.self_attended IS TRUE
          OR EXISTS (
            SELECT 1 FROM public.event_rsvps r2
            WHERE r2.event_id = _event_id AND r2.user_id = m.user_id
              AND r2.participant_confirmed_at IS NOT NULL
          )
        )
      ) AS attended,
      rev.completed AS review_completed,
      rev.rating AS review_rating,
      coalesce(rev.comment, '') AS review_comment,
      EXISTS (
        SELECT 1 FROM public.event_shares s
        WHERE s.event_id = _event_id AND s.user_id = m.user_id
      ) AS shared
    FROM members m
    LEFT JOIN public.event_rsvp_start_snapshots snap
      ON snap.event_id = _event_id AND snap.user_id = m.user_id
    LEFT JOIN public.event_reviews rev
      ON rev.event_id = _event_id AND rev.user_id = m.user_id
    WHERE m.user_id IS DISTINCT FROM v_host_id
      AND m.user_id IS DISTINCT FROM v_creator_id
  ),
  actions AS (
    SELECT user_id, 'rsvp'::text AS action_type, 1 AS points
    FROM scored WHERE rsvp_ok
    UNION ALL
    SELECT user_id, 'attend', 4
    FROM scored WHERE attended
    UNION ALL
    SELECT user_id, 'complete', 4
    FROM scored WHERE attended AND review_completed IS TRUE
    UNION ALL
    SELECT user_id, 'rating', greatest(0, review_rating - 1)
    FROM scored
    WHERE attended AND review_rating IS NOT NULL AND review_rating BETWEEN 1 AND 5
      AND greatest(0, review_rating - 1) > 0
    UNION ALL
    SELECT user_id, 'written_review', 1
    FROM scored
    WHERE attended
      AND review_rating IS NOT NULL AND review_rating BETWEEN 1 AND 5
      AND length(trim(review_comment)) > 0
    UNION ALL
    SELECT user_id, 'share', 1
    FROM scored WHERE shared
  )
  INSERT INTO public.event_point_actions (event_id, user_id, action_type, points)
  SELECT _event_id, a.user_id, a.action_type, a.points
  FROM actions a;
END;
$$;

REVOKE ALL ON FUNCTION public.rebuild_event_point_actions(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rebuild_event_point_actions(uuid) TO service_role;