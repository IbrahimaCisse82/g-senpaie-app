import { describe, it, expect } from "vitest";
import { resumerChangements, formaterValeur, finDeJour, actionLibelle, tableLibelle } from "@/lib/audit";

describe("journal d'audit — présentation", () => {
  it("modification : montre avant → après et masque les champs techniques", () => {
    const c = resumerChangements({ action: "UPDATE", avant: { salaire_base: 300000, updated_at: "x", entreprise_id: "e" }, apres: { salaire_base: 350000, updated_at: "y", entreprise_id: "e" } });
    expect(c).toEqual([{ champ: "salaire_base", avant: "300000", apres: "350000" }]);
  });
  it("création : ne liste que les valeurs renseignées", () => {
    const c = resumerChangements({ action: "INSERT", avant: null, apres: { nom: "Diop", adresse: "", telephone: null, id: "1" } });
    expect(c.map((x) => x.champ)).toEqual(["nom"]);
  });
  it("suppression : lit les valeurs d'avant", () => {
    const c = resumerChangements({ action: "DELETE", avant: { matricule: "DEMO-001" }, apres: null });
    expect(c[0]).toMatchObject({ champ: "matricule", avant: "DEMO-001", apres: "—" });
  });
  it("archivage : affiche la date posée", () => {
    const c = resumerChangements({ action: "ARCHIVE", avant: { archived_at: null }, apres: { archived_at: "2026-11-26T10:00:00Z" } });
    expect(c[0]).toMatchObject({ avant: "—", apres: "2026-11-26T10:00:00Z" });
  });
  it("valeurs longues tronquées, objets sérialisés", () => {
    expect(formaterValeur("a".repeat(300)).length).toBe(118);
    expect(formaterValeur({ a: 1 })).toBe('{"a":1}');
    expect(formaterValeur(undefined)).toBe("—");
  });
  it("le filtre « Au » inclut le jour choisi (borne exclusive J+1)", () => {
    expect(finDeJour("2026-11-30")).toBe("2026-12-01T00:00:00.000Z");
    expect(finDeJour("2026-12-31")).toBe("2027-01-01T00:00:00.000Z");
  });
  it("libellés français, repli sur la valeur brute", () => {
    expect(actionLibelle("ARCHIVE")).toBe("Archivage");
    expect(tableLibelle("employees")).toBe("Employés");
    expect(tableLibelle("inconnue")).toBe("inconnue");
  });
});
