import { describe, it, expect } from "vitest";
import { etapesOnboarding, etapeCourante, type EntreeOnboarding } from "@/lib/onboarding";

const base: EntreeOnboarding = { entrepriseComplete: false, nbSalaries: 0, nbSansContrat: 0, nbMoisClotures: 0, vues: {} };

describe("parcours Premiers pas", () => {
  it("démarre par l'entreprise", () => {
    const e = etapesOnboarding(base);
    expect(e).toHaveLength(7);
    expect(etapeCourante(e)?.id).toBe("entreprise");
  });
  it("passe aux salariés une fois l'entreprise renseignée et la convention vue", () => {
    const e = etapesOnboarding({ ...base, entrepriseComplete: true, vues: { conventions: true } });
    expect(etapeCourante(e)?.id).toBe("employes");
  });
  it("exige un contrat pour chaque salarié", () => {
    const e = etapesOnboarding({ ...base, entrepriseComplete: true, nbSalaries: 5, nbSansContrat: 3 });
    const c = etapeCourante(e)!;
    expect(c.id).toBe("contrats");
    expect(c.cta).toBe("Créer 3 contrats");
  });
  it("une seule étape contrat restante : singulier", () => {
    const e = etapesOnboarding({ ...base, entrepriseComplete: true, nbSalaries: 5, nbSansContrat: 1 });
    expect(etapeCourante(e)?.cta).toBe("Créer 1 contrat");
  });
  it("ne coche pas les contrats sans salarié", () => {
    const e = etapesOnboarding({ ...base, entrepriseComplete: true, vues: { conventions: true } });
    expect(e.find((s) => s.id === "contrats")!.done).toBe(false);
  });
  it("un mois clôturé termine tout le parcours", () => {
    const e = etapesOnboarding({ entrepriseComplete: true, nbSalaries: 5, nbSansContrat: 0, nbMoisClotures: 1, vues: {} });
    expect(etapeCourante(e)).toBeNull();
  });
  it("l'étape convention est cochée dès que l'entreprise a choisi la sienne", () => {
    const sans = etapesOnboarding({ ...base, entrepriseComplete: true });
    expect(sans.find((x) => x.id === "conventions")!.done).toBe(false);
    expect(sans.find((x) => x.id === "conventions")!.tab).toBe("entreprise");
    const avec = etapesOnboarding({ ...base, entrepriseComplete: true, conventionChoisie: true });
    expect(avec.find((x) => x.id === "conventions")!.done).toBe(true);
  });
});
