// Recette : contrats CDI / CDD / Stage — toutes les données viennent de l'application, téléchargement = prêt à signer
const { chromium } = require('playwright'); const { install, makeDb } = require('./mock.cjs');
const S = __dirname; require('fs').mkdirSync(S + '/sorties', { recursive: true });
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
  const db = makeDb(), log = []; await install(ctx, db, log); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message.slice(0, 200)));
  p.on('console', m => { if (m.type() === 'error' && !/net::/.test(m.text())) errs.push('CONSOLE ' + m.text().slice(0, 200)); });
  const go = async (label) => { await p.locator('button', { hasText: label }).first().click({ timeout: 8000 }); await p.waitForTimeout(800); };
  const ok = (nom, cond) => console.log((cond ? 'OK  ' : 'KO  ') + nom);
  await p.goto('http://127.0.0.1:5201/', { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);

  // 1. Création des contrats avec les nouveaux champs
  await go('Contrats');
  const types = ['CDI', 'CDD', 'Stage'];
  for (const t of types) {
    await p.getByRole('button', { name: /Nouveau/ }).first().click(); await p.waitForTimeout(500);
    await p.locator('select').nth(1).selectOption(t);
    await p.locator('input[type=date]').nth(0).fill('2026-01-05');
    if (t !== 'CDI') await p.locator('input[type=date]').nth(1).fill(t === 'CDD' ? '2026-12-31' : '2026-06-30');
    if (t === 'CDD') await p.locator('textarea').first().fill("Remplacement d'un salarié en congé de maternité");
    if (t === 'Stage') {
      await p.locator('input[placeholder^="Ex. : Licence"]').fill('Licence professionnelle en génie logiciel');
      await p.locator('input[type=checkbox]').last().check();
      await p.locator('input[placeholder^="Ex. : du lundi"]').fill('Du lundi au vendredi, de 9h à 17h');
      await p.locator('input[type=number]').nth(1).fill('100000');
    }
    await p.locator('input[type=date]').last().fill('2026-01-02');
    await p.getByRole('button', { name: /Enregistrer/ }).last().click(); await p.waitForTimeout(900);
  }
  ok('3 contrats enregistrés', (db.contrats || []).length === 3);
  ok('motif CDD / diplôme stage / horaires / date de signature enregistrés', db.contrats.some(c => /maternité/.test(c.motif || '')) && db.contrats.some(c => /Licence/.test(c.diplome || '') && c.teletravail === true && /9h/.test(c.horaires || '')) && db.contrats.every(c => c.date_signature === '2026-01-02'));

  // 2. Données manquantes : le téléchargement est bloqué et la liste dit où saisir
  const rows = p.locator('main tbody tr');
  await rows.nth(0).getByRole('button', { name: /Télécharger/ }).click(); await p.waitForTimeout(500);
  const txt = await p.locator('body').innerText();
  ok('liste des informations manquantes affichée', /Informations manquantes/.test(txt) && /Représentant légal/.test(txt) && /carte d'identité/.test(txt) && /Filiation/.test(txt));
  ok('boutons PDF et Word désactivés', await p.getByRole('button', { name: /PDF à signer/ }).isDisabled() && await p.getByRole('button', { name: /Word/ }).isDisabled());
  await p.screenshot({ path: S + '/sorties/ct-manquant.png' });
  await p.getByRole('button', { name: 'Fermer' }).click(); await p.waitForTimeout(300);

  // 3. Saisie dans l'application : entreprise (UI) puis salarié (UI)
  await go('Entreprise');
  const champs = { 'ex: SARL': 'SARL', 'ex: 1 000 000 FCFA': '1 000 000 FCFA', 'Prénom et nom': 'Ibrahima CISSE', 'ex: Directeur Général': 'Directeur Général', 'ex: 006760210 (9 chiffres)': '006760210', 'ex: SN-DKR-2024-B-00001': 'SN-DKR-2026-B-00001', 'ex: Rue 01, Plateau, Dakar': 'Rue 01, Plateau, Dakar' };
  for (const [ph, val] of Object.entries(champs)) await p.locator(`input[placeholder="${ph}"]`).fill(val);
  await p.locator('main button', { hasText: /nregistrer/ }).first().click(); await p.waitForTimeout(1000);
  ok('entreprise : représentant, forme juridique, capital enregistrés', db.entreprises[0].representant_nom === 'Ibrahima CISSE' && db.entreprises[0].forme_juridique === 'SARL' && db.entreprises[0].capital === '1 000 000 FCFA');

  await go('Employés');
  await p.locator('main button', { hasText: '✏️' }).first().click(); await p.waitForTimeout(600);
  const form = p.locator('body');
  ok('fiche salarié : champs CNI et filiation présents', await form.getByText("N° carte d'identité (contrat)").count() > 0 && await form.getByText('Filiation : nom du père (contrat)').count() > 0);
  const lab = (t) => p.locator('label', { hasText: t }).first().locator('xpath=following::*[self::input or self::select or self::textarea][1]');
  await lab("N° carte d'identité (contrat)").fill('1 234 5678 91011');
  await lab('Filiation : nom du père').fill('Mamadou Diallo');
  await lab('Filiation : nom de la mère').fill('Fatou Sow');
  await p.getByRole('button', { name: /Enregistrer|Sauvegarder|Mettre à jour/ }).last().click(); await p.waitForTimeout(1000);
  const e1 = (db.employees || []).find(e => e.numero_cni);
  ok('salarié : CNI et filiation enregistrés', !!e1 && e1.filiation_pere === 'Mamadou Diallo');
  console.log('salarié modifié :', e1 && e1.matricule);

  // 4. Contrat complet : téléchargement = prêt à signer
  await go('Contrats');
  const mat = e1.matricule;
  const idx = []; for (let i = 0; i < 3; i++) { const t = await rows.nth(i).innerText(); if (t.includes(e1.nom) || t.includes(e1.prenom)) idx.push(i); }
  console.log('contrats de', mat, ':', idx.length);
  for (const [i, t] of types.entries()) {
    const ligne = p.locator('main tbody tr', { hasText: t }).filter({ hasText: e1.nom }).first();
    if (await ligne.count() === 0) { console.log('KO  pas de contrat', t, 'pour', mat); continue; }
    await ligne.getByRole('button', { name: /Télécharger/ }).click(); await p.waitForTimeout(500);
    const t2 = await p.locator('body').innerText();
    ok(`${t} : « Toutes les informations sont renseignées »`, /Toutes les informations sont renseignées/.test(t2) || (console.log(t2.match(/Informations manquantes[\s\S]{0,400}/)?.[0]), false));
    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.getByRole('button', { name: /PDF à signer/ }).click()]);
    await d.saveAs(S + `/sorties/${d.suggestedFilename()}`); console.log('PDF', d.suggestedFilename());
    await p.waitForTimeout(800);
  }
  ok('date d\'édition enregistrée (genere_le)', (db.contrats || []).filter(c => c.genere_le).length >= 1);
  await p.screenshot({ path: S + '/sorties/ct-liste.png' });
  console.log('erreurs JS', errs); await b.close();
})();
