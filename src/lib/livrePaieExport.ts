/** Téléchargement des rapports Excel au format du classeur du cabinet (exceljs chargé à la demande). */
import {
  LIVRE_COLONNES, RECAP_ENTETES, SYNTHESE_ENTETES, COMPTES_PAIE, COMPTES_SAGE, MOIS_FR,
  recapMensuel, journalPaie, journalSage, balance, syntheseAnnuelle, BALANCE_COMPTES, type LigneLivre,
} from "./livrePaie";

const d = (iso: string) => { const [y, m, j] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1, j)); };
const MOIS_COURT = ["Janv", "Févr", "Mars", "Avr", "Mai", "Juin", "Juil", "Août", "Sept", "Oct", "Nov", "Déc"];

type Cell = string | number | Date | null | undefined;
type Feuilles = { nom: string; aoa: Cell[][]; entete?: number }[];

/** Construit le classeur (séparé du téléchargement pour pouvoir le tester). */
export async function construireClasseur(feuilles: Feuilles): Promise<ArrayBuffer> {
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  for (const f of feuilles) {
    const ws = wb.addWorksheet(f.nom);
    f.aoa.forEach((l) => {
      const row = ws.addRow(l.map((v) => (v === undefined ? null : v)));
      l.forEach((v, i) => { if (v instanceof Date) row.getCell(i + 1).numFmt = "dd/mm/yyyy"; else if (typeof v === "number") row.getCell(i + 1).numFmt = "#,##0"; });
    });
    if (f.entete) ws.getRow(f.entete).font = { bold: true };
    const nb = Math.max(0, ...f.aoa.map((l) => l.length));
    for (let i = 1; i <= nb; i++) ws.getColumn(i).width = 14;
  }
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

async function enregistrer(feuilles: Feuilles, nom: string) {
  const buf = await construireClasseur(feuilles);
  const url = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = document.createElement("a"); a.href = url; a.download = nom; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Classeur complet « Livre de paie et écritures de salaires (SYSCOHADA révisé) » */
export async function exporterClasseurComplet(lignes: LigneLivre[], entreprise: string, anneeBalance: number) {
  const wb: Feuilles = [];
  const annees = lignes.map((l) => l.annee);
  const a0 = Math.min(...annees), a1 = Math.max(...annees);
  const rec = recapMensuel(lignes);
  const sage = journalSage(lignes);
  const add = (nom: string, aoa: Cell[][], entete = 1) => wb.push({ nom, aoa, entete });

  add("Lisez-moi", [
    [`Livre de paie ${a0}-${a1} et écritures de salaires (SYSCOHADA révisé)`],
    [`Source : ${entreprise} – ${lignes.length} bulletins (${new Set(lignes.map((l) => l.matricule)).size} salariés), montants conservés tels qu'ils figurent sur chaque bulletin, avec les barèmes de l'époque.`],
    [], ["Onglets"],
    ["Comptes : plan de comptes utilisé pour chaque rubrique."],
    ["Livre de paie : une ligne par salarié et par mois."],
    ["Récap mensuel : totaux du mois par rubrique, équilibre débit/crédit et statut."],
    ["Journal de paie : écriture de constatation des salaires de chaque mois (une pièce par mois, date = fin de mois)."],
    ["Journal Sage : même paie présentée comme dans Sage 100 (une pièce par salarié et par mois, date au 25, comptes à 8 chiffres)."],
    [`Balance : totaux débit / crédit et soldes par compte pour l'année ${anneeBalance}.`],
    ["Synthèse annuelle : totaux par année pour rapprochement (DISA, déclarations IPRES/CSS, VRS)."],
    [], ["Schéma de l'écriture mensuelle"],
    ["Débit 6611 salaires (base + sursalaire + heures sup. − absences), 6612 prime d'ancienneté, 6634 indemnité de transport, 6641 charges patronales IPRES/CSS/IPM, 6413 CFCE."],
    ["Crédit 4472 impôts sur salaires (IR, TRIMF), 4478 CFCE et BRS, 4313 IPRES RG (parts salariale + patronale), 432 IPRES RC, 4311 CSS prestations familiales, 4312 CSS accident du travail, 4333 IPM, 422 net à payer."],
    ["Le paiement (Débit 422 / Crédit 521 Banque ou 571 Caisse) et le règlement des organismes ne sont pas générés : ils dépendent du mode et de la date de paiement réels."],
    ["Écart d'arrondi de 1 à 5 F entre débit et crédit : passé en 6588 (débit) ou 7588 (crédit). Au-delà, le statut du mois passe à « ÉCART À ANALYSER »."],
  ]);
  add("Comptes", [
    ["Code ligne", "Rubrique de paie", "Sens", "Compte", "Intitulé du compte", null, "Code ligne Sage", "Compte Sage", "Libellé écriture Sage"],
    ...COMPTES_PAIE.map((c, i) => [...c, null, ...(COMPTES_SAGE[i] ?? [null, null, null])]),
  ]);
  add("Livre de paie", [LIVRE_COLONNES.map((c) => c[1]), ...lignes.map((l) => LIVRE_COLONNES.map(([k]) => (k === "periode" ? d(l.periode) : l[k])))]);
  add("Récap mensuel", [RECAP_ENTETES, ...rec.map((r) => { const v = Object.values(r); v[0] = d(r.periode); return v; })]);
  const jp = journalPaie(rec);
  const jpD = jp.reduce((a, e) => a + (e.debit ?? 0), 0), jpC = jp.reduce((a, e) => a + (e.credit ?? 0), 0);
  add("Journal de paie", [["N° pièce", "Date", "Journal", "Compte", "Intitulé du compte", "Libellé écriture", "Débit", "Crédit", "Code ligne", "Statut du mois"],
    ...jp.map((e) => [e.piece, d(e.date), e.journal, e.compte, e.intitule, e.libelle, e.debit, e.credit, e.code, e.statut]),
    [], [null, null, null, null, null, "TOTAUX", jpD, jpC], [null, null, null, null, null, "Écart total débit − crédit", jpD - jpC]]);
  const td = sage.reduce((a, e) => a + (e.debit ?? 0), 0), tc = sage.reduce((a, e) => a + (e.credit ?? 0), 0);
  add("Journal Sage", [
    ["Journal des salaires – format Sage (une pièce par salarié et par mois, date au 25)", null, null, null, null, null, null, null, null, null, null, "Écart"],
    [null, null, null, null, null, null, null, "Total des lignes affichées (suit le filtre)", null, td, tc, td - tc],
    ["Année", "Mois", "Jour", "Date", "N° pièce", "Matricule", "Salarié", "N° compte général", "Libellé écriture", "Débit", "Crédit", "Code ligne"],
    ...sage.map((e) => [e.annee, e.mois, e.jour, d(e.date), e.piece, e.matricule, e.salarie, e.compte, e.libelle, e.debit, e.credit, e.code]),
  ]);
  const sa = sage.filter((e) => e.annee === anneeBalance);
  const bal = balance(sa);
  const tot = (k: "debit" | "credit" | "soldeD" | "soldeC") => bal.reduce((a, b) => a + b[k], 0);
  const net = bal.find((b) => b.compte === "42200000")?.soldeC ?? 0;
  const cout = bal.filter((b) => /^6[46]/.test(b.compte)).reduce((a, b) => a + b.soldeD, 0);
  add("Balance", [
    ["Balance des comptes de salaires (journal format Sage)"], [], ["Année", anneeBalance], ["Mois", "Tous"], ["Période", `Année ${anneeBalance}`], [],
    ["N° compte", "Intitulé", "Débit", "Crédit", "Solde débiteur", "Solde créditeur"],
    ...bal.map((b) => [b.compte, b.intitule, b.debit, b.credit, b.soldeD, b.soldeC]),
    ["TOTAL", null, tot("debit"), tot("credit"), tot("soldeD"), tot("soldeC")],
    ["Contrôle", "Écart débit − crédit (doit être 0)", tot("debit") - tot("credit")],
    ["Contrôle", "Lignes du journal non reprises (doit être 0)", sa.filter((e) => !BALANCE_COMPTES.some((c) => c[0] === e.compte)).length],
    [], ["Repères"],
    ["Net à payer de la période (solde créditeur du 42200000)", null, null, null, net],
    ["Coût total employeur (charges 66 + 64)", null, null, null, cout],
  ]);
  const syn = syntheseAnnuelle(rec);
  const st = (k: keyof (typeof syn)[number]) => syn.reduce((a, s) => a + (s[k] as number), 0);
  add("Synthèse annuelle", [SYNTHESE_ENTETES, ...syn.map((s) => Object.values(s)),
    ["Total", st("sal"), st("prime"), st("brut"), st("transport"), st("charges"), st("cfce"), st("impots"), st("retSal"), st("net"), st("cout"), null]]);
  await enregistrer(wb, `Ecritures_salaires_SYSCOHADA_${a0}-${a1}.xlsx`);
}

/** Journal Sage d'une année, avec la balance mois par mois */
export async function exporterJournalSageAnnee(lignes: LigneLivre[], entreprise: string, annee: number) {
  const wb: Feuilles = [];
  const la = lignes.filter((l) => l.annee === annee);
  const sage = journalSage(la);
  const add = (nom: string, aoa: Cell[][], entete = 1) => wb.push({ nom, aoa, entete });
  const td = sage.reduce((a, e) => a + (e.debit ?? 0), 0), tc = sage.reduce((a, e) => a + (e.credit ?? 0), 0);
  add(`Journal Sage ${annee}`, [
    [`${entreprise} – Journal des salaires ${annee} (format Sage)`, null, null, null, null, null, null, null, null, null, null, "Écart"],
    [null, null, null, null, null, null, null, "Total des lignes affichées (suit le filtre)", null, td, tc, td - tc],
    ["Année", "Mois", "Jour", "Date", "N° pièce", "Matricule", "Salarié", "N° compte général", "Libellé écriture", "Débit", "Crédit"],
    ...sage.map((e) => [e.annee, e.mois, e.jour, d(e.date), e.piece, e.matricule, e.salarie, e.compte, e.libelle, e.debit, e.credit]),
  ]);
  // Balance mensuelle : un compte 422 en deux lignes (débit et crédit), comme dans le classeur
  const lignesBal: [string, string, "Débit" | "Crédit"][] = [
    ["66110000", "Rémunération directe versée", "Débit"], ["66120000", "Prime d'ancienneté", "Débit"], ["66340000", "Indemnités forfaitaires", "Débit"],
    ["66400000", "Charges sociales", "Débit"], ["64130000", "Taxes sur salaires (CFCE)", "Débit"], ["42200000", "Personnel rémunération due", "Débit"],
    ["42200000", "Personnel rémunération due", "Crédit"], ["43130000", "IPRES RG", "Crédit"], ["43110000", "Prestations familiales", "Crédit"],
    ["43120000", "Accidents du travail", "Crédit"], ["44720000", "TRIMF / IR", "Crédit"], ["44780000", "CFCE à payer", "Crédit"],
  ];
  const somme = (c: string, s: string, m?: number) => sage.filter((e) => e.compte === c && (m === undefined || e.mois === m)).reduce((a, e) => a + ((s === "Débit" ? e.debit : e.credit) ?? 0), 0);
  const corps = lignesBal.map(([c, i, s]) => [c, i, s, ...MOIS_COURT.map((_, k) => somme(c, s, k + 1)), somme(c, s)]);
  const tot = (s: string, m?: number) => lignesBal.filter((l) => l[2] === s).reduce((a, l) => a + somme(l[0], s, m), 0);
  const parMois = (f: (m?: number) => number) => [...MOIS_COURT.map((_, k) => f(k + 1)), f()];
  const net422 = (m?: number) => somme("42200000", "Crédit", m) - somme("42200000", "Débit", m);
  add(`Balance ${annee}`, [[`Balance ${annee} par compte et par mois`], [], ["Compte", "Intitulé", "Sens", ...MOIS_COURT, `Total ${annee}`], ...corps,
    [null, "Total débit", null, ...parMois((m) => tot("Débit", m))], [null, "Total crédit", null, ...parMois((m) => tot("Crédit", m))],
    [null, "Écart (doit être 0)", null, ...parMois((m) => tot("Débit", m) - tot("Crédit", m))], [],
    [null, "Net à payer (solde 422)", null, ...parMois(net422)]], 3);
  add("Notes", [
    [`Journal des salaires ${annee} – ${entreprise}, format Sage 100 (une pièce par salarié et par mois, date au 25).`],
    [`Pièces AAMM-n : n = rang du salarié (${[...new Set(la.map((l) => `${l.matricule}`))].sort().map((m, i) => `${i + 1} = ${m}`).join(", ")}).`],
    ["Montants repris des bulletins enregistrés (historique importé ou mois clôturés dans G-SENPAIE)."],
    ["Le paiement des salaires (Débit 422 / Crédit 521 ou 571) n'est pas inclus."],
  ]);
  await enregistrer(wb, `Journal_Sage_salaires_${annee}.xlsx`);
}

export { MOIS_FR };
