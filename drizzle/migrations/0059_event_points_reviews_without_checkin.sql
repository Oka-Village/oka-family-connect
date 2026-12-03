CREATE OR REPLACE FUNCTION public.rebuild_event_point_actions(_event_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
        AND (
          rev.self_attended IS TRUE
          OR EXISTS (
            SELECT 1 FROM public.event_rsvps r2
            WHERE r2.event_id = _event_id AND r2.user_id = m.user_id
              AND r2.participant_confirmed_at IS NOT NULL
          )
        )
      ) AS attended,
      coalesce(rev.self_attended, false) AS self_attended,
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
    WHERE self_attended AND review_rating IS NOT NULL AND review_rating BETWEEN 1 AND 5
      AND greatest(0, review_rating - 1) > 0
    UNION ALL
    SELECT user_id, 'written_review', 1
    FROM scored
    WHERE self_attended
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
$function$;

DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT DISTINCT event_id FROM public.event_reviews LOOP
    PERFORM public.rebuild_event_point_actions(r.event_id);
  END LOOP;
END $$;

SELECT public.sync_event_contributions();