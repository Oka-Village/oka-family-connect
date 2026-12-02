ALTER TABLE public.events ADD COLUMN IF NOT EXISTS photo_owner_id uuid;
ALTER TABLE public.houses ADD COLUMN IF NOT EXISTS photo_owners jsonb NOT NULL DEFAULT '{}'::jsonb;

UPDATE public.events e SET photo_owner_id = o.owner_id::uuid FROM storage.objects o
WHERE o.bucket_id='avatars' AND o.name=e.photo_url AND o.owner_id ~ '^[0-9a-fA-F-]{36}$'
AND split_part(o.name,'/',1)=o.owner_id AND split_part(o.name,'/',2)='events'
AND o.name NOT LIKE '%/originals/%'
AND (o.owner_id IN (e.host_id::text,e.created_by::text) OR public.is_staff(o.owner_id::uuid));
UPDATE public.houses h SET photo_owners = coalesce((SELECT jsonb_object_agg(o.name,o.owner_id)
FROM storage.objects o WHERE o.bucket_id='avatars' AND o.name=ANY(h.photos)
AND o.owner_id=h.owner_id::text AND split_part(o.name,'/',1)=o.owner_id
AND split_part(o.name,'/',2)='houses' AND o.name NOT LIKE '%/originals/%'), '{}'::jsonb);

CREATE OR REPLACE FUNCTION public.caller_is_not_suspended() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT auth.uid() IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.member_suspensions WHERE user_id=auth.uid());
$$;
REVOKE ALL ON FUNCTION public.caller_is_not_suspended() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.caller_is_not_suspended() TO authenticated,service_role;
CREATE POLICY events_active_caller_update ON public.events AS RESTRICTIVE FOR UPDATE TO authenticated
USING ((SELECT public.caller_is_not_suspended())) WITH CHECK ((SELECT public.caller_is_not_suspended()));

CREATE OR REPLACE FUNCTION public.listing_photo_ownership_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE path text; upload_owner text; owners jsonb := '{}'::jsonb; caller uuid := auth.uid();
BEGIN
IF TG_TABLE_NAME='events' THEN
  IF TG_OP='UPDATE' AND NEW.photo_url IS NOT DISTINCT FROM OLD.photo_url THEN
    NEW.photo_owner_id := OLD.photo_owner_id; RETURN NEW;
  END IF;
  NEW.photo_owner_id := NULL;
  IF NEW.photo_url IS NULL OR NEW.photo_url LIKE 'https://%' THEN RETURN NEW; END IF;
  path := NEW.photo_url;
  SELECT o.owner_id INTO upload_owner FROM storage.objects o WHERE o.bucket_id='avatars' AND o.name=path;
  IF upload_owner IS NULL OR split_part(path,'/',1)<>upload_owner OR split_part(path,'/',2)<>'events'
    OR path LIKE '%/originals/%' OR path LIKE '%..%' OR path LIKE '%\%'
    OR NOT (upload_owner IN (NEW.host_id::text,NEW.created_by::text)
      OR (upload_owner=caller::text AND public.is_staff(caller))) THEN
    RAISE EXCEPTION 'Choose an event photo uploaded by an authorized editor.' USING ERRCODE='42501';
  END IF;
  NEW.photo_owner_id := upload_owner::uuid;
ELSE
  IF TG_OP='UPDATE' AND NEW.photos IS NOT DISTINCT FROM OLD.photos THEN
    NEW.photo_owners := OLD.photo_owners; RETURN NEW;
  END IF;
  FOREACH path IN ARRAY NEW.photos LOOP
    IF path LIKE 'https://%' THEN CONTINUE; END IF;
    IF TG_OP='UPDATE' AND path=ANY(OLD.photos) AND OLD.photo_owners ? path THEN
      owners := owners || jsonb_build_object(path,OLD.photo_owners->>path); CONTINUE;
    END IF;
    SELECT o.owner_id INTO upload_owner FROM storage.objects o WHERE o.bucket_id='avatars' AND o.name=path;
    IF upload_owner IS NULL OR split_part(path,'/',1)<>upload_owner OR split_part(path,'/',2)<>'houses'
      OR path LIKE '%/originals/%' OR path LIKE '%..%' OR path LIKE '%\%'
      OR NOT (upload_owner=NEW.owner_id::text OR (upload_owner=caller::text AND public.is_staff(caller))) THEN
      RAISE EXCEPTION 'Choose a home photo uploaded by an authorized editor.' USING ERRCODE='42501';
    END IF;
    owners := owners || jsonb_build_object(path,upload_owner);
  END LOOP;
  NEW.photo_owners := owners;
END IF;
RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.listing_photo_ownership_guard() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER events_photo_ownership BEFORE INSERT OR UPDATE ON public.events FOR EACH ROW EXECUTE FUNCTION public.listing_photo_ownership_guard();
CREATE TRIGGER houses_photo_ownership BEFORE INSERT OR UPDATE ON public.houses FOR EACH ROW EXECUTE FUNCTION public.listing_photo_ownership_guard();

CREATE OR REPLACE FUNCTION public.can_read_public_event_image(_name text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT _name NOT LIKE '%/originals/%' AND _name NOT LIKE '%..%' AND EXISTS (
SELECT 1 FROM storage.objects o WHERE o.bucket_id='avatars' AND o.name=_name
AND split_part(_name,'/',1)=o.owner_id AND (
  EXISTS (SELECT 1 FROM public.events e WHERE e.status='published' AND e.photo_url=_name
    AND e.photo_owner_id::text=o.owner_id AND split_part(_name,'/',2)='events')
  OR EXISTS (SELECT 1 FROM public.events e JOIN public.profiles p ON p.id=e.host_id
    WHERE e.status='published' AND p.photo_url=_name AND p.id::text=o.owner_id)
));
$$;

CREATE OR REPLACE FUNCTION public.authorized_public_avatar_paths(_paths text[]) RETURNS text[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT coalesce(array_agg(o.name),'{}'::text[]) FROM storage.objects o
WHERE o.bucket_id='avatars' AND o.name=ANY(_paths) AND split_part(o.name,'/',1)=o.owner_id
AND o.name NOT LIKE '%/originals/%' AND o.name NOT LIKE '%..%' AND (
  public.can_read_public_event_image(o.name)
  OR EXISTS (SELECT 1 FROM public.houses h WHERE h.status='published' AND o.name=ANY(h.photos)
    AND h.photo_owners->>o.name=o.owner_id AND split_part(o.name,'/',2)='houses')
  OR EXISTS (SELECT 1 FROM public.houses h JOIN public.profiles p ON p.id=h.owner_id
    WHERE h.status='published' AND p.photo_url=o.name AND p.id::text=o.owner_id)
);
$$;
REVOKE ALL ON FUNCTION public.authorized_public_avatar_paths(text[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.authorized_public_avatar_paths(text[]) TO service_role;

CREATE OR REPLACE FUNCTION public.has_trial_access(_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT _user_id IS NOT NULL
AND (auth.role()='service_role' OR _user_id=auth.uid()
 OR (public.is_staff(auth.uid()) AND public.caller_is_not_suspended()))
AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=_user_id AND (
(p.trial_ends_at IS NOT NULL AND now()<p.trial_ends_at)
OR (p.trial_ends_at IS NULL AND p.trial_started_at IS NOT NULL
AND now()<greatest(p.trial_started_at,timestamptz '2026-12-01 00:00:00+00')+interval '7 days')));
$$;
REVOKE ALL ON FUNCTION public.has_trial_access(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.has_trial_access(uuid) TO authenticated,service_role;