-- Allow admin Approve & Grant to mark facilitator applications as approved.
ALTER TABLE public.facilitator_applications DROP CONSTRAINT IF EXISTS facilitator_applications_status_check;
ALTER TABLE public.facilitator_applications ADD CONSTRAINT facilitator_applications_status_check
  CHECK (status IN ('new','reviewed','archived','approved'));
