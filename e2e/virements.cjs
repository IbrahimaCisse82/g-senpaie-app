// Recette du fichier de virements : RIB sur la fiche, export CSV, salariés exclus signalés.
const { chromium } = require('playwright'); const { install, makeDb, USER } = require('./mock.cjs'); const fs = require('fs');
const S = __dirname; fs.mkdirSync(S + '/sorties', { recursive: true });
(async () => { const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
 const db = makeDb(), log = [];
 const base = { fonction: 'Employé', entreprise_id: db._ent, user_id: USER.id, date_entree: '2024-01-01', sexe: 'F', contrat: 'CDI', convention: 'COMMERCE' };
 db.employees = [
  { id: 'e1', matricule: 'V-001', prenom: 'Awa', nom: 'Diop', salaire_base: 300000, mode_paiement: 'virement', banque: 'CBAO', rib: 'SN08SN0100152000048500003035', ...base },
  { id: 'e2', matricule: 'V-002', prenom: 'Moussa', nom: 'Fall', salaire_base: 250000, mode_paiement: 'virement', banque: '', rib: '', ...base },
  { id: 'e3', matricule: 'V-003', prenom: 'Fatou', nom: 'Sy', salaire_base: 200000, mode_paiement: 'especes', banque: '', rib: '', ...base },
 ];
 await install(ctx, db, log); const p = await ctx.newPage(); const errs = [];
 p.on('pageerror', e => errs.push(e.message.slice(0, 160)));
 const step = async (n, fn) => { try { console.log('OK  ', n, (await fn()) ?? ''); } catch (e) { console.log('KO  ', n, '->', e.message.split('\n')[0].slice(0, 160)); } };
 await p.goto('http://127.0.0.1:5201/', { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
 await p.locator('button', { hasText: 'Employés' }).first().click(); await p.waitForTimeout(800);
 await step('Export des virements', async () => {
  const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: /Fichier de virements/ }).click()]);
  const f = S + '/sorties/virements.csv'; await dl.saveAs(f); const csv = fs.readFileSync(f, 'utf8');
  await p.waitForTimeout(500); await p.screenshot({ path: S + '/sorties/virements.png' });
  const t = (await p.locator('body').innerText()).replace(/\s+/g, ' ');
  return 'lignes=' + (csv.trim().split(/\r?\n/).length - 2) + ' ; Awa=' + csv.includes('Awa Diop') + ' ; Fall exclu=' + !csv.includes('Fall') + ' ; Sy exclu=' + !csv.includes('Sy"') + ' ; dialogue exclus=' + /RIB manquant/.test(t);
 });
 await step('Champ RIB invalide refusé à l\'enregistrement', async () => {
  await p.keyboard.press('Escape'); await p.getByPlaceholder(/Rechercher/).fill('V-002'); await p.waitForTimeout(300);
  await p.locator('main button[title="Modifier"]').first().click(); await p.waitForTimeout(500);
  await p.getByPlaceholder(/SN08/).fill('12345'); await p.getByRole('button', { name: /Enregistrer|Créer|Ajouter/ }).last().click(); await p.waitForTimeout(700);
  const t = await p.locator('body').innerText(); return /RIB \/ IBAN invalide/.test(t) ? 'refusé' : 'KO non refusé';
 });
 console.log('erreurs JS', errs); await b.close(); })();
