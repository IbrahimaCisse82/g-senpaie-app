-- Données nécessaires aux contrats de travail (CDI, CDD, stage), saisies dans l'application :
-- le contrat téléchargé est complet et prêt à être signé, sans ressaisie.
-- Colonnes facultatives avec valeur par défaut : aucune donnée ni calcul existant n'est modifié.

ALTER TABLE public.entreprises
  ADD COLUMN IF NOT EXISTS forme_juridique text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS capital text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS representant_nom text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS representant_qualite text NOT NULL DEFAULT 'Directeur Général';

ALTER TABLE public.employees
  ADD COLUMN IF NOT EXISTS numero_cni text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS filiation_pere text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS filiation_mere text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS residence text NOT NULL DEFAULT '';

ALTER TABLE public.contrats
  ADD COLUMN IF NOT EXISTS motif text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS diplome text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS mission text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS teletravail boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS horaires text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS lieu_signature text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS date_signature date,
  ADD COLUMN IF NOT EXISTS genere_le timestamptz;
