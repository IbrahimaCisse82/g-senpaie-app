import { describe, it, expect } from "vitest";
import { appliquerTauxOfficiels } from "@/lib/payroll";
import { DEFAULT_PARAMS } from "@/lib/constants";

describe("taux officiels de la plateforme (backoffice)", () => {
  it("sans taux officiels, les paramètres sont inchangés", () => {
    expect(appliquerTauxOfficiels(DEFAULT_PARAMS, null)).toEqual(DEFAULT_PARAMS);
    expect(appliquerTauxOfficiels(DEFAULT_PARAMS, {})).toEqual(DEFAULT_PARAMS);
  });
  it("applique uniquement les clés publiées", () => {
    const r = appliquerTauxOfficiels(DEFAULT_PARAMS, { IPM: { label: "x", taux: 0.05, tauxSalarial: 0.5, tauxPatronal: 0.5, plafond: 250000 } });
    expect(r.IPM.taux).toBe(0.05);
    expect(r.IPM.plafond).toBe(250000);
    expect(r.IPM.label).toBe(DEFAULT_PARAMS.IPM.label);
    expect(r.CSS_AF).toEqual(DEFAULT_PARAMS.CSS_AF);
  });
  it("accident du travail : le taux de l'entreprise est conservé, seul le plafond est piloté", () => {
    const propres = { ...DEFAULT_PARAMS, CSS_AT: { ...DEFAULT_PARAMS.CSS_AT, taux: 0.05 } };
    const r = appliquerTauxOfficiels(propres, { CSS_AT: { label: "x", taux: 0.01, tauxSalarial: 0, tauxPatronal: 1, plafond: 70000 } });
    expect(r.CSS_AT.taux).toBe(0.05);
    expect(r.CSS_AT.plafond).toBe(70000);
  });
  it("ne modifie pas l'objet d'origine", () => {
    const copie = JSON.parse(JSON.stringify(DEFAULT_PARAMS));
    appliquerTauxOfficiels(DEFAULT_PARAMS, { CSS_AF: { label: "x", taux: 0.09, tauxSalarial: 0, tauxPatronal: 1, plafond: 63000 } });
    expect(DEFAULT_PARAMS).toEqual(copie);
  });
});
