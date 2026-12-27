import { describe, it, expect } from "vitest";
import { planSynchronisation, validerCatalogue, cleConvention } from "@/lib/conventionsOfficielles";
import { DEFAULT_CONVENTIONS } from "@/lib/constants";
import type { Convention } from "@/lib/payroll";

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const avecIds = (cs: Convention[]) => clone(cs).map((c, i) => ({ ...c, id: `L${i}`, categories: c.categories.map((k, j) => ({ ...k, id: `L${i}-${j}` })) }));

describe("catalogue officiel des conventions", () => {
  it("le catalogue par défaut est valide", () => {
    expect(validerCatalogue(DEFAULT_CONVENTIONS)).toEqual([]);
  });

  it("une entreprise déjà alignée ne reçoit aucune modification", () => {
    const plan = planSynchronisation(avecIds(DEFAULT_CONVENTIONS), DEFAULT_CONVENTIONS);
    expect(plan.nbModifications).toBe(0);
  });

  it("une entreprise vide reçoit tout le catalogue", () => {
    const plan = planSynchronisation([], DEFAULT_CONVENTIONS);
    expect(plan.conventionsAjouter).toHaveLength(DEFAULT_CONVENTIONS.length);
    expect(plan.categoriesMaj).toHaveLength(0);
  });

  it("met à jour un minimum modifié par la plateforme", () => {
    const locales = avecIds(DEFAULT_CONVENTIONS);
    const officielles = clone(DEFAULT_CONVENTIONS);
    officielles[0].categories[2].salaireMinima += 1000;
    const plan = planSynchronisation(locales, officielles);
    expect(plan.nbModifications).toBe(1);
    expect(plan.categoriesMaj[0]).toEqual({ id: "L0-2", patch: { salaireMinima: officielles[0].categories[2].salaireMinima } });
  });

  it("ajoute une catégorie nouvelle sans toucher aux autres", () => {
    const locales = avecIds(DEFAULT_CONVENTIONS);
    const officielles = clone(DEFAULT_CONVENTIONS);
    officielles[1].categories.push({ id: "x", code: "NOUV", libelle: "Nouvelle", statut: "employés", salaireMinima: 100000 });
    const plan = planSynchronisation(locales, officielles);
    expect(plan.categoriesAjouter).toEqual([{ conventionId: "L1", cat: expect.objectContaining({ code: "NOUV" }) }]);
    expect(plan.nbModifications).toBe(1);
  });

  it("ne supprime jamais rien : convention ou catégorie propre au client conservée", () => {
    const locales = avecIds(DEFAULT_CONVENTIONS);
    locales.push({ id: "PROPRE", nom: "MA CONVENTION", secteur: "", dateSignature: "", description: "", categories: [] });
    locales[0].categories.push({ id: "P1", code: "MAISON", libelle: "Maison", statut: "employés", salaireMinima: 1 });
    const plan = planSynchronisation(locales, DEFAULT_CONVENTIONS);
    expect(plan.nbModifications).toBe(0);
  });

  it("rapproche les conventions malgré les « _ » et la casse", () => {
    expect(cleConvention("Industries_alimentaires")).toBe(cleConvention("INDUSTRIES ALIMENTAIRES"));
  });

  it("refuse un catalogue avec doublon ou minimum invalide", () => {
    const c = clone(DEFAULT_CONVENTIONS);
    c.push(clone(c[0]));
    expect(validerCatalogue(c).length).toBeGreaterThan(0);
    const d = clone(DEFAULT_CONVENTIONS);
    d[0].categories[0].salaireMinima = -5;
    expect(validerCatalogue(d).join(" ")).toMatch(/minimum/);
  });
});
