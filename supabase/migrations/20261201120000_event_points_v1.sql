-- =====================================================================
-- Event Points v1 — action ledger, review/share signals, monthly statements
--
-- CUTOVER: First live v1 accounting month is configurable (Asia/Bangkok).
-- Finalize writes rules_version = 'v1'. Old run_monthly_contribution_conversion
-- skips any period_month that already has a facilitator_monthly_statements row
-- with rules_version = 'v1' OR status = 'finalized', so dual-write stays safe.
-- Keep sync_event_contributions() for historical v0 reads; the new path is
-- rebuild_event_point_actions + upsert_provisional_event_points_statement /
-- finalize_event_points_statement.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. event_reviews
-- ---------------------------------------------------------------------
CREATE TABLE public.event_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  self_attended boolean,
  completed boolean,
  rating smallint CHECK (rating IS NULL OR (rating >= 1 AND rating <= 5)),
  comment text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, user_id)
);

GRANT SELECT, INSERT, UPDATE ON public.event_reviews TO authenticated;
GRANT ALL ON public.event_reviews TO service_role;
ALTER TABLE public.event_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY event_reviews_select_own_or_staff ON public.event_reviews
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_staff(auth.uid()));
CREATE POLICY event_reviews_insert_own ON public.event_reviews
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
CREATE POLICY event_reviews_update_own ON public.event_reviews
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE TRIGGER event_reviews_set_updated_at
  BEFORE UPDATE ON public.event_reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_event_reviews_event ON public.event_reviews (event_id);
CREATE INDEX idx_event_reviews_user ON public.event_reviews (user_id);

-- ---------------------------------------------------------------------
-- 2. event_shares
-- ---------------------------------------------------------------------
CREATE TABLE public.event_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, user_id)
);

GRANT SELECT, INSERT ON public.event_shares TO authenticated;
GRANT ALL ON public.event_shares TO service_role;
ALTER TABLE public.event_shares ENABLE ROW LEVEL SECURITY;

CREATE POLICY event_shares_select_own_or_staff ON public.event_shares
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_staff(auth.uid()));
CREATE POLICY event_shares_insert_own ON public.event_shares
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE INDEX idx_event_shares_event ON public.event_shares (event_id);
CREATE INDEX idx_event_shares_user ON public.event_shares (user_id);

-- ---------------------------------------------------------------------
-- 3. event_point_actions (service/security-definer writes only)
-- ---------------------------------------------------------------------
CREATE TABLE public.event_point_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  action_type text NOT NULL CHECK (action_type IN (
    'rsvp', 'attend', 'complete', 'rating', 'written_review', 'share'
  )),
  points integer NOT NULL CHECK (points >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, user_id, action_type)
);

GRANT SELECT ON public.event_point_actions TO authenticated;
GRANT ALL ON public.event_point_actions TO service_role;
ALTER TABLE public.event_point_actions ENABLE ROW LEVEL SECURITY;

CREATE POLICY event_point_actions_select_own_staff_or_host ON public.event_point_actions
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_staff(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = event_point_actions.event_id
        AND (e.host_id = auth.uid() OR e.created_by = auth.uid())
    )
  );

CREATE TRIGGER event_point_actions_set_updated_at
  BEFORE UPDATE ON public.event_point_actions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_event_point_actions_event ON public.event_point_actions (event_id);
CREATE INDEX idx_event_point_actions_user ON public.event_point_actions (user_id);

-- ---------------------------------------------------------------------
-- 4. event_attendance_corrections
-- ---------------------------------------------------------------------
CREATE TABLE public.event_attendance_corrections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  previous_attended boolean NOT NULL,
  new_attended boolean NOT NULL,
  reason text NOT NULL,
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz DEFAULT now(),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.event_attendance_corrections TO authenticated;
GRANT ALL ON public.event_attendance_corrections TO service_role;
ALTER TABLE public.event_attendance_corrections ENABLE ROW LEVEL SECURITY;

CREATE POLICY event_attendance_corrections_select_host_or_staff ON public.event_attendance_corrections
  FOR SELECT TO authenticated
  USING (
    public.is_staff(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = event_attendance_corrections.event_id
        AND (e.host_id = auth.uid() OR e.created_by = auth.uid())
    )
  );
