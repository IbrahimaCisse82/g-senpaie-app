import { describe, it, expect } from "vitest";
import { buildContratHtml, nomFichierContrat } from "@/lib/contratTemplates";
import { DEMO_EMPLOYEES } from "@/lib/demoData";
import type { Contrat } from "@/hooks/useRH";
import type { Entreprise } from "@/lib/payroll";

const ent = { nom: "ACME SARL", adresse: "Dakar Plateau", ninea: "123", rccm: "SN-DKR", telephone: "", email: "", logo: "", bulletinTemplate: "" } as Entreprise;
const emp = { ...DEMO_EMPLOYEES[0], sexe: "F" as const };
const base = { id: "1", matricule: emp.matricule, dateDebut: "2026-01-05", dateFin: null, periodeEssaiMois: 3, lieuTravail: "Dakar", remuneration: 500000, clausesParticulieres: "" };
const c = (type: Contrat["type"], extra: Partial<Contrat> = {}): Contrat => ({ ...base, type, ...extra });

describe("modèles de contrats", () => {
  it("CDI : durée indéterminée, pas de motif", () => {
    const h = buildContratHtml(emp, c("CDI"), ent, { representant: "A. Dupont" });
    expect(h).toContain("INDÉTERMINÉE");
    expect(h).toContain("05/01/2026");
    expect(h).not.toContain("MOTIF DU CONTRAT");
    expect(h).toContain("loi n° 2026-18");
    expect(h).not.toContain("1977");
    expect(h).toContain("A. Dupont");
  });
  it("CDD : dates de début et de fin, motif, terme", () => {
    const h = buildContratHtml(emp, c("CDD", { dateFin: "2026-12-31" }), ent, { motifCdd: "Remplacement d'un salarié absent" });
    expect(h).toContain("DÉTERMINÉE");
    expect(h).toContain("31/12/2026");
    expect(h).toContain("MOTIF DU CONTRAT À DURÉE DÉTERMINÉE");
    expect(h).toContain("Remplacement d&#39;un salarié absent");
    expect(h).toContain("sans préavis");
    expect(h).toContain("article 100");
    expect(h).toContain("quatre (4) ans");
  });
  it("CDD sans motif : pointillés à compléter", () => {
    expect(buildContratHtml(emp, c("CDD", { dateFin: "2026-12-31" }), ent)).toContain("...............................");
  });
  it("Stage : contrat + annexe de confidentialité, indemnité, accord féminin", () => {
    const h = buildContratHtml(emp, c("Stage", { dateFin: "2026-06-30", remuneration: 100000 }), ent, { teletravail: true, diplome: "Licence" });
    expect(h).toContain("CONTRAT DE STAGE");
    expect(h).toContain("ANNEXE 1 — ACCORD DE CONFIDENTIALITÉ");
    expect((h.match(/class="page"/g) || []).length).toBe(2);
    expect(h).toContain("100");
    expect(h).toContain("télétravail");
    expect(h).toContain("la Stagiaire");
    expect(h).toContain("trois (3) ans");
  });
  it("Stage masculin et présentiel", () => {
    const h = buildContratHtml({ ...emp, sexe: "M" }, c("Stage", { dateFin: "2026-06-30" }), ent);
    expect(h).toContain("le Stagiaire");
    expect(h).toContain("présentiel");
  });
  it("chaque article est un bloc insécable", () => {
    expect((buildContratHtml(emp, c("CDI"), ent).match(/class="blk"/g) || []).length).toBeGreaterThan(10);
  });
  it("échappe toutes les saisies (motif, mission, diplôme, représentant)", () => {
    const x = '<script>alert(1)</script>';
    const h = buildContratHtml(emp, c("Stage", { dateFin: "2026-06-30", clausesParticulieres: x }), ent, { representant: x, diplome: x, missionStage: x });
    expect(h).not.toContain("<script>");
    const h2 = buildContratHtml(emp, c("CDD", { dateFin: "2026-12-31" }), ent, { motifCdd: x });
    expect(h2).not.toContain("<script>");
  });
  it("nom de fichier sans caractères spéciaux", () => {
    expect(nomFichierContrat({ type: "CDD", matricule: "A/01 é" }, "pdf")).toBe("contrat_CDD_A01.pdf");
  });
});
