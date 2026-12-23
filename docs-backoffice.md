# Backoffice plateforme (/backoffice)

- Réservé aux comptes listés dans `public.platform_admins` (aucune écriture possible depuis l'application ; ajout par SQL uniquement).
- Ajouter un administrateur plateforme (éditeur SQL) :
  `insert into public.platform_admins (user_id) select id from auth.users where email = 'EMAIL_DU_COMPTE';`
- Les taux publiés sont dans `public.taux_officiels` (une seule ligne). Chaque entreprise choisit de les suivre (Paramètres → « Suivre les taux officiels de la plateforme », colonne `payroll_params.suivre_taux_officiels`, défaut non).
- Le taux accident du travail reste celui de la classe de risque de l'entreprise (1/3/5 %) ; seul son plafond est piloté.