CREATE POLICY event_attendance_corrections_insert_host_or_staff ON public.event_attendance_corrections
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_staff(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = event_attendance_corrections.event_id
        AND (e.host_id = auth.uid() OR e.created_by = auth.uid())
    )
  );
CREATE POLICY event_attendance_corrections_update_staff ON public.event_attendance_corrections
  FOR UPDATE TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

CREATE INDEX idx_event_attendance_corrections_event ON public.event_attendance_corrections (event_id);
CREATE INDEX idx_event_attendance_corrections_user ON public.event_attendance_corrections (user_id);
CREATE INDEX idx_event_attendance_corrections_status ON public.event_attendance_corrections (status);

-- ---------------------------------------------------------------------
-- 5. event_rsvp_start_snapshots
-- ---------------------------------------------------------------------
CREATE TABLE public.event_rsvp_start_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  active_at_start boolean NOT NULL,
  frozen_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, user_id)
);

GRANT SELECT ON public.event_rsvp_start_snapshots TO authenticated;
GRANT ALL ON public.event_rsvp_start_snapshots TO service_role;
ALTER TABLE public.event_rsvp_start_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY event_rsvp_start_snapshots_select_own_staff_or_host ON public.event_rsvp_start_snapshots
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_staff(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = event_rsvp_start_snapshots.event_id
        AND (e.host_id = auth.uid() OR e.created_by = auth.uid())
    )
  );

CREATE INDEX idx_event_rsvp_start_snapshots_event ON public.event_rsvp_start_snapshots (event_id);

-- ---------------------------------------------------------------------
-- 6. facilitator_monthly_statements
-- ---------------------------------------------------------------------
CREATE TABLE public.facilitator_monthly_statements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_month text NOT NULL UNIQUE CHECK (period_month ~ '^\d{4}-\d{2}$'),
  eligible_revenue_cents integer NOT NULL DEFAULT 0,
  facilitator_pool_cents integer NOT NULL DEFAULT 0,
  total_event_points integer NOT NULL DEFAULT 0,
  undistributed_cents integer NOT NULL DEFAULT 0,
  eligible_event_count integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'provisional' CHECK (status IN ('provisional', 'finalized')),
  rules_version text NOT NULL DEFAULT 'v1',
  finalized_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.facilitator_monthly_statements TO authenticated;
GRANT ALL ON public.facilitator_monthly_statements TO service_role;
ALTER TABLE public.facilitator_monthly_statements ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER facilitator_monthly_statements_set_updated_at
  BEFORE UPDATE ON public.facilitator_monthly_statements
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------
-- UPDATE member_earnings_ledger (before lines so ledger_id FK can resolve)
-- ---------------------------------------------------------------------
ALTER TABLE public.member_earnings_ledger
  ADD COLUMN IF NOT EXISTS statement_id uuid REFERENCES public.facilitator_monthly_statements(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reason text;

CREATE INDEX IF NOT EXISTS idx_member_earnings_ledger_statement
  ON public.member_earnings_ledger (statement_id)
  WHERE statement_id IS NOT NULL;

-- ---------------------------------------------------------------------
-- 7. facilitator_statement_lines
-- ---------------------------------------------------------------------
CREATE TABLE public.facilitator_statement_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  statement_id uuid NOT NULL REFERENCES public.facilitator_monthly_statements(id) ON DELETE CASCADE,
  facilitator_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  points integer NOT NULL,
  share_of_points numeric,
  allocated_cents integer NOT NULL DEFAULT 0,
  ledger_id uuid REFERENCES public.member_earnings_ledger(id) ON DELETE SET NULL,
  UNIQUE (statement_id, facilitator_id)
);

GRANT SELECT ON public.facilitator_statement_lines TO authenticated;
GRANT ALL ON public.facilitator_statement_lines TO service_role;
ALTER TABLE public.facilitator_statement_lines ENABLE ROW LEVEL SECURITY;

CREATE POLICY facilitator_statement_lines_select_own_or_staff ON public.facilitator_statement_lines
  FOR SELECT TO authenticated
  USING (facilitator_id = auth.uid() OR public.is_staff(auth.uid()));

