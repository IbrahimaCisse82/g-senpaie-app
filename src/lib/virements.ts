import type { Employee, PayrollResult } from "@/lib/payroll";
import { csvCell } from "@/lib/utils";

/** Retire espaces et tirets, passe en majuscules. */
export const normaliserRib = (v: string) => v.replace(/[\s-]/g, "").toUpperCase();

/** Contrôle IBAN (modulo 97) pour les comptes au format IBAN (SN08 + 24 caractères au Sénégal). */
export function ibanValide(brut: string): boolean {
  const s = normaliserRib(brut);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)) return false;
  const rearrange = s.slice(4) + s.slice(0, 4);
  let reste = 0;
  for (const ch of rearrange) {
    const n = /[A-Z]/.test(ch) ? String(ch.charCodeAt(0) - 55) : ch;
    for (const d of n) reste = (reste * 10 + Number(d)) % 97;
  }
  return reste === 1;
}

/**
 * RIB ou IBAN accepté : IBAN complet (contrôle modulo 97) ou RIB UEMOA national de 24 caractères
 * (code banque 5 + guichet 5 + compte 12 + clé 2). Vide = non renseigné, donc valide ici.
 */
export function ribValide(brut: string): boolean {
  const s = normaliserRib(brut);
  if (!s) return true;
  // Un RIB national UEMOA (24 caractères) commence lui aussi par « SN » : on tranche sur la longueur.
  if (s.length === 24) return /^[A-Z0-9]{24}$/.test(s);
  return ibanValide(s);
}

export interface LigneVirement { matricule: string; nom: string; banque: string; rib: string; montant: number; libelle: string }
export interface RapportVirements { lignes: LigneVirement[]; total: number; exclus: { matricule: string; nom: string; motif: string }[] }

/**
 * Prépare les virements du mois : un salarié est exclu (et signalé) s'il est payé en espèces ou par chèque,
 * si son RIB manque ou est invalide, ou si son net n'est pas positif.
 */
export function construireVirements(emps: (Employee & { paie: Pick<PayrollResult, "net"> })[], libelle: string): RapportVirements {
  const lignes: LigneVirement[] = [];
  const exclus: RapportVirements["exclus"] = [];
  for (const e of emps) {
    const nom = `${e.prenom} ${e.nom}`.trim();
    const mode = e.modePaiement || "virement";
    if (mode !== "virement") continue;
    const rib = normaliserRib(e.rib || "");
    const net = Math.round(e.paie.net);
    if (!rib) { exclus.push({ matricule: e.matricule, nom, motif: "RIB manquant" }); continue; }
    if (!ribValide(rib)) { exclus.push({ matricule: e.matricule, nom, motif: "RIB invalide" }); continue; }
    if (!(net > 0)) { exclus.push({ matricule: e.matricule, nom, motif: "Net à payer nul ou négatif" }); continue; }
    lignes.push({ matricule: e.matricule, nom, banque: e.banque || "", rib, montant: net, libelle });
  }
  return { lignes, total: lignes.reduce((s, l) => s + l.montant, 0), exclus };
}

/** CSV à séparateur « ; » avec BOM (ouvert directement par Excel), cellules protégées contre l'injection de formules. */
export function virementsCsv(r: RapportVirements): string {
  const entete = ["Matricule", "Bénéficiaire", "Banque", "RIB / IBAN", "Montant (FCFA)", "Libellé"];
  const corps = r.lignes.map((l) => [l.matricule, l.nom, l.banque, l.rib, l.montant, l.libelle].map(csvCell).join(";"));
  const total = ["", "TOTAL", "", "", r.total, `${r.lignes.length} virement(s)`].map(csvCell).join(";");
  return "﻿" + [entete.map(csvCell).join(";"), ...corps, total].join("\r\n");
}
