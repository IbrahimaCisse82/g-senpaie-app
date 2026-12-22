-- Barèmes des salaires catégoriels au 1er juillet 2023 (Ministère du Travail, colonne « 173,33 H »).
-- Corrige les entreprises déjà initialisées : Commerce (8e C), Industries alimentaires, Mécanique générale,
-- Industries hôtelières (valeurs 2020 ou décalées) et Transports publics routiers (catégories du personnel roulant décalées).
-- Les montants de tous les autres barèmes étaient déjà conformes. Aucune suppression.

UPDATE public.convention_categories cc
SET salaire_minima = v.montant
FROM public.conventions c,
  (VALUES
    ('COMMERCE', '1_er A', 70706),
    ('COMMERCE', '1_er B', 74870),
    ('COMMERCE', '2_ème', 75361),
    ('COMMERCE', '3_ème', 77840),
    ('COMMERCE', '4_ème', 82272),
    ('COMMERCE', '5_ème', 89244),
    ('COMMERCE', '6_ème', 93790),
    ('COMMERCE', '7_ème A', 105342),
    ('COMMERCE', '7_ème B', 113984),
    ('COMMERCE', '8_ème A', 115718),
    ('COMMERCE', '8_ème B', 123484),
    ('COMMERCE', '8_ème C', 124255),
    ('COMMERCE', '9_ème A', 125543),
    ('COMMERCE', '9_ème B', 132498),
    ('COMMERCE', '10_ème A', 141024),
    ('COMMERCE', '10_ème B', 157097),
    ('COMMERCE', '10_ème C', 174049),
    ('COMMERCE', '11_ème', 195119),
    ('INDUSTRIES_ALIMENTAIRES', '1ère Ouvriers', 70709),
    ('INDUSTRIES_ALIMENTAIRES', '2ème Ouvriers', 72425),
    ('INDUSTRIES_ALIMENTAIRES', '3ème Ouvriers', 75910),
    ('INDUSTRIES_ALIMENTAIRES', '4ème Ouvriers', 80148),
    ('INDUSTRIES_ALIMENTAIRES', '5ème Ouvriers', 81148),
    ('INDUSTRIES_ALIMENTAIRES', '6ème Ouvriers', 86260),
    ('INDUSTRIES_ALIMENTAIRES', '7ème Ouvriers', 91928),
    ('INDUSTRIES_ALIMENTAIRES', '1ère Employés', 70684),
    ('INDUSTRIES_ALIMENTAIRES', '2ème Employés', 73999),
    ('INDUSTRIES_ALIMENTAIRES', '3ème Employés', 77469),
    ('INDUSTRIES_ALIMENTAIRES', '4ème Employés', 84393),
    ('INDUSTRIES_ALIMENTAIRES', '5ème Employés', 88491),
    ('INDUSTRIES_ALIMENTAIRES', '6ème Employés', 93351),
    ('INDUSTRIES_ALIMENTAIRES', '7ème Employés', 103333),
    ('INDUSTRIES_ALIMENTAIRES', 'AM0', 106899),
    ('INDUSTRIES_ALIMENTAIRES', 'AM1', 110466),
    ('INDUSTRIES_ALIMENTAIRES', 'AM2', 114032),
    ('INDUSTRIES_ALIMENTAIRES', 'AM3', 125272),
    ('INDUSTRIES_ALIMENTAIRES', 'AM4', 138599),
    ('INDUSTRIES_ALIMENTAIRES', 'AM5', 139751),
    ('MECANIQUE_GENERALE', '1ère M.O', 70709),
    ('MECANIQUE_GENERALE', '2ème M.S', 72410),
    ('MECANIQUE_GENERALE', '3ème O.S.1', 75910),
    ('MECANIQUE_GENERALE', '4ème O.S.2', 80153),
    ('MECANIQUE_GENERALE', '5ème O.P.1', 81153),
    ('MECANIQUE_GENERALE', '6ème O.P.2', 86444),
    ('MECANIQUE_GENERALE', '7ème O.P.3', 91928),
    ('MECANIQUE_GENERALE', '1ère', 70688),
    ('MECANIQUE_GENERALE', '2ème', 74001),
    ('MECANIQUE_GENERALE', '3ème', 77469),
    ('MECANIQUE_GENERALE', '4ème', 84335),
    ('MECANIQUE_GENERALE', '5ème', 88512),
    ('MECANIQUE_GENERALE', '6ème', 93333),
    ('MECANIQUE_GENERALE', '7ème', 103350),
    ('MECANIQUE_GENERALE', 'M.0', 106949),
    ('MECANIQUE_GENERALE', 'M.1', 110549),
    ('MECANIQUE_GENERALE', 'M.2', 114150),
    ('MECANIQUE_GENERALE', 'M.3', 125304),
    ('MECANIQUE_GENERALE', 'M.4', 138614),
    ('MECANIQUE_GENERALE', 'M.5', 139749),
    ('MECANIQUE_GENERALE', 'P1.A', 141774),
    ('MECANIQUE_GENERALE', 'P1.B', 143800),
    ('MECANIQUE_GENERALE', 'P2.A', 145825),
    ('MECANIQUE_GENERALE', 'P2.B', 147854),
    ('MECANIQUE_GENERALE', 'P3.A', 157214),
    ('MECANIQUE_GENERALE', 'P3.B', 222335),
    ('INDUSTRIES_HOTELIERES', '1-er', 70710),
    ('INDUSTRIES_HOTELIERES', '2-ème', 71729),
    ('INDUSTRIES_HOTELIERES', '3-ème', 73008),
    ('INDUSTRIES_HOTELIERES', '4-ème', 78210),
    ('INDUSTRIES_HOTELIERES', '5-ème', 78890),
    ('INDUSTRIES_HOTELIERES', '6-ème A', 83646),
    ('INDUSTRIES_HOTELIERES', '6-ème B', 93503),
    ('INDUSTRIES_HOTELIERES', '7-ème', 101204),
    ('INDUSTRIES_HOTELIERES', '8-ème A', 107477),
    ('INDUSTRIES_HOTELIERES', '8-ème B', 114015),
    ('INDUSTRIES_HOTELIERES', '9-ème A', 116089),
    ('INDUSTRIES_HOTELIERES', '9-ème B', 123769),
    ('INDUSTRIES_HOTELIERES', '10-ème A', 131450),
    ('INDUSTRIES_HOTELIERES', '10-ème B', 144428),
    ('INDUSTRIES_HOTELIERES', '11-ème A', 158151),
    ('INDUSTRIES_HOTELIERES', '11-ème B', 176799)
  ) AS v(nom, code, montant)
