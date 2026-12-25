-- Backoffice v2 : journal des actions plateforme, historique des taux, liste des entreprises, gestion des utilisateurs.
-- Tout est réservé aux administrateurs plateforme (is_platform_admin) ; aucune écriture directe depuis l'application.

CREATE TABLE IF NOT EXISTS public.backoffice_audit (
  id bigserial PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  admin_id uuid,
  admin_email text,
  action text NOT NULL,
  cible text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb
);
ALTER TABLE public.backoffice_audit ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Audit backoffice lisible par la plateforme" ON public.backoffice_audit;
CREATE POLICY "Audit backoffice lisible par la plateforme" ON public.backoffice_audit FOR SELECT TO authenticated USING (public.is_platform_admin());
REVOKE INSERT, UPDATE, DELETE ON public.backoffice_audit FROM anon, authenticated;
REVOKE ALL ON public.backoffice_audit FROM anon;

CREATE TABLE IF NOT EXISTS public.taux_officiels_historique (
  id bigserial PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  admin_email text,
  params jsonb NOT NULL,
  reference text NOT NULL DEFAULT '',
  date_effet date
);
ALTER TABLE public.taux_officiels_historique ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Historique taux lisible par la plateforme" ON public.taux_officiels_historique;
CREATE POLICY "Historique taux lisible par la plateforme" ON public.taux_officiels_historique FOR SELECT TO authenticated USING (public.is_platform_admin());
REVOKE INSERT, UPDATE, DELETE ON public.taux_officiels_historique FROM anon, authenticated;
REVOKE ALL ON public.taux_officiels_historique FROM anon;

CREATE OR REPLACE FUNCTION public.backoffice_log(_action text, _cible text, _details jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.backoffice_audit (admin_id, admin_email, action, cible, details)
  VALUES (auth.uid(), (SELECT email FROM auth.users WHERE id = auth.uid()), _action, _cible, COALESCE(_details, '{}'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.backoffice_log(text, text, jsonb) FROM PUBLIC, anon, authenticated;

-- Chaque publication de taux est historisée et journalisée automatiquement (non contournable depuis l'application)
CREATE OR REPLACE FUNCTION public.taux_officiels_trace() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.taux_officiels_historique (admin_email, params, reference, date_effet)
  VALUES ((SELECT email FROM auth.users WHERE id = auth.uid()), NEW.params, NEW.reference, NEW.date_effet);
  PERFORM public.backoffice_log('taux_publies', 'taux_officiels', jsonb_build_object('reference', NEW.reference, 'date_effet', NEW.date_effet, 'cles', (SELECT COALESCE(jsonb_agg(k), '[]'::jsonb) FROM jsonb_object_keys(NEW.params) k)));
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS taux_officiels_trace ON public.taux_officiels;
CREATE TRIGGER taux_officiels_trace AFTER INSERT OR UPDATE ON public.taux_officiels FOR EACH ROW EXECUTE FUNCTION public.taux_officiels_trace();

-- Liste des entreprises clientes
CREATE OR REPLACE FUNCTION public.backoffice_entreprises()
RETURNS TABLE (id uuid, nom text, created_at timestamptz, proprietaire text, nb_salaries bigint, nb_membres bigint, nb_bulletins bigint, derniere_activite timestamptz, suit_taux_officiels boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'Accès refusé' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
  SELECT e.id, e.nom, e.created_at,
         (SELECT u.email::text FROM auth.users u WHERE u.id = e.user_id),
         (SELECT count(*) FROM public.employees x WHERE x.entreprise_id = e.id),
         (SELECT count(*) FROM public.entreprise_members m WHERE m.entreprise_id = e.id),
         (SELECT count(*) FROM public.bulletins_mois b WHERE b.entreprise_id = e.id),
         (SELECT max(a.created_at) FROM public.audit_log a WHERE a.entreprise_id = e.id),
         COALESCE((SELECT p.suivre_taux_officiels FROM public.payroll_params p WHERE p.entreprise_id = e.id LIMIT 1), false)
  FROM public.entreprises e ORDER BY e.created_at DESC;
END $$;
REVOKE ALL ON FUNCTION public.backoffice_entreprises() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.backoffice_entreprises() TO authenticated;

-- Recherche d'utilisateurs (50 max)
CREATE OR REPLACE FUNCTION public.backoffice_utilisateurs(_q text DEFAULT '')
RETURNS TABLE (id uuid, email text, created_at timestamptz, derniere_connexion timestamptz, nb_entreprises bigint, admin_plateforme boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'Accès refusé' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
  SELECT u.id, u.email::text, u.created_at, u.last_sign_in_at,
         (SELECT count(*) FROM public.entreprise_members m WHERE m.user_id = u.id),
         EXISTS (SELECT 1 FROM public.platform_admins a WHERE a.user_id = u.id)
  FROM auth.users u
  WHERE COALESCE(_q, '') = '' OR u.email ILIKE '%' || _q || '%'
  ORDER BY u.created_at DESC LIMIT 50;
END $$;
REVOKE ALL ON FUNCTION public.backoffice_utilisateurs(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.backoffice_utilisateurs(text) TO authenticated;

-- Ajouter / retirer un administrateur plateforme (journalisé ; on ne retire pas le dernier ni soi-même)
CREATE OR REPLACE FUNCTION public.backoffice_set_admin(_email text, _actif boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid;
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'Accès refusé' USING ERRCODE = '42501'; END IF;
  SELECT id INTO _uid FROM auth.users WHERE lower(email) = lower(trim(_email));
  IF _uid IS NULL THEN RAISE EXCEPTION 'Aucun compte avec cet e-mail'; END IF;
  IF _actif THEN
    INSERT INTO public.platform_admins (user_id) VALUES (_uid) ON CONFLICT DO NOTHING;
  ELSE
    IF _uid = auth.uid() THEN RAISE EXCEPTION 'Vous ne pouvez pas retirer votre propre accès'; END IF;
    IF (SELECT count(*) FROM public.platform_admins) <= 1 THEN RAISE EXCEPTION 'Impossible de retirer le dernier administrateur'; END IF;
    DELETE FROM public.platform_admins WHERE user_id = _uid;
  END IF;
  PERFORM public.backoffice_log(CASE WHEN _actif THEN 'admin_ajoute' ELSE 'admin_retire' END, lower(trim(_email)), '{}'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.backoffice_set_admin(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.backoffice_set_admin(text, boolean) TO authenticated;
