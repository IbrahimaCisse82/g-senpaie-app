import { describe, it, expect } from "vitest";
import { contratValidePour, sansContratValide } from "@/lib/contratValide";

const cdi = { matricule: "A", dateDebut: "2026-01-05", dateFin: null };
const cdd = { matricule: "B", dateDebut: "2026-03-01", dateFin: "2026-06-30" };

describe("contrat valide pour un mois", () => {
  it("CDI en cours", () => { expect(contratValidePour([cdi], "A", 11, 2026)).toBe(true); });
  it("avant le début du contrat", () => { expect(contratValidePour([cdi], "A", 11, 2025)).toBe(false); });
  it("début le dernier jour du mois", () => { expect(contratValidePour([{ ...cdi, dateDebut: "2026-12-31" }], "A", 11, 2026)).toBe(true); });
  it("CDD : couvre ses mois extrêmes, pas les autres", () => {
    expect(contratValidePour([cdd], "B", 2, 2026)).toBe(true);
    expect(contratValidePour([cdd], "B", 5, 2026)).toBe(true);
    expect(contratValidePour([cdd], "B", 6, 2026)).toBe(false);
    expect(contratValidePour([cdd], "B", 1, 2026)).toBe(false);
  });
  it("contrat d'un autre salarié ou aucun contrat", () => {
    expect(contratValidePour([cdi], "B", 11, 2026)).toBe(false);
    expect(contratValidePour([], "A", 11, 2026)).toBe(false);
  });
  it("liste des salariés sans contrat, avec exemptés", () => {
    const s = [{ matricule: "A", prenom: "a", nom: "A" }, { matricule: "B", prenom: "b", nom: "B" }, { matricule: "D-1", prenom: "d", nom: "D" }];
    expect(sansContratValide(s, [cdi], 11, 2026, (m) => m.startsWith("D-")).map((x) => x.matricule)).toEqual(["B"]);
  });
});
