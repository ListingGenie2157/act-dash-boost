-- The quick diagnostic (form ONB) samples all four sections and saves a summary row with
-- section = 'Mixed' (plus one row per section). The check constraint only allowed the four
-- section names, so finish-diagnostic failed with a 500 and no student could finish it.
-- Readers (dashboard, analytics, study plan) already filter to the four sections.
ALTER TABLE public.diagnostics DROP CONSTRAINT IF EXISTS diagnostics_section_check;
ALTER TABLE public.diagnostics
  ADD CONSTRAINT diagnostics_section_check
  CHECK (section = ANY (ARRAY['English'::text, 'Math'::text, 'Reading'::text, 'Science'::text, 'Mixed'::text]));
