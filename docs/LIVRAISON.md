# Livraison G-SenPaie — mise en service du backend

Le code de l'application est livré et testé (CI : tests, build, cloisonnement SQL). Les points ci-dessous se font sur le
projet Supabase de production et ne peuvent pas être faits depuis le dépôt.

## 1. Appliquer les migrations (dans l'ordre)

Dans l'éditeur SQL Supabase, ou `supabase db push`. Toutes sont rejouables.

| Migration | Rôle |
|---|---|
| `20261108120000_reprise_migrations_drizzle.sql` | Tables de clôture, historique |
| `20261115090000_primes_et_regularisation.sql` | Gratification, régularisation IR |
| `20261124090000_securite_membres.sql` | **Critique** : supprime l'auto-ajout comme administrateur |
| `20261126090000_journal_audit_archivage.sql` | Journal d'audit immuable, archivage des salariés, suppression des données de démo |
| `20261213090000_coordonnees_bancaires.sql` | Mode de paiement, banque, RIB |
| `20261213091000_quota_ia.sql` | Quota quotidien de l'assistant IA |

Tant qu'une migration manque, l'application reste utilisable : elle enregistre la fiche sans les champs absents et prévient l'utilisateur.
La migration `20261124090000` doit passer en premier : sans elle, tout utilisateur connecté peut s'ajouter administrateur d'une entreprise.

## 2. Fonctions et secrets

- Déployer `envoyer-bulletins` avec le secret `RESEND_API_KEY`.
- Redéployer `ai-assistant` (vérifie le rôle, borne la requête, applique le quota). Secrets facultatifs : `ALLOWED_ORIGIN` (domaine de l'application), `AI_DAILY_LIMIT` (100 par défaut).
- Redéployer `accept-invitation`, `invite-member` et `auth-email-hook` à la dernière version du dépôt.

## 3. Compte de démonstration

Le compte `demo@g-senpaie.app` existe déjà (mot de passe public par défaut ; surchargeable par `VITE_DEMO_EMAIL` / `VITE_DEMO_PASSWORD` au build, à créer alors manuellement). Les données de démo sont les
fiches dont le matricule commence par `DEMO-` ; le bouton « supprimer les données de démo » les efface. Prévoir une remise à zéro périodique.

## 4. Double authentification

Activée par chaque utilisateur depuis « Sécurité (2FA) ». Vérifier que le projet autorise le TOTP (Authentication → Multi-factor).
Recommandation : l'imposer aux administrateurs avant l'ouverture aux clients.

## 5. Vérification après déploiement

1. Se connecter avec deux comptes d'entreprises différentes : aucun ne voit les salariés de l'autre.
2. Modifier un salaire : l'entrée apparaît dans « Journal d'audit » ; tenter de supprimer le journal échoue.
3. Archiver puis restaurer un salarié ; générer le fichier de virements après avoir saisi un RIB.

## 6. Points hors code

- Faire valider par un comptable : impôt du solde de tout compte, plafond de 36 mois, +7 jours de congés à 25 ans, impôt sur gratification.
- Alertes `npm audit` restantes : `glob` (outil en ligne de commande d'exceljs, non utilisé dans le navigateur) et des outils de test (`vitest`, `esbuild`). Aucune n'est embarquée dans le site publié.
- Les barèmes (IR, plafonds) sont codés dans le moteur : une loi de finances demande une modification du code.
