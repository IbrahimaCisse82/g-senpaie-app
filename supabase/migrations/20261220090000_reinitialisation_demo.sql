-- Remise à zéro périodique du compte de démonstration partagé (audit : « compte démo »).
-- Le compte demo@g-senpaie.app est isolé dans sa propre entreprise ; les visiteurs y saisissent des données fictives
-- (contrats, congés, avances, bulletins figés, salariés ajoutés à la main). Cette fonction les efface au plus une fois par
-- 24 h, à l'ouverture de la démo, et ne conserve que les salariés d'exemple (matricule DEMO-%).
-- Elle ne s'applique qu'à l'utilisateur demo@g-senpaie.app : aucun autre compte ne peut l'utiliser.
-- Le journal d'audit n'est jamais touché (il est immuable).

CREATE TABLE IF NOT EXISTS public.demo_reset (
  id          boolean PRIMARY KEY DEFAULT true CHECK (id),
  derniere_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.demo_reset ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_reset FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.reinitialiser_compte_demo()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_ent uuid[];
  v_derniere timestamptz;
  t text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = auth.uid() AND lower(email) = 'demo@g-senpaie.app') THEN
    RAISE EXCEPTION 'Réservé au compte de démonstration' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT derniere_at INTO v_derniere FROM public.demo_reset WHERE id;
  IF v_derniere IS NOT NULL AND v_derniere > now() - interval '24 hours' THEN RETURN false; END IF;

  SELECT array_agg(entreprise_id) INTO v_ent FROM public.entreprise_members WHERE user_id = auth.uid();
  IF v_ent IS NULL THEN RETURN false; END IF;

  FOREACH t IN ARRAY ARRAY['contrats','conges','avances_pret','bulletins_mois','payroll_history','attestations_log'] LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('DELETE FROM public.%I WHERE entreprise_id = ANY($1)', t) USING v_ent;
    END IF;
  END LOOP;
  DELETE FROM public.employees WHERE entreprise_id = ANY(v_ent) AND matricule NOT LIKE 'DEMO-%';

  INSERT INTO public.demo_reset (id, derniere_at) VALUES (true, now())
  ON CONFLICT (id) DO UPDATE SET derniere_at = excluded.derniere_at;
  RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.reinitialiser_compte_demo() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reinitialiser_compte_demo() TO authenticated;
