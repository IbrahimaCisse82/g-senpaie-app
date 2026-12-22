import { describe, it, expect } from "vitest";
import { calculerSTC } from "@/lib/legal";
import { calculerPaie, type Employee } from "@/lib/payroll";
import { DEFAULT_PARAMS, EMPTY_EMPLOYEE } from "@/lib/constants";

const emp = { ...EMPTY_EMPLOYEE, matricule: "T1", prenom: "A", nom: "B", salaireBase: 200000, statut: "Employés", dateEntree: "2018-03-01" } as unknown as Employee;
const ref = new Date("2026-12-15");
const paie = calculerPaie(emp, DEFAULT_PARAMS, ref);

describe("Code du travail 2026 — sorties", () => {
  it("licenciement économique : indemnité spéciale = 1 mois de brut (art. 156)", () => {
    const eco = calculerSTC(emp, paie, 0, "licenciement_eco", "2026-12-15", 10);
    const lic = calculerSTC(emp, paie, 0, "licenciement", "2026-12-15", 10);
    expect(eco.indSpeciale).toBe(paie.brut);
    expect(lic.indSpeciale).toBe(0);
    expect(eco.totalBrut).toBe(lic.totalBrut + paie.brut);
  });
  it("licenciement pendant un congé : préavis doublé (art. 147), pas en cas de démission", () => {
    const base = calculerSTC(emp, paie, 0, "licenciement", "2026-12-15", 10);
    const conge = calculerSTC(emp, paie, 0, "licenciement", "2026-12-15", 10, true);
    expect(conge.indPreavis).toBe(base.indPreavis * 2);
    expect(conge.preavisDouble).toBe(true);
    expect(calculerSTC(emp, paie, 0, "demission", "2026-12-15", 10, true).indPreavis).toBe(0);
  });
});
