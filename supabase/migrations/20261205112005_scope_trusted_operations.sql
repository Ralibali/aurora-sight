-- Existing reports remain readable only when every related row belongs to the same organization.
-- NOT VALID preserves historical rows for review and enforces all new or changed references.
ALTER TABLE public.brands ADD CONSTRAINT brands_org_identity UNIQUE (org_id, id);
ALTER TABLE public.audit_runs ADD CONSTRAINT runs_org_brand_identity UNIQUE (org_id, brand_id, id);
ALTER TABLE public.reports
  ADD CONSTRAINT reports_brand_in_org FOREIGN KEY (org_id, brand_id)
  REFERENCES public.brands (org_id, id) ON DELETE CASCADE NOT VALID,
  ADD CONSTRAINT reports_run_in_brand FOREIGN KEY (org_id, brand_id, run_id)
  REFERENCES public.audit_runs (org_id, brand_id, id) ON DELETE SET NULL (run_id) NOT VALID;
