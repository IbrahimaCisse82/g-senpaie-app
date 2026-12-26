import { describe, it, expect } from "vitest";
import { prochaineAction } from "@/lib/prochaineAction";
import { expliquer } from "@/lib/glossaire";

const base = { moisLabel: "Décembre", annee: 2026, nbSalaries: 5, nbSansContrat: 0, moisCloture: false };

describe("carte Paie du mois", () => {
  it("sans salarié, invite à en ajouter", () => expect(prochaineAction({ ...base, nbSalaries: 0 }).boutons[0].id).toBe("employes"));
  it("contrats manquants : clôture bloquée", () => {
    const a = prochaineAction({ ...base, nbSansContrat: 2 });
    expect(a.titre).toContain("2 salariés");
    expect(a.boutons[0].id).toBe("contrats");
  });
  it("mois ouvert : saisie, contrôle puis clôture", () => {
    const a = prochaineAction(base);
    expect(a.boutons.map((b) => b.id)).toEqual(["saisie", "employes", "cloturer"]);
    expect(a.boutons[2].primaire).toBe(true);
  });
  it("mois clôturé : envoi et déclarations, même si un contrat manque", () => {
    const a = prochaineAction({ ...base, moisCloture: true, nbSansContrat: 1 });
    expect(a.etat).toBe("cloture");
    expect(a.boutons.map((b) => b.id)).toEqual(["entreprise", "declarations"]);
  });
});
describe("glossaire", () => {
  it("trouve un sigle dans un libellé", () => {
    expect(expliquer("IPRES RG salarié")).toContain("Retraite");
    expect(expliquer("Net à payer")).toBeUndefined();
  });
});