CREATE INDEX idx_facilitator_statement_lines_statement ON public.facilitator_statement_lines (statement_id);
CREATE INDEX idx_facilitator_statement_lines_facilitator ON public.facilitator_statement_lines (facilitator_id);

-- Statements SELECT after lines exist (policy subquery references lines).
CREATE POLICY facilitator_monthly_statements_select_staff_or_lined ON public.facilitator_monthly_statements
  FOR SELECT TO authenticated
  USING (
    public.is_staff(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.facilitator_statement_lines fsl
      WHERE fsl.statement_id = facilitator_monthly_statements.id
        AND fsl.facilitator_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------
-- UPDATE event_contributions
-- ---------------------------------------------------------------------
ALTER TABLE public.event_contributions
  ADD COLUMN IF NOT EXISTS rules_version text NOT NULL DEFAULT 'v0';

COMMENT ON COLUMN public.event_contributions.rules_version IS
  'v0 = legacy 10+attendees host formula; v1 months use facilitator_monthly_statements instead.';
COMMENT ON COLUMN public.member_earnings_ledger.statement_id IS
  'Links contribution (and later adjustment) rows to a facilitator_monthly_statements finalize.';
COMMENT ON FUNCTION public.sync_event_contributions() IS
  'Legacy v0 host contribution sync (10 + verified attendees). Prefer rebuild_event_point_actions for v1.';
-- =====================================================================
-- Helper functions
-- =====================================================================

-- ---------------------------------------------------------------------
-- freeze_event_rsvp_at_start — idempotent RSVP-at-start snapshots
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.freeze_event_rsvp_at_start(_event_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_starts_at timestamptz;
  v_inserted integer := 0;
BEGIN
  SELECT starts_at INTO v_starts_at FROM public.events WHERE id = _event_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found';
  END IF;
  IF v_starts_at IS NULL OR v_starts_at > now() THEN
    RETURN 0;
  END IF;

  INSERT INTO public.event_rsvp_start_snapshots (event_id, user_id, active_at_start)
  SELECT
    r.event_id,
    r.user_id,
    (r.status IN ('going', 'awaiting_reconfirmation'))
  FROM public.event_rsvps r
  WHERE r.event_id = _event_id
  ON CONFLICT (event_id, user_id) DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  RETURN v_inserted;
END;
$$;

REVOKE ALL ON FUNCTION public.freeze_event_rsvp_at_start(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.freeze_event_rsvp_at_start(uuid) TO service_role;

-- ---------------------------------------------------------------------
-- rebuild_event_point_actions — derive ledger from signals (host scores 0)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rebuild_event_point_actions(_event_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_host_id uuid;
BEGIN
  SELECT host_id INTO v_host_id FROM public.events WHERE id = _event_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found';
  END IF;

  -- Ensure start snapshots exist once the event has started.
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
    WHERE v_host_id IS NULL OR m.user_id IS DISTINCT FROM v_host_id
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

-- ---------------------------------------------------------------------
-- record_event_share — one share per member per event
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_event_share(_event_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_inserted boolean := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.events WHERE id = _event_id) THEN
    RAISE EXCEPTION 'Event not found';
  END IF;

  INSERT INTO public.event_shares (event_id, user_id)
  VALUES (_event_id, v_uid)
  ON CONFLICT (event_id, user_id) DO NOTHING;

  v_inserted := FOUND;

  IF v_inserted THEN
    PERFORM public.rebuild_event_point_actions(_event_id);
  END IF;

  RETURN v_inserted;
END;
$$;

REVOKE ALL ON FUNCTION public.record_event_share(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_event_share(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------
-- upsert_event_review — member review while Bangkok month window is open
-- ---------------------------------------------------------------------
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
  v_period_month text;
  v_window_closes timestamptz;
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

  v_period_month := to_char(v_ends_at AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM');
  v_window_closes :=
    ((to_date(v_period_month || '-01', 'YYYY-MM-DD') + interval '1 month' + interval '7 days')::timestamp)
    AT TIME ZONE 'Asia/Bangkok';
  IF now() >= v_window_closes THEN
    RAISE EXCEPTION 'The review window for % has closed', v_period_month;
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

-- ---------------------------------------------------------------------
-- upsert_provisional_event_points_statement — Bangkok month provisional
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.upsert_provisional_event_points_statement(
  _period_month text,
  _eligible_revenue_cents integer DEFAULT NULL
)
RETURNS public.facilitator_monthly_statements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_statement public.facilitator_monthly_statements;
  v_existing boolean := false;
  v_lines_locked boolean := false;
  v_revenue integer;
  v_pool integer;
  v_total_points integer;
  v_event_count integer;
  v_event record;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role'
     AND (auth.uid() IS NULL OR NOT public.is_staff(auth.uid())) THEN
    RAISE EXCEPTION 'Only staff or service role can refresh provisional statements';
  END IF;

  IF _period_month IS NULL OR _period_month !~ '^\d{4}-\d{2}$' THEN
    RAISE EXCEPTION 'period_month must be YYYY-MM';
  END IF;

  SELECT * INTO v_statement
  FROM public.facilitator_monthly_statements
  WHERE period_month = _period_month;
  v_existing := FOUND;

  IF v_existing AND v_statement.status = 'finalized' THEN
    RETURN v_statement;
  END IF;

  -- Refresh actions for eligible events ending in this Bangkok month.
  FOR v_event IN
    SELECT e.id
    FROM public.events e
    WHERE e.host_id IS NOT NULL
      AND e.status IN ('published', 'completed')
      AND to_char(coalesce(e.ends_at, e.starts_at) AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM') = _period_month
  LOOP
    PERFORM public.rebuild_event_point_actions(v_event.id);
  END LOOP;

  IF _eligible_revenue_cents IS NOT NULL THEN
    IF _eligible_revenue_cents < 0 THEN
      RAISE EXCEPTION 'eligible_revenue_cents must be non-negative';
    END IF;
    v_revenue := _eligible_revenue_cents;
  ELSIF v_existing THEN
    v_revenue := v_statement.eligible_revenue_cents;
  ELSE
    SELECT coalesce(sum(p.amount_cents), 0)::integer INTO v_revenue
    FROM public.payments p
    WHERE p.status = 'paid'
      AND coalesce(p.metadata ->> 'test', 'false') <> 'true'
      AND to_char(p.created_at AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM') = _period_month;
  END IF;

  v_pool := floor((v_revenue::numeric * 25) / 100)::integer;

  SELECT count(*)::integer INTO v_event_count
  FROM public.events e
  WHERE e.host_id IS NOT NULL
    AND e.status IN ('published', 'completed')
    AND to_char(coalesce(e.ends_at, e.starts_at) AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM') = _period_month;

  SELECT coalesce(sum(epa.points), 0)::integer INTO v_total_points
  FROM public.event_point_actions epa
  JOIN public.events e ON e.id = epa.event_id
  WHERE e.host_id IS NOT NULL
    AND e.status IN ('published', 'completed')
    AND to_char(coalesce(e.ends_at, e.starts_at) AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM') = _period_month;

  IF v_existing THEN
    UPDATE public.facilitator_monthly_statements
    SET eligible_revenue_cents = v_revenue,
        facilitator_pool_cents = v_pool,
        total_event_points = v_total_points,
        eligible_event_count = v_event_count,
        undistributed_cents = CASE WHEN v_total_points = 0 THEN v_pool ELSE 0 END,
        rules_version = 'v1',
        status = 'provisional',
        updated_at = now()
    WHERE id = v_statement.id
    RETURNING * INTO v_statement;
  ELSE
    INSERT INTO public.facilitator_monthly_statements (
      period_month,
      eligible_revenue_cents,
      facilitator_pool_cents,
      total_event_points,
      undistributed_cents,
      eligible_event_count,
      status,
      rules_version
    ) VALUES (
      _period_month,
      v_revenue,
      v_pool,
      v_total_points,
      CASE WHEN v_total_points = 0 THEN v_pool ELSE 0 END,
      v_event_count,
      'provisional',
      'v1'
    )
    RETURNING * INTO v_statement;
  END IF;

  -- Preserve lines already linked to ledger rows (finalize retry safety).
  SELECT EXISTS (
    SELECT 1 FROM public.facilitator_statement_lines
    WHERE statement_id = v_statement.id AND ledger_id IS NOT NULL
  ) INTO v_lines_locked;

  IF NOT v_lines_locked THEN
    DELETE FROM public.facilitator_statement_lines WHERE statement_id = v_statement.id;

    IF v_total_points > 0 AND v_pool > 0 THEN
      WITH facilitator_points AS (
        SELECT
          e.host_id AS facilitator_id,
          sum(epa.points)::integer AS points
        FROM public.event_point_actions epa
        JOIN public.events e ON e.id = epa.event_id
        WHERE e.host_id IS NOT NULL
          AND e.status IN ('published', 'completed')
          AND to_char(coalesce(e.ends_at, e.starts_at) AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM') = _period_month
        GROUP BY e.host_id
        HAVING sum(epa.points) > 0
      ),
      floored AS (
        SELECT
          fp.facilitator_id,
          fp.points,
          (fp.points::numeric / v_total_points) AS share_of_points,
          floor((v_pool::numeric * fp.points) / v_total_points)::integer AS floor_cents,
          ((v_pool::numeric * fp.points) / v_total_points)
            - floor((v_pool::numeric * fp.points) / v_total_points) AS remainder
        FROM facilitator_points fp
      ),
      leftover AS (
        SELECT v_pool - coalesce(sum(floor_cents), 0) AS cents FROM floored
      ),
      ranked AS (
        SELECT
          f.*,
          row_number() OVER (ORDER BY f.remainder DESC, f.facilitator_id ASC) AS rn,
          l.cents AS leftover_cents
        FROM floored f
        CROSS JOIN leftover l
      )
      INSERT INTO public.facilitator_statement_lines (
        statement_id, facilitator_id, points, share_of_points, allocated_cents
      )
      SELECT
        v_statement.id,
        r.facilitator_id,
        r.points,
        r.share_of_points,
        r.floor_cents + CASE WHEN r.rn <= r.leftover_cents THEN 1 ELSE 0 END
      FROM ranked r;
    END IF;
  END IF;

  SELECT * INTO v_statement
  FROM public.facilitator_monthly_statements
  WHERE id = v_statement.id;

  RETURN v_statement;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_provisional_event_points_statement(text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_provisional_event_points_statement(text, integer) TO authenticated, service_role;

-- ---------------------------------------------------------------------
-- finalize_event_points_statement — after review window; write ledger once
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.finalize_event_points_statement(_period_month text)
RETURNS public.facilitator_monthly_statements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_statement public.facilitator_monthly_statements;
  v_window_closes timestamptz;
  v_line public.facilitator_statement_lines;
  v_ledger_id uuid;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role'
     AND (auth.uid() IS NULL OR NOT public.is_staff(auth.uid())) THEN
    RAISE EXCEPTION 'Only staff or service role can finalize statements';
  END IF;

  IF _period_month IS NULL OR _period_month !~ '^\d{4}-\d{2}$' THEN
    RAISE EXCEPTION 'period_month must be YYYY-MM';
  END IF;

  v_window_closes :=
    ((to_date(_period_month || '-01', 'YYYY-MM-DD') + interval '1 month' + interval '7 days')::timestamp)
    AT TIME ZONE 'Asia/Bangkok';
  IF now() < v_window_closes THEN
    RAISE EXCEPTION 'Review window for % is still open until %', _period_month, v_window_closes;
  END IF;

  SELECT * INTO v_statement
  FROM public.facilitator_monthly_statements
  WHERE period_month = _period_month;

  IF FOUND AND v_statement.status = 'finalized' THEN
    RETURN v_statement;
  END IF;

  v_statement := public.upsert_provisional_event_points_statement(_period_month, NULL);

  IF v_statement.status = 'finalized' THEN
    RETURN v_statement;
  END IF;

  FOR v_line IN
    SELECT * FROM public.facilitator_statement_lines
    WHERE statement_id = v_statement.id
      AND allocated_cents > 0
      AND ledger_id IS NULL
    ORDER BY facilitator_id
  LOOP
    INSERT INTO public.member_earnings_ledger (
      user_id,
      kind,
      amount_cents,
      status,
      period_month,
      reference_code,
      description,
      related_id,
      statement_id,
      reason
    ) VALUES (
      v_line.facilitator_id,
      'contribution',
      v_line.allocated_cents,
      'approved',
      _period_month,
      'EP-' || upper(substr(v_line.id::text, 1, 8)),
      v_line.points || ' event points at the ' || _period_month || ' facilitator pool rate (v1)',
      v_line.id,
      v_statement.id,
      'event_points_v1_finalize'
    )
    ON CONFLICT (kind, related_id) WHERE related_id IS NOT NULL DO NOTHING
    RETURNING id INTO v_ledger_id;

    IF v_ledger_id IS NULL THEN
      SELECT id INTO v_ledger_id
      FROM public.member_earnings_ledger
      WHERE kind = 'contribution' AND related_id = v_line.id;
    END IF;

    IF v_ledger_id IS NOT NULL THEN
      UPDATE public.facilitator_statement_lines
      SET ledger_id = v_ledger_id
      WHERE id = v_line.id AND ledger_id IS NULL;
    END IF;

    v_ledger_id := NULL;
  END LOOP;

  UPDATE public.facilitator_monthly_statements
  SET status = 'finalized',
      finalized_at = coalesce(finalized_at, now()),
      rules_version = 'v1',
      updated_at = now()
  WHERE id = v_statement.id
  RETURNING * INTO v_statement;

  RETURN v_statement;
END;
$$;

REVOKE ALL ON FUNCTION public.finalize_event_points_statement(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finalize_event_points_statement(text) TO authenticated, service_role;

-- ---------------------------------------------------------------------
-- Dual-write safety: skip legacy conversion once a v1 statement exists
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.run_monthly_contribution_conversion(p_period_month text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pool_cents numeric;
  v_total_points integer;
BEGIN
  -- v1 cutover: do not double-pay months that already have event-points statements.
  IF EXISTS (
    SELECT 1
    FROM public.facilitator_monthly_statements s
    WHERE s.period_month = p_period_month
      AND (s.rules_version = 'v1' OR s.status = 'finalized')
  ) THEN
    RETURN;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.member_earnings_ledger
    WHERE kind = 'contribution' AND period_month = p_period_month
  ) THEN
    RETURN; -- already converted
  END IF;

  SELECT coalesce(sum(amount_cents), 0) * 0.25 INTO v_pool_cents
  FROM public.payments
  WHERE status = 'paid'
    AND coalesce(metadata ->> 'test', 'false') <> 'true'
    AND to_char(created_at, 'YYYY-MM') = p_period_month;

  SELECT coalesce(sum(ec.total_points), 0) INTO v_total_points
  FROM public.event_contributions ec
  JOIN public.events e ON e.id = ec.event_id
  WHERE ec.status = 'pending' AND to_char(e.starts_at, 'YYYY-MM') = p_period_month;

  IF v_total_points = 0 OR v_pool_cents <= 0 THEN
    RETURN;
  END IF;

  INSERT INTO public.member_earnings_ledger (
    user_id, kind, amount_cents, status, period_month, reference_code, description, related_id
  )
  SELECT
    ec.host_id,
    'contribution',
    round(v_pool_cents * ec.total_points / v_total_points)::integer,
    'approved',
    p_period_month,
    'CR-' || upper(substr(ec.id::text, 1, 8)),
    ec.total_points || ' contribution points converted at the ' || p_period_month || ' contributor pool rate',
    ec.id
  FROM public.event_contributions ec
  JOIN public.events e ON e.id = ec.event_id
  WHERE ec.status = 'pending' AND to_char(e.starts_at, 'YYYY-MM') = p_period_month;

  UPDATE public.event_contributions ec
  SET status = 'converted',
      converted_amount_cents = round(v_pool_cents * ec.total_points / v_total_points)::integer
  FROM public.events e
  WHERE e.id = ec.event_id
    AND ec.status = 'pending'
    AND to_char(e.starts_at, 'YYYY-MM') = p_period_month;
END;
$$;

REVOKE ALL ON FUNCTION public.run_monthly_contribution_conversion(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.run_monthly_contribution_conversion(text) TO authenticated, service_role;
