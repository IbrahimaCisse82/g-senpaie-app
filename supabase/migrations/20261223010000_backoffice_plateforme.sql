-- Backoffice plateforme : taux légaux centralisés, gérés uniquement par les administrateurs de la plateforme.
-- Les entreprises peuvent choisir de les suivre (payroll_params.suivre_taux_officiels) ; sinon rien ne change pour elles.

-- 1. Administrateurs de la plateforme (ajoutés uniquement par SQL : aucune politique d'écriture)
CREATE TABLE IF NOT EXISTS public.platform_admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Platform admin lit sa ligne" ON public.platform_admins;
CREATE POLICY "Platform admin lit sa ligne" ON public.platform_admins FOR SELECT TO authenticated USING (user_id = auth.uid());
REVOKE INSERT, UPDATE, DELETE ON public.platform_admins FROM anon, authenticated;
REVOKE ALL ON public.platform_admins FROM anon;

CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.platform_admins WHERE user_id = auth.uid());
$$;
REVOKE ALL ON FUNCTION public.is_platform_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO authenticated;

-- 2. Taux officiels (une seule ligne)
CREATE TABLE IF NOT EXISTS public.taux_officiels (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  params jsonb NOT NULL DEFAULT '{}'::jsonb,
  reference text NOT NULL DEFAULT '',
  date_effet date,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);
ALTER TABLE public.taux_officiels ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Taux officiels lisibles" ON public.taux_officiels;
DROP POLICY IF EXISTS "Taux officiels écrits par la plateforme" ON public.taux_officiels;
CREATE POLICY "Taux officiels lisibles" ON public.taux_officiels FOR SELECT TO authenticated USING (true);
CREATE POLICY "Taux officiels écrits par la plateforme" ON public.taux_officiels FOR ALL TO authenticated
  USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
REVOKE ALL ON public.taux_officiels FROM anon;

CREATE OR REPLACE FUNCTION public.taux_officiels_stamp() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at := now(); NEW.updated_by := auth.uid(); RETURN NEW; END $$;
DROP TRIGGER IF EXISTS taux_officiels_stamp ON public.taux_officiels;
CREATE TRIGGER taux_officiels_stamp BEFORE INSERT OR UPDATE ON public.taux_officiels FOR EACH ROW EXECUTE FUNCTION public.taux_officiels_stamp();

-- 3. Choix de chaque entreprise (défaut : non, donc aucun changement pour l'existant)
ALTER TABLE public.payroll_params ADD COLUMN IF NOT EXISTS suivre_taux_officiels boolean NOT NULL DEFAULT false;

-- 4. Aperçu pour le backoffice (réservé aux administrateurs plateforme)
CREATE OR REPLACE FUNCTION public.backoffice_apercu()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'Accès refusé' USING ERRCODE = '42501'; END IF;
  RETURN jsonb_build_object(
    'entreprises', (SELECT count(*) FROM public.entreprises),
    'suivent_taux_officiels', (SELECT count(*) FROM public.payroll_params WHERE suivre_taux_officiels)
  );
END $$;
REVOKE ALL ON FUNCTION public.backoffice_apercu() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.backoffice_apercu() TO authenticated;
