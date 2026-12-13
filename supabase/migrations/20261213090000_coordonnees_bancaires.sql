-- Coordonnées bancaires du salarié, pour le fichier de virements des salaires.
-- Lisibles par les mêmes rôles que la fiche (policies existantes) ; toute modification est tracée par le journal d'audit.
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS mode_paiement text NOT NULL DEFAULT 'virement';
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS banque text;
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS rib text;
ALTER TABLE public.employees DROP CONSTRAINT IF EXISTS employees_mode_paiement_check;
ALTER TABLE public.employees ADD CONSTRAINT employees_mode_paiement_check CHECK (mode_paiement IN ('virement','especes','cheque'));