WHERE cc.convention_id = c.id
  AND c.nom = v.nom
  AND cc.code = v.code
  AND cc.salaire_minima IS DISTINCT FROM v.montant;

-- Transports publics routiers : l'ancienne liste appelait « A1 » la manœuvre véhicule, « A2 » la catégorie A1, etc.
-- et omettait B2. Les fiches salariés suivent le même décalage pour garder leur niveau de salaire.
UPDATE public.employees
SET categorie = CASE categorie WHEN 'A1' THEN 'MV' WHEN 'A2' THEN 'A1' WHEN 'B1' THEN 'A2' WHEN 'B2' THEN 'B1' END
WHERE convention = 'TRANSPORTS_PUBLICS_ROUTIERS' AND categorie IN ('A1', 'A2', 'B1', 'B2')
  AND EXISTS (
    SELECT 1 FROM public.conventions c JOIN public.convention_categories x ON x.convention_id = c.id
    WHERE c.nom = 'TRANSPORTS_PUBLICS_ROUTIERS' AND c.entreprise_id = employees.entreprise_id
      AND x.code = 'A1' AND x.salaire_minima = 77612
  );

UPDATE public.convention_categories cc
SET code = CASE cc.code WHEN 'A1' THEN 'MV' WHEN 'A2' THEN 'A1' WHEN 'B1' THEN 'A2' WHEN 'B2' THEN 'B1' END,
    libelle = CASE cc.code WHEN 'A1' THEN 'Personnel Roulant Manœuvre véhicule' WHEN 'A2' THEN 'Personnel Roulant A1' WHEN 'B1' THEN 'Personnel Roulant A2' WHEN 'B2' THEN 'Personnel Roulant B1' END,
    salaire_minima = CASE cc.code WHEN 'A1' THEN 77612 WHEN 'A2' THEN 83477 WHEN 'B1' THEN 83634 WHEN 'B2' THEN 85040 END
FROM public.conventions c
WHERE cc.convention_id = c.id AND c.nom = 'TRANSPORTS_PUBLICS_ROUTIERS' AND cc.statut = 'personnel roulant'
  AND cc.code IN ('A1', 'A2', 'B1', 'B2')
  AND NOT EXISTS (SELECT 1 FROM public.convention_categories x WHERE x.convention_id = cc.convention_id AND x.code = 'MV');

INSERT INTO public.convention_categories (convention_id, entreprise_id, code, libelle, statut, salaire_minima)
SELECT c.id, c.entreprise_id, 'B2', 'Personnel Roulant B2', 'personnel roulant', 85110
FROM public.conventions c
WHERE c.nom = 'TRANSPORTS_PUBLICS_ROUTIERS'
  AND EXISTS (SELECT 1 FROM public.convention_categories x WHERE x.convention_id = c.id AND x.code = 'MV')
  AND NOT EXISTS (SELECT 1 FROM public.convention_categories y WHERE y.convention_id = c.id AND y.code = 'B2');
