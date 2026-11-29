ALTER TABLE public.profiles ADD COLUMN contact text;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_contact_length CHECK (contact IS NULL OR char_length(contact) <= 200);
COMMENT ON COLUMN public.profiles.contact IS 'Optional contact information provided during onboarding; existing profile access rules apply.';