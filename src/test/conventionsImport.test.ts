import { describe, it, expect } from "vitest";
import { DEFAULT_CONVENTIONS } from "@/lib/constants";
import { lignesModele, conventionsDepuisLignes, fusionnerImport, validerCatalogue, COLONNES_MODELE } from "@/lib/conventionsOfficielles";

const enObjets = (m: (string | number)[][]) => m.slice(1).map((l) => Object.fromEntries(COLONNES_MODELE.map((c, i) => [c, l[i]])));

describe("import du barème au format modèle", () => {
  it("le modèle exporté se réimporte à l'identique (aller-retour)", () => {
    const res = conventionsDepuisLignes(enObjets(lignesModele(DEFAULT_CONVENTIONS)));
    expect(res.erreurs).toEqual([]);
    expect(res.conventions.length).toBe(DEFAULT_CONVENTIONS.length);
    expect(res.nbCategories).toBe(DEFAULT_CONVENTIONS.reduce((n, c) => n + c.categories.length, 0));
    expect(validerCatalogue(res.conventions)).toEqual([]);
    const a = DEFAULT_CONVENTIONS[0], b = res.conventions.find((c) => c.nom === a.nom)!;
    expect(b.categories.map((k) => [k.code, k.salaireMinima])).toEqual(a.categories.map((k) => [k.code, k.salaireMinima]));
  });
  it("le modèle vide contient un exemple valide", () => {
    const res = conventionsDepuisLignes(enObjets(lignesModele([])));
    expect(res.erreurs).toEqual([]);
    expect(res.nbCategories).toBe(2);
  });
  it("accepte les en-têtes sans accents, les minima avec espaces et « FCFA »", () => {
    const res = conventionsDepuisLignes([{ convention: "Commerce", secteur: "Commerce", "code categorie": "1A", libelle: "Manoeuvre", statut: "ouvriers", "salaire minimum": "75 000 FCFA" }]);
    expect(res.erreurs).toEqual([]);
    expect(res.conventions[0].categories[0].salaireMinima).toBe(75000);
  });
  it("signale les lignes invalides au lieu de les ignorer", () => {
    const res = conventionsDepuisLignes([
      { Convention: "X", "Code catégorie": "1A", "Salaire minimum (FCFA)": "abc" },
      { Convention: "X", "Code catégorie": "", "Salaire minimum (FCFA)": 5000 },
      { Convention: "", "Code catégorie": "2B", "Salaire minimum (FCFA)": 5000 },
      { Convention: "X", "Code catégorie": "3C", "Salaire minimum (FCFA)": -1 },
    ]);
    expect(res.erreurs).toHaveLength(4);
    expect(res.erreurs[0]).toContain("Ligne 2");
  });
  it("refuse une catégorie en double", () => {
    const res = conventionsDepuisLignes([
      { Convention: "X", "Code catégorie": "1A", "Salaire minimum (FCFA)": 1000 },
      { Convention: "X", "Code catégorie": "1a", "Salaire minimum (FCFA)": 2000 },
    ]);
    expect(res.erreurs).toHaveLength(1);
  });
  it("la fusion remplace les catégories d'une convention existante et ajoute les nouvelles", () => {
    const base = [{ id: "c1", nom: "COMMERCE", secteur: "Commerce", dateSignature: "", description: "d", categories: [{ id: "k1", code: "1A", libelle: "Vieux", statut: "ouvriers", salaireMinima: 1 }] }];
    const imp = conventionsDepuisLignes([
      { Convention: "commerce", "Code catégorie": "1A", Libellé: "Neuf", "Salaire minimum (FCFA)": 80000 },
      { Convention: "NOUVELLE", Secteur: "S", "Code catégorie": "9Z", "Salaire minimum (FCFA)": 90000 },
    ]).conventions;
    const f = fusionnerImport(base, imp);
    expect(f).toHaveLength(2);
    expect(f[0].id).toBe("c1");
    expect(f[0].categories[0]).toMatchObject({ id: "k1", libelle: "Neuf", salaireMinima: 80000 });
    expect(f[0].description).toBe("d");
  });
});
