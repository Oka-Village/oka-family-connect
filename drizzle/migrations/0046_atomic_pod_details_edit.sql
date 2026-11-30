CREATE OR REPLACE FUNCTION public.update_pod_details(_pod_id uuid, _title text, _description text, _timezone text, _meet_url text, _encounters jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE p public.pods; enc jsonb; n integer; session_no smallint;
BEGIN
 SELECT * INTO p FROM public.pods WHERE id = _pod_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Pod not found'; END IF;
 IF auth.uid() IS NULL OR NOT (p.host_id = auth.uid() OR public.has_role(auth.uid(), 'admin')) THEN RAISE EXCEPTION 'Only the pod host or an admin can edit this pod'; END IF;
 IF length(trim(_title)) NOT BETWEEN 1 AND 120 OR coalesce(length(_description),0) > 4000 THEN RAISE EXCEPTION 'Invalid pod details'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = _timezone) THEN RAISE EXCEPTION 'Invalid time zone'; END IF;
 IF _meet_url IS NOT NULL AND _meet_url !~ '^https?://[^[:space:]]+$' THEN RAISE EXCEPTION 'Invalid meeting link'; END IF;
 IF jsonb_typeof(_encounters) IS DISTINCT FROM 'array' OR jsonb_array_length(_encounters) <> 3 THEN RAISE EXCEPTION 'Exactly three encounters are required'; END IF;
 PERFORM id FROM public.events WHERE pod_id = p.id FOR UPDATE;
 SELECT count(*) INTO n FROM public.events WHERE pod_id = p.id;
 IF n <> 3 OR (SELECT count(DISTINCT value->>'id') FROM jsonb_array_elements(_encounters)) <> 3 THEN RAISE EXCEPTION 'The pod must have three distinct encounters'; END IF;
 FOR enc IN SELECT value FROM jsonb_array_elements(_encounters) LOOP
   SELECT session_index INTO session_no FROM public.events WHERE id = (enc->>'id')::uuid AND pod_id = p.id;
   IF NOT FOUND OR session_no IS NULL THEN RAISE EXCEPTION 'Encounter does not belong to this pod'; END IF;
   IF length(trim(enc->>'topic')) NOT BETWEEN 1 AND 80 OR enc->>'startsAt' IS NULL THEN RAISE EXCEPTION 'Invalid encounter'; END IF;
   IF enc->>'endsAt' IS NOT NULL AND (enc->>'endsAt')::timestamptz <= (enc->>'startsAt')::timestamptz THEN RAISE EXCEPTION 'End time must be after start time'; END IF;
   UPDATE public.events SET title = trim(_title) || ' · Encounter ' || session_no || ': ' || trim(enc->>'topic'), description = _description, timezone = _timezone, starts_at = (enc->>'startsAt')::timestamptz, ends_at = (enc->>'endsAt')::timestamptz, updated_at = now() WHERE id = (enc->>'id')::uuid AND pod_id = p.id;
   GET DIAGNOSTICS n = ROW_COUNT;
   IF n <> 1 THEN RAISE EXCEPTION 'Encounter could not be saved'; END IF;
 END LOOP;
 UPDATE public.pods SET title = trim(_title), description = _description, timezone = _timezone, meet_url = _meet_url, updated_at = now() WHERE id = p.id;
 GET DIAGNOSTICS n = ROW_COUNT;
 IF n <> 1 THEN RAISE EXCEPTION 'Pod could not be saved'; END IF;
 RETURN p.id;
END; $$;
REVOKE ALL ON FUNCTION public.update_pod_details(uuid,text,text,text,text,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_pod_details(uuid,text,text,text,text,jsonb) TO authenticated;