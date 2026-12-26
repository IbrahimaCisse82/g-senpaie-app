# Sécurité de G-SenPaie

## Signaler une faille
Écrire à **contact@g-senpaie.online** (objet : « Sécurité »). Ne publiez pas la faille avant correction. Accusé de réception sous 3 jours ouvrés.

## Modèle de menaces (résumé)
| Menace | Parade | Contrôle automatique |
|---|---|---|
| Une entreprise lit ou modifie les données d'une autre | Règles d'accès par ligne sur toutes les tables, fonctions d'appartenance, révocation des droits anonymes | `supabase/tests/isolation.sql` et `attaque.sql` à chaque push (job `cloisonnement`) |
| Élévation de rôle (employé → admin, comptable → admin) | Rôles en table dédiée, politiques par rôle, fonctions privilégiées non appelables par les clients | `attaque.sql` |
| Falsification de l'historique | Journal d'audit en écriture serveur seulement, déclencheurs sur 11 tables, salariés archivés et non supprimés | `attaque.sql` |
| Vol de session / mot de passe | Double authentification (TOTP), mots de passe hachés par la plateforme | — |
| Abus des fonctions serveur | Jeton de session requis, hook d'e-mail signé par la plateforme, Assistant IA désactivé par défaut (`AI_ENABLED`) | — |
| Dépendance vulnérable | Dependabot, `npm audit` en CI sur le code de production | workflow `Sécurité` |
| Secret publié par erreur | gitleaks sur tout l'historique | workflow `Sécurité` |
| Faille dans notre code | CodeQL (requêtes étendues), relecture | workflow `Sécurité` |

## Ce que ces contrôles ne remplacent pas
- Un test d'intrusion réalisé par un tiers indépendant.
- La déclaration auprès de la CDP (loi n° 2008-12) et la vérification des transferts de données hors du Sénégal.
- Des sauvegardes dont la restauration est testée, et une supervision des connexions suspectes.

## Risques connus et acceptés
- **exceljs** (5 alertes modérées indirectes, via `archiver` / `glob`) : elles concernent des outils en ligne de commande non utilisés par l'application. Le correctif proposé par `npm audit` est un retour à une version obsolète (0.3.0), donc refusé.
- **vite / vitest** (alertes hautes et critiques) : outils de développement et de test, absents du code livré. Leur mise à niveau majeure est compatible avec Lovable seulement après essai ; à traiter par Dependabot.
- **Clés publiques Supabase** dans `.env` : clés de type anon / publishable, publiques par conception ; la protection repose sur les règles d'accès par ligne.
- **Compte de démonstration** : mot de passe public par conception, dans sa propre entreprise sans donnée réelle.
