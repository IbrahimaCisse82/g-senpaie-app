-- Grille tarifaire G-SenPaie (prix mensuels HT en FCFA ; -20 % si paiement annuel). Modifiable dans le Backoffice > Abonnements.
-- Le plan « promo » reste en place jusqu'au 31/03/2027 ; aucun client n'est basculé automatiquement sur un plan payant.
INSERT INTO public.plans (id, nom, prix_mensuel, max_salaries, actif) VALUES
  ('decouverte', 'Découverte : 3 salariés, 1 utilisateur, gratuit', 0, 3, true),
  ('essentiel', 'Essentiel : 15 salariés, 3 utilisateurs', 15000, 15, true),
  ('pro', 'Pro : 50 salariés, 10 utilisateurs', 40000, 50, true),
  ('business', 'Business : 200 salariés, utilisateurs illimités', 110000, 200, true),
  ('cabinet', 'Cabinet / Groupe : sur devis', NULL, NULL, true)
ON CONFLICT (id) DO NOTHING;
