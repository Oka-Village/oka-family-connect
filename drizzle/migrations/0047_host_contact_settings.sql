CREATE TABLE public.member_contact_settings (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  phone_digits text CHECK (phone_digits IS NULL OR phone_digits ~ '^[1-9][0-9]{7,14}$'),
  contact_opt_in boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT member_contact_opt_in_needs_phone CHECK (NOT contact_opt_in OR phone_digits IS NOT NULL)
);
COMMENT ON TABLE public.member_contact_settings IS 'Private host phone (digits incl. country code) and WhatsApp/iMessage contact opt-in; owner-only, served to others only via host_contact_info().';
GRANT SELECT, INSERT, UPDATE, DELETE ON public.member_contact_settings TO authenticated;
GRANT ALL ON public.member_contact_settings TO service_role;
ALTER TABLE public.member_contact_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY contact_settings_select_own ON public.member_contact_settings FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY contact_settings_insert_own ON public.member_contact_settings FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY contact_settings_update_own ON public.member_contact_settings FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY contact_settings_delete_own ON public.member_contact_settings FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
CREATE TRIGGER member_contact_settings_updated_at BEFORE UPDATE ON public.member_contact_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.host_contact_info(_host_id uuid)
RETURNS TABLE(first_name text, phone_digits text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT split_part(coalesce(nullif(trim(p.display_name), ''), 'there'), ' ', 1), c.phone_digits
  FROM public.member_contact_settings c
  JOIN public.profiles p ON p.id = c.user_id
  WHERE c.user_id = _host_id
    AND auth.uid() IS NOT NULL
    AND auth.uid() <> _host_id
    AND public.is_full_member()
    AND c.contact_opt_in
    AND c.phone_digits IS NOT NULL;
$$;
REVOKE EXECUTE ON FUNCTION public.host_contact_info(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.host_contact_info(uuid) TO authenticated, service_role;