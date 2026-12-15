// Recette : création de contrats CDI / CDD / Stage et téléchargement PDF + Word
const { chromium } = require('playwright'); const { install, makeDb } = require('./mock.cjs');
const S = __dirname; require('fs').mkdirSync(S + '/sorties', { recursive: true });
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 850 }, acceptDownloads: true });
  const db = makeDb(), log = []; await install(ctx, db, log); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message.slice(0, 200)));
  p.on('console', m => { if (m.type() === 'error' && !/net::/.test(m.text())) errs.push('CONSOLE ' + m.text().slice(0, 200)); });
  await p.goto('http://127.0.0.1:5201/', { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.screenshot({ path: S + '/sorties/ct-debut.png' }); await p.locator('button', { hasText: 'Contrats' }).first().click({ timeout: 8000 }); await p.waitForTimeout(800);
  const types = [['CDI', null], ['CDD', '2026-12-31'], ['Stage', '2026-06-30']];
  for (const [t, fin] of types) {
    await p.getByRole('button', { name: /Nouveau/ }).first().click(); await p.waitForTimeout(500);
    await p.locator('select').nth(1).selectOption(t);
    await p.locator('input[type=date]').nth(0).fill('2026-01-05'); if (fin) await p.locator('input[type=date]').nth(1).fill(fin);
    if (t === 'Stage') await p.locator('input[type=number]').nth(1).fill('100000');
    await p.getByRole('button', { name: /Enregistrer/ }).last().click(); await p.waitForTimeout(900);
  }
  console.log('contrats en base:', (db.contrats || []).length);
  await p.screenshot({ path: S + '/sorties/ct-liste.png' });
  const rows = p.locator('main tbody tr');
  for (let i = 0; i < 3; i++) {
    await rows.nth(i).getByRole('button', { name: /Télécharger/ }).click(); await p.waitForTimeout(500);
    const dlg = p.locator('[role=dialog], .fixed').last();
    const t = types[i][0];
    await p.locator('input[placeholder="Nom et prénom"]').fill('Ibrahima CISSE');
    if (t === 'CDD') { const btn = p.getByRole('button', { name: /^⬇️ PDF/ }); console.log('CDD sans motif -> bouton PDF désactivé:', await btn.isDisabled()); await p.locator('textarea').fill("Remplacement d'un salarié en congé de maternité"); }
    if (t === 'Stage') { await p.locator('input[placeholder^="Ex. : Licence"]').fill('Licence professionnelle en génie logiciel'); await p.locator('input[type=checkbox]').last().check(); }
    await p.screenshot({ path: S + `/sorties/ct-modal-${t}.png` });
    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.getByRole('button', { name: /^⬇️ PDF/ }).click()]);
    await d.saveAs(S + `/sorties/${d.suggestedFilename()}`); console.log('PDF', d.suggestedFilename());
    await p.waitForTimeout(500);
    await rows.nth(i).getByRole('button', { name: /Télécharger/ }).click(); await p.waitForTimeout(400);
    if (t === 'CDD') await p.locator('textarea').fill('motif test');
    const [w] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.getByRole('button', { name: /Word/ }).click()]);
    await w.saveAs(S + `/sorties/${w.suggestedFilename()}`); console.log('WORD', w.suggestedFilename());
    await p.waitForTimeout(400);
  }
  await rows.nth(0).getByRole('button', { name: '🗑' }).click(); await p.waitForTimeout(400);
  const ad = p.getByRole('alertdialog'); console.log('confirmation de suppression affichée:', await ad.count());
  await ad.getByRole('button', { name: 'Annuler' }).click(); await p.waitForTimeout(400); console.log('après Annuler:', (db.contrats || []).length, 'contrats');
  await rows.nth(0).getByRole('button', { name: '🗑' }).click(); await p.waitForTimeout(400);
  await p.getByRole('alertdialog').getByRole('button', { name: 'Supprimer' }).click(); await p.waitForTimeout(900); console.log('après Supprimer:', (db.contrats || []).length, 'contrats');
  console.log('erreurs JS', errs); await b.close();
})();
