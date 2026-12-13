// Recette de la page « Journal d'audit » : pagination et filtres côté serveur, détail avant/après.
const { chromium } = require('playwright'); const { install, makeDb } = require('./mock.cjs'); const S = __dirname; require('fs').mkdirSync(S + '/sorties', { recursive: true });
(async () => { const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } });
 const db = makeDb(), log = [];
 db.audit_log = Array.from({ length: 60 }, (_, i) => ({ id: i + 1, entreprise_id: db._ent, user_id: i % 3 ? '11111111-1111-4111-8111-111111111111' : null,
  action: i % 5 === 0 ? 'ARCHIVE' : 'UPDATE', table_name: i % 2 ? 'employees' : 'payroll_params', row_id: 'r' + i,
  avant: { salaire_base: 100000 + i }, apres: { salaire_base: 110000 + i }, created_at: new Date(Date.UTC(2026, 10, 1 + (i % 28), 10, i)).toISOString() }));
 db.audit_log.push({ id: 999, entreprise_id: '00000000-0000-4000-8000-000000000000', user_id: null, action: 'DELETE', table_name: 'employees', row_id: 'x', avant: { nom: 'AUTRE' }, apres: null, created_at: '2026-11-20T00:00:00Z' });
 await install(ctx, db, log); const p = await ctx.newPage(); const errs = [];
 p.on('pageerror', e => errs.push(e.message.slice(0, 160)));
 const step = async (n, fn) => { try { console.log('OK  ', n, (await fn()) ?? ''); } catch (e) { console.log('KO  ', n, '->', e.message.split('\n')[0].slice(0, 150)); } };
 await p.goto('http://127.0.0.1:5201/', { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
 await step('Menu Journal d\'audit visible (admin)', async () => { await p.locator('button', { hasText: 'Journal d\'audit' }).first().click(); await p.waitForTimeout(1000); await p.screenshot({ path: S + '/sorties/audit.png' }); return (await p.locator('main').innerText()).match(/\d+ entrées? · page \d+ \/ \d+/)?.[0]; });
 await step('Lignes par page = 25 et aucune fuite d\'une autre entreprise', async () => { const n = await p.locator('[data-testid=table-audit] tbody > tr').count(); const t = await p.locator('main').innerText(); return n + ' lignes ; AUTRE présent=' + t.includes('AUTRE'); });
 await step('Page suivante', async () => { await p.getByRole('button', { name: /Suivant/ }).click(); await p.waitForTimeout(700); return (await p.locator('main').innerText()).match(/page \d+ \/ \d+/)?.[0]; });
 await step('Filtre Archivage', async () => { await p.getByLabel('Action').selectOption('ARCHIVE'); await p.waitForTimeout(700); return (await p.locator('main').innerText()).match(/\d+ entrées? · page \d+ \/ \d+/)?.[0] + ' (12 attendues)'; });
 await step('Filtre dates', async () => { await p.getByLabel('Action').selectOption(''); await p.getByLabel('Du').fill('2026-11-10'); await p.getByLabel('Au').fill('2026-11-10'); await p.waitForTimeout(700); const t = await p.locator('main').innerText(); return t.match(/\d+ entrées? · page \d+ \/ \d+/)?.[0] + ' ; dates=' + [...new Set((t.match(/\d{2}\/11\/2026/g) || []))].join(','); });
 await step('Détail avant/après', async () => { await p.getByRole('button', { name: /champ/ }).first().click(); await p.waitForTimeout(300); const t = await p.locator('main').innerText(); return /salaire_base/.test(t) ? 'détail affiché' : 'KO'; });
 console.log('erreurs JS', errs); await b.close(); })();
