-- Promotion de lancement : accès gratuit jusqu'au 31 mars 2027 pour toutes les entreprises (existantes et nouvelles).
-- Après cette date, les abonnements apparaissent dans « À relancer » du backoffice ; aucun accès n'est coupé automatiquement.

INSERT INTO public.plans (id, nom, prix_mensuel, max_salaries, actif)
VALUES ('promo', 'Promotion de lancement (gratuit jusqu''au 31/03/2027)', 0, NULL, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.abonnements (entreprise_id, plan_id, statut, essai_fin, echeance, notes)
SELECT e.id, 'promo', 'essai', DATE '2027-03-31', DATE '2027-03-31', 'Promotion de lancement jusqu''au 31 mars 2027'
FROM public.entreprises e
ON CONFLICT (entreprise_id) DO NOTHING;

-- Les nouvelles entreprises reçoivent la promotion automatiquement jusqu'à la fin de la période
CREATE OR REPLACE FUNCTION public.abonnement_promo_nouvelle_entreprise() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF current_date <= DATE '2027-03-31' THEN
    INSERT INTO public.abonnements (entreprise_id, plan_id, statut, essai_fin, echeance, notes)
    VALUES (NEW.id, 'promo', 'essai', DATE '2027-03-31', DATE '2027-03-31', 'Promotion de lancement jusqu''au 31 mars 2027')
    ON CONFLICT (entreprise_id) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS abonnement_promo_nouvelle_entreprise ON public.entreprises;
CREATE TRIGGER abonnement_promo_nouvelle_entreprise AFTER INSERT ON public.entreprises FOR EACH ROW EXECUTE FUNCTION public.abonnement_promo_nouvelle_entreprise();

-- Annonce préparée mais NON publiée : à activer depuis le backoffice (onglet Annonces) quand vous le décidez
INSERT INTO public.annonces (titre, message, niveau, debut, fin, active)
SELECT 'Promotion de lancement', 'G-SenPaie est gratuit pour toutes les entreprises jusqu''au 31 mars 2027. Profitez-en pour tester le calcul de la paie, les bulletins et les déclarations.', 'info', DATE '2026-12-26', DATE '2027-03-31', false
WHERE NOT EXISTS (SELECT 1 FROM public.annonces WHERE titre = 'Promotion de lancement');
