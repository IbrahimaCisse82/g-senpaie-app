# Consignes pour tout agent (Lovable, Claude, Copilot…) travaillant sur G-SenPaie

G-SenPaie calcule des salaires, des impôts et des déclarations légales au Sénégal.
Une erreur de calcul a des conséquences financières et légales pour les clients.

## Règles impératives

1. **Ne jamais réécrire, remplacer ni « simplifier » les fichiers de calcul** sans faire passer tous les tests :
   `src/lib/payroll.ts`, `src/lib/legal.ts`, `src/lib/dads.ts`.
2. **Ne jamais supprimer ni affaiblir les tests** : `src/lib/*.test.ts`, `src/test/*.test.ts`, `src/lib/__fixtures__/`.
   Si un test échoue après une modification, c'est la modification qu'il faut corriger, pas le test.
3. **Lors d'une fusion ou d'une synchronisation de branches**, ne jamais résoudre un conflit sur ces fichiers
   en prenant une seule version entière : fusionner ligne à ligne et relancer `npx vitest run`.
4. Les règles métier et leurs sources sont dans `src/lib/PAIE_REGLES.md`.
5. Toute nouvelle dépendance doit être ajoutée avec `npm install` pour garder `package-lock.json` synchronisé
   (la CI utilise `npm ci`, qui échoue sinon).

## Vérification avant chaque commit

```sh
npx tsc -p tsconfig.app.json --noEmit && npx vitest run && npm run build
```

La CI GitHub (`.github/workflows/ci.yml`) exécute ces mêmes contrôles à chaque push.

## Payroll correction conventions
- Compute completed seniority years on the period end date without adding a day; this prevents next-day anniversaries being paid early.
- Round the seniority bonus before gross and sum rounded employer contribution lines for the employer total; leave tax and contribution rates unchanged.
- Keep exact boundary assertions when a client explicitly replaces a calculation rule; document the superseded expectation rather than relaxing tolerances.
- Archived payslips (`bulletins_mois.origine = 'import'`) keep their period's amounts and are never recalculated with current scales; accounting reports (`src/lib/livrePaie.ts`) must stay identical to the firm's SYSCOHADA/Sage workbooks, checked by `src/lib/livrePaie.test.ts`. Client-approved exception: KAMANO002 archived May payslips (2011-2026) use the April seniority rate, since her anniversary (01/06) raises the bonus in June.
- Excel reading/writing uses exceljs loaded on demand; never add SheetJS `xlsx` (known vulnerabilities).

- Toute nouvelle table portant `entreprise_id` doit recevoir la politique RESTRICTIVE « Entreprise suspendue : accès coupé » (voir migration 20261225230000_backoffice_v3.sql) ; le test supabase/tests/backoffice.sql échoue sinon.
