-- Catalogue officiel des conventions collectives, géré uniquement par les administrateurs de la plateforme (Backoffice).
-- Les entreprises peuvent choisir de le suivre (payroll_params.suivre_conventions_officielles) ; sinon rien ne change pour elles.
-- La synchronisation ajoute et met à jour (minima, libellés) mais ne supprime jamais rien chez le client.

CREATE TABLE IF NOT EXISTS public.conventions_officielles (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  data jsonb NOT NULL DEFAULT '[]'::jsonb,
  reference text NOT NULL DEFAULT '',
  date_effet date,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);
ALTER TABLE public.conventions_officielles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Conventions officielles lisibles" ON public.conventions_officielles;
DROP POLICY IF EXISTS "Conventions officielles écrites par la plateforme" ON public.conventions_officielles;
CREATE POLICY "Conventions officielles lisibles" ON public.conventions_officielles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Conventions officielles écrites par la plateforme" ON public.conventions_officielles FOR ALL TO authenticated
  USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
REVOKE ALL ON public.conventions_officielles FROM anon;

CREATE OR REPLACE FUNCTION public.conventions_officielles_stamp() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at := now(); NEW.updated_by := auth.uid(); RETURN NEW; END $$;
DROP TRIGGER IF EXISTS conventions_officielles_stamp ON public.conventions_officielles;
CREATE TRIGGER conventions_officielles_stamp BEFORE INSERT OR UPDATE ON public.conventions_officielles FOR EACH ROW EXECUTE FUNCTION public.conventions_officielles_stamp();

-- Chaque publication est journalisée automatiquement (non contournable depuis l'application)
CREATE OR REPLACE FUNCTION public.conventions_officielles_trace() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.backoffice_log('conventions_publiees', 'conventions_officielles',
    jsonb_build_object('reference', NEW.reference, 'date_effet', NEW.date_effet, 'nb_conventions', jsonb_array_length(NEW.data)));
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS conventions_officielles_trace ON public.conventions_officielles;
CREATE TRIGGER conventions_officielles_trace AFTER INSERT OR UPDATE ON public.conventions_officielles FOR EACH ROW EXECUTE FUNCTION public.conventions_officielles_trace();

-- Choix de chaque entreprise (défaut : non, donc aucun changement pour l'existant)
ALTER TABLE public.payroll_params ADD COLUMN IF NOT EXISTS suivre_conventions_officielles boolean NOT NULL DEFAULT false;

-- Nombre d'entreprises qui suivent le catalogue (réservé aux administrateurs plateforme)
CREATE OR REPLACE FUNCTION public.backoffice_apercu_conventions()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'Accès refusé' USING ERRCODE = '42501'; END IF;
  RETURN jsonb_build_object(
    'entreprises', (SELECT count(*) FROM public.entreprises),
    'suivent_conventions_officielles', (SELECT count(*) FROM public.payroll_params WHERE suivre_conventions_officielles)
  );
END $$;
REVOKE ALL ON FUNCTION public.backoffice_apercu_conventions() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.backoffice_apercu_conventions() TO authenticated;
