REVOKE EXECUTE ON FUNCTION public.confirm_pod_enrollment(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.hold_pod_enrollment(uuid, jsonb) FROM anon;
REVOKE ALL ON public.pods FROM anon;
REVOKE ALL ON public.pod_enrollments FROM anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON public.pods FROM authenticated;
REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON public.pod_enrollments FROM authenticated;