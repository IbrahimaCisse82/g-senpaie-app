-- Backoffice v3 : suspension d'une entreprise (appliquée par la base, sur toutes les tables), plans, abonnements, paiements, annonces.

-- ═══ 1. Suspension ═══
ALTER TABLE public.entreprises ADD COLUMN IF NOT EXISTS suspendue boolean NOT NULL DEFAULT false;
ALTER TABLE public.entreprises ADD COLUMN IF NOT EXISTS suspendue_motif text;
ALTER TABLE public.entreprises ADD COLUMN IF NOT EXISTS suspendue_le timestamptz;

CREATE OR REPLACE FUNCTION public.entreprise_suspendue(_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT suspendue FROM public.entreprises WHERE id = _id), false);
$$;
REVOKE ALL ON FUNCTION public.entreprise_suspendue(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.entreprise_suspendue(uuid) TO authenticated;

-- Seule la plateforme peut changer l'état de suspension (même un administrateur de l'entreprise ne le peut pas)
CREATE OR REPLACE FUNCTION public.entreprises_garde_suspension() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF (NEW.suspendue IS DISTINCT FROM OLD.suspendue OR NEW.suspendue_motif IS DISTINCT FROM OLD.suspendue_motif OR NEW.suspendue_le IS DISTINCT FROM OLD.suspendue_le)
     AND NOT public.is_platform_admin() AND current_user NOT IN ('postgres', 'service_role', 'supabase_admin') THEN
    RAISE EXCEPTION 'La suspension est gérée par la plateforme' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS entreprises_garde_suspension ON public.entreprises;
CREATE TRIGGER entreprises_garde_suspension BEFORE UPDATE ON public.entreprises FOR EACH ROW EXECUTE FUNCTION public.entreprises_garde_suspension();

-- Politique RESTRICTIVE sur chaque table portant entreprise_id : elle s'ajoute (ET) aux politiques existantes.
-- Exceptions : entreprise_members (l'application doit pouvoir identifier l'entreprise pour afficher l'écran de suspension).
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT c.table_name FROM information_schema.columns c JOIN information_schema.tables x
           ON x.table_schema = c.table_schema AND x.table_name = c.table_name AND x.table_type = 'BASE TABLE'
           WHERE c.table_schema = 'public' AND c.column_name = 'entreprise_id' AND c.table_name <> 'entreprise_members'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Entreprise suspendue : accès coupé" ON public.%I', t.table_name);
    EXECUTE format('CREATE POLICY "Entreprise suspendue : accès coupé" ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (NOT public.entreprise_suspendue(entreprise_id)) WITH CHECK (NOT public.entreprise_suspendue(entreprise_id))', t.table_name);
  END LOOP;
END $$;

-- Statut vu par le client connecté (pour afficher l'écran « compte suspendu »)
CREATE OR REPLACE FUNCTION public.statut_suspension()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT jsonb_build_object('suspendue', true, 'motif', COALESCE(e.suspendue_motif, ''))
                   FROM public.entreprises e WHERE e.id = public.current_entreprise_id() AND e.suspendue), '{"suspendue": false}'::jsonb);
$$;
REVOKE ALL ON FUNCTION public.statut_suspension() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.statut_suspension() TO authenticated;

CREATE OR REPLACE FUNCTION public.backoffice_set_suspension(_entreprise uuid, _suspendue boolean, _motif text DEFAULT '')
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'Accès refusé' USING ERRCODE = '42501'; END IF;
  UPDATE public.entreprises SET suspendue = _suspendue, suspendue_motif = CASE WHEN _suspendue THEN NULLIF(trim(_motif), '') ELSE NULL END,
         suspendue_le = CASE WHEN _suspendue THEN now() ELSE NULL END WHERE id = _entreprise;
  IF NOT FOUND THEN RAISE EXCEPTION 'Entreprise introuvable'; END IF;
  PERFORM public.backoffice_log(CASE WHEN _suspendue THEN 'entreprise_suspendue' ELSE 'entreprise_reactivee' END, _entreprise::text, jsonb_build_object('motif', _motif));
END $$;
REVOKE ALL ON FUNCTION public.backoffice_set_suspension(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.backoffice_set_suspension(uuid, boolean, text) TO authenticated;

-- ═══ 2. Plans, abonnements, paiements (aucun tarif imposé : saisis dans le backoffice) ═══
CREATE TABLE IF NOT EXISTS public.plans (
  id text PRIMARY KEY CHECK (id ~ '^[a-z0-9_-]{2,30}$'),
  nom text NOT NULL,
  prix_mensuel integer CHECK (prix_mensuel IS NULL OR prix_mensuel >= 0),
  max_salaries integer CHECK (max_salaries IS NULL OR max_salaries > 0),
  actif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.abonnements (
  entreprise_id uuid PRIMARY KEY REFERENCES public.entreprises(id) ON DELETE CASCADE,
  plan_id text REFERENCES public.plans(id) ON DELETE SET NULL,
  statut text NOT NULL DEFAULT 'essai' CHECK (statut IN ('essai', 'actif', 'impaye', 'resilie')),
  essai_fin date,
  echeance date,
  notes text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.paiements (
  id bigserial PRIMARY KEY,
  entreprise_id uuid NOT NULL REFERENCES public.entreprises(id) ON DELETE CASCADE,
  montant integer NOT NULL CHECK (montant > 0),
  date_paiement date NOT NULL DEFAULT current_date,
  mode text NOT NULL DEFAULT 'virement',
  reference text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '',
  saisi_par text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.abonnements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.paiements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Plans lisibles par la plateforme" ON public.plans;
DROP POLICY IF EXISTS "Abonnements lisibles par la plateforme" ON public.abonnements;
DROP POLICY IF EXISTS "Paiements lisibles par la plateforme" ON public.paiements;
CREATE POLICY "Plans lisibles par la plateforme" ON public.plans FOR SELECT TO authenticated USING (public.is_platform_admin());
CREATE POLICY "Abonnements lisibles par la plateforme" ON public.abonnements FOR SELECT TO authenticated USING (public.is_platform_admin());
CREATE POLICY "Paiements lisibles par la plateforme" ON public.paiements FOR SELECT TO authenticated USING (public.is_platform_admin());
REVOKE INSERT, UPDATE, DELETE ON public.plans, public.abonnements, public.paiements FROM anon, authenticated;
REVOKE ALL ON public.plans, public.abonnements, public.paiements FROM anon;

CREATE OR REPLACE FUNCTION public.backoffice_plan_save(_id text, _nom text, _prix integer, _max_salaries integer, _actif boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'Accès refusé' USING ERRCODE = '42501'; END IF;
  INSERT INTO public.plans (id, nom, prix_mensuel, max_salaries, actif) VALUES (lower(trim(_id)), trim(_nom), _prix, _max_salaries, COALESCE(_actif, true))
  ON CONFLICT (id) DO UPDATE SET nom = EXCLUDED.nom, prix_mensuel = EXCLUDED.prix_mensuel, max_salaries = EXCLUDED.max_salaries, actif = EXCLUDED.actif;
  PERFORM public.backoffice_log('plan_enregistre', lower(trim(_id)), jsonb_build_object('prix_mensuel', _prix, 'max_salaries', _max_salaries, 'actif', _actif));
END $$;

CREATE OR REPLACE FUNCTION public.backoffice_set_abonnement(_entreprise uuid, _plan text, _statut text, _essai_fin date, _echeance date, _notes text DEFAULT '')
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'Accès refusé' USING ERRCODE = '42501'; END IF;
  INSERT INTO public.abonnements (entreprise_id, plan_id, statut, essai_fin, echeance, notes, updated_at)
  VALUES (_entreprise, NULLIF(_plan, ''), _statut, _essai_fin, _echeance, COALESCE(_notes, ''), now())
  ON CONFLICT (entreprise_id) DO UPDATE SET plan_id = EXCLUDED.plan_id, statut = EXCLUDED.statut, essai_fin = EXCLUDED.essai_fin,
    echeance = EXCLUDED.echeance, notes = EXCLUDED.notes, updated_at = now();
  PERFORM public.backoffice_log('abonnement_modifie', _entreprise::text, jsonb_build_object('plan', _plan, 'statut', _statut, 'echeance', _echeance));
END $$;

CREATE OR REPLACE FUNCTION public.backoffice_add_paiement(_entreprise uuid, _montant integer, _date date, _mode text, _reference text, _note text DEFAULT '')
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'Accès refusé' USING ERRCODE = '42501'; END IF;
  INSERT INTO public.paiements (entreprise_id, montant, date_paiement, mode, reference, note, saisi_par)
  VALUES (_entreprise, _montant, COALESCE(_date, current_date), COALESCE(NULLIF(_mode, ''), 'virement'), COALESCE(_reference, ''), COALESCE(_note, ''), (SELECT email FROM auth.users WHERE id = auth.uid()));
  PERFORM public.backoffice_log('paiement_enregistre', _entreprise::text, jsonb_build_object('montant', _montant, 'reference', _reference));
END $$;

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY['backoffice_plan_save(text,text,integer,integer,boolean)', 'backoffice_set_abonnement(uuid,text,text,date,date,text)', 'backoffice_add_paiement(uuid,integer,date,text,text,text)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
END $$;

-- La liste des entreprises s'enrichit (suspension, plan, abonnement)
DROP FUNCTION IF EXISTS public.backoffice_entreprises();
CREATE FUNCTION public.backoffice_entreprises()
RETURNS TABLE (id uuid, nom text, created_at timestamptz, proprietaire text, nb_salaries bigint, nb_membres bigint, nb_bulletins bigint, derniere_activite timestamptz,
               suit_taux_officiels boolean, suspendue boolean, suspendue_motif text, plan_id text, statut_abonnement text, essai_fin date, echeance date, notes text, total_paye bigint)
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
         COALESCE((SELECT p.suivre_taux_officiels FROM public.payroll_params p WHERE p.entreprise_id = e.id LIMIT 1), false),
         e.suspendue, e.suspendue_motif,
         ab.plan_id, ab.statut, ab.essai_fin, ab.echeance, ab.notes,
         COALESCE((SELECT sum(pa.montant) FROM public.paiements pa WHERE pa.entreprise_id = e.id), 0)::bigint
  FROM public.entreprises e LEFT JOIN public.abonnements ab ON ab.entreprise_id = e.id
  ORDER BY e.created_at DESC;
END $$;
REVOKE ALL ON FUNCTION public.backoffice_entreprises() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.backoffice_entreprises() TO authenticated;

-- ═══ 3. Annonces aux clients ═══
CREATE TABLE IF NOT EXISTS public.annonces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  titre text NOT NULL CHECK (length(trim(titre)) > 0),
  message text NOT NULL DEFAULT '',
  niveau text NOT NULL DEFAULT 'info' CHECK (niveau IN ('info', 'important')),
  debut date NOT NULL DEFAULT current_date,
  fin date,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.annonces ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Annonces visibles" ON public.annonces;
CREATE POLICY "Annonces visibles" ON public.annonces FOR SELECT TO authenticated
  USING (public.is_platform_admin() OR (active AND debut <= current_date AND (fin IS NULL OR fin >= current_date)));
REVOKE INSERT, UPDATE, DELETE ON public.annonces FROM anon, authenticated;
REVOKE ALL ON public.annonces FROM anon;

CREATE OR REPLACE FUNCTION public.backoffice_annonce_save(_id uuid, _titre text, _message text, _niveau text, _debut date, _fin date, _active boolean)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r uuid;
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'Accès refusé' USING ERRCODE = '42501'; END IF;
  IF _id IS NULL THEN
    INSERT INTO public.annonces (titre, message, niveau, debut, fin, active) VALUES (trim(_titre), COALESCE(_message, ''), COALESCE(_niveau, 'info'), COALESCE(_debut, current_date), _fin, COALESCE(_active, true)) RETURNING id INTO r;
  ELSE
    UPDATE public.annonces SET titre = trim(_titre), message = COALESCE(_message, ''), niveau = COALESCE(_niveau, 'info'), debut = COALESCE(_debut, current_date), fin = _fin, active = COALESCE(_active, true) WHERE id = _id RETURNING id INTO r;
    IF r IS NULL THEN RAISE EXCEPTION 'Annonce introuvable'; END IF;
  END IF;
  PERFORM public.backoffice_log('annonce_enregistree', r::text, jsonb_build_object('titre', _titre, 'active', _active));
  RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.backoffice_annonce_save(uuid, text, text, text, date, date, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.backoffice_annonce_save(uuid, text, text, text, date, date, boolean) TO authenticated;
