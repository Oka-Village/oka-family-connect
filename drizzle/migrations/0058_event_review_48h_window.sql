CREATE OR REPLACE FUNCTION public.upsert_event_review(
  _event_id uuid,
  _self_attended boolean,
  _completed boolean DEFAULT NULL,
  _rating smallint DEFAULT NULL,
  _comment text DEFAULT ''
)
RETURNS public.event_reviews
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_ends_at timestamptz;
  v_comment text := coalesce(_comment, '');
  v_completed boolean := _completed;
  v_rating smallint := _rating;
  v_row public.event_reviews;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF _self_attended IS NULL THEN
    RAISE EXCEPTION 'Say whether you attended';
  END IF;

  SELECT coalesce(e.ends_at, e.starts_at) INTO v_ends_at
  FROM public.events e WHERE e.id = _event_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found';
  END IF;
  IF v_ends_at IS NULL OR v_ends_at > now() THEN
    RAISE EXCEPTION 'Reviews open after the event ends';
  END IF;
  IF now() >= v_ends_at + interval '48 hours' THEN
    RAISE EXCEPTION 'Reviews close 48 hours after the event ends';
  END IF;

  IF NOT _self_attended THEN
    v_completed := NULL;
    v_rating := NULL;
    v_comment := '';
  ELSE
    IF v_completed IS NULL THEN
      RAISE EXCEPTION 'Say whether you completed the session';
    END IF;
    IF v_rating IS NOT NULL AND (v_rating < 1 OR v_rating > 5) THEN
      RAISE EXCEPTION 'Rating must be between 1 and 5 stars';
    END IF;
    IF length(trim(v_comment)) > 0 AND (v_rating IS NULL OR v_rating < 1 OR v_rating > 5) THEN
      RAISE EXCEPTION 'A written review needs a 1–5 star rating';
    END IF;
  END IF;

  INSERT INTO public.event_reviews (
    event_id, user_id, self_attended, completed, rating, comment
  ) VALUES (
    _event_id, v_uid, _self_attended, v_completed, v_rating, v_comment
  )
  ON CONFLICT (event_id, user_id) DO UPDATE SET
    self_attended = EXCLUDED.self_attended,
    completed = EXCLUDED.completed,
    rating = EXCLUDED.rating,
    comment = EXCLUDED.comment,
    updated_at = now()
  RETURNING * INTO v_row;

  PERFORM public.rebuild_event_point_actions(_event_id);
  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_event_review(uuid, boolean, boolean, smallint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_event_review(uuid, boolean, boolean, smallint, text) TO authenticated, service_role;