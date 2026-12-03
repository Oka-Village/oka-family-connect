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
    OR path LIKE '%/originals/%' OR path LIKE '%..%' OR position(chr(92) in path)>0 OR position('%' in path)>0
    OR NOT coalesce((upload_owner IN (NEW.host_id::text,NEW.created_by::text)
      OR (upload_owner=caller::text AND public.is_staff(caller))),false) THEN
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
      OR path LIKE '%/originals/%' OR path LIKE '%..%' OR position(chr(92) in path)>0 OR position('%' in path)>0
      OR NOT coalesce((upload_owner=NEW.owner_id::text OR (upload_owner=caller::text AND public.is_staff(caller))),false) THEN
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