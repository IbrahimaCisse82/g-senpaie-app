-- Secteur d'activité et convention collective choisis par l'entreprise (onboarding / fiche entreprise)
ALTER TABLE public.entreprises ADD COLUMN IF NOT EXISTS secteur_activite text NOT NULL DEFAULT '';
ALTER TABLE public.entreprises ADD COLUMN IF NOT EXISTS convention_collective text NOT NULL DEFAULT '';
