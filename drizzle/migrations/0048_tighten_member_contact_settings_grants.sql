REVOKE ALL ON public.member_contact_settings FROM anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON public.member_contact_settings FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.member_contact_settings TO authenticated;
GRANT ALL ON public.member_contact_settings TO service_role;