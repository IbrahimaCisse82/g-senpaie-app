import { describe, it, expect } from "vitest";
import { buildAlerts } from "@/lib/alerts";
import { SMIG_MENSUEL } from "@/lib/constants";
import type { Conge, Contrat } from "@/hooks/useRH";

const emp = (matricule: string, prenom: string, salaireBase: number, brut = salaireBase) =>
  ({ matricule, prenom, nom: "Test", salaireBase, paie: { brut } }) as never;

const totaux = (brut: number, ch: number) => ({ brut, net: brut * 0.8, ch, mass: brut + ch });
const jours = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const contrat = (p: Partial<Contrat>): Contrat => ({
  id: "c", matricule: "E1", type: "CDI", dateDebut: "2020-01-01", dateFin: null, periodeEssaiMois: 0,
  lieuTravail: "", remuneration: 0, clausesParticulieres: "", ...p,
}) as Contrat;

describe("alertes du tableau de bord", () => {
  it("aucune alerte quand tout est en règle", () => {
    expect(buildAlerts([emp("E1", "Awa", 200000)], totaux(200000, 40000))).toEqual([]);
  });

  it("signale les salariés sous le SMIG (danger) avec leurs prénoms", () => {
    const a = buildAlerts([emp("E1", "Awa", SMIG_MENSUEL - 1), emp("E2", "Moussa", 300000)], totaux(300000, 60000));
    expect(a).toHaveLength(1);
    expect(a[0].type).toBe("danger");
    expect(a[0].message).toContain("1 employé sous le SMIG");
    expect(a[0].message).toContain("Awa");
    expect(a[0].message).not.toContain("Moussa");
  });

  it("le SMIG exact n'est pas une alerte", () => {
    expect(buildAlerts([emp("E1", "Awa", SMIG_MENSUEL)], totaux(SMIG_MENSUEL, 10000))).toEqual([]);
  });

  it("signale le plafond IPRES RG à partir de 432 000 F de brut", () => {
    const a = buildAlerts([emp("E1", "A", 500000, 432000), emp("E2", "B", 500000, 431999)], totaux(800000, 100000));
    expect(a.find((x) => x.id.startsWith("ipres"))?.message).toContain("1 employé au plafond IPRES");
  });

  it("alerte d'information quand les charges patronales dépassent 30 % du brut", () => {
    const e = [emp("E1", "A", 200000)];
    expect(buildAlerts(e, totaux(100000, 30000)).some((x) => x.id.startsWith("charges"))).toBe(false);
    const a = buildAlerts(e, totaux(100000, 30001));
    expect(a.find((x) => x.id.startsWith("charges"))?.type).toBe("info");
  });

  it("ne divise pas par zéro quand la masse brute est nulle", () => {
    expect(() => buildAlerts([], totaux(0, 0))).not.toThrow();
  });

  it("CDD : alerte sous 60 jours, pas au-delà ni dans le passé", () => {
    const e = [emp("E1", "Awa", 200000)];
    const proche = contrat({ type: "CDD", dateFin: jours(30) });
    const loin = contrat({ type: "CDD", dateFin: jours(90) });
    const passe = contrat({ type: "CDD", dateFin: jours(-5) });
    expect(buildAlerts(e, totaux(200000, 40000), [], [proche]).some((x) => x.id.startsWith("cdd"))).toBe(true);
    expect(buildAlerts(e, totaux(200000, 40000), [], [loin, passe]).some((x) => x.id.startsWith("cdd"))).toBe(false);
  });

  it("un CDI avec une date de fin ne déclenche pas l'alerte CDD", () => {
    const a = buildAlerts([], totaux(1, 0), [], [contrat({ type: "CDI", dateFin: jours(10) })]);
    expect(a.some((x) => x.id.startsWith("cdd"))).toBe(false);
  });

  it("fin de période d'essai sous 60 jours", () => {
    const d = new Date(); d.setMonth(d.getMonth() - 2); d.setDate(d.getDate() - 0);
    const c = contrat({ dateDebut: d.toISOString().slice(0, 10), periodeEssaiMois: 3 });
    const a = buildAlerts([emp("E1", "Awa", 200000)], totaux(200000, 40000), [], [c]);
    expect(a.some((x) => x.id.startsWith("essai"))).toBe(true);
    const sans = contrat({ dateDebut: d.toISOString().slice(0, 10), periodeEssaiMois: 0 });
    expect(buildAlerts([], totaux(1, 0), [], [sans]).some((x) => x.id.startsWith("essai"))).toBe(false);
  });

  it("congés en attente : seules les demandes sont comptées", () => {
    const c = (statut: Conge["statut"]) => ({ id: statut, matricule: "E1", type: "paye", dateDebut: "", dateFin: "", jours: 1, statut, motif: "" }) as Conge;
    const a = buildAlerts([], totaux(1, 0), [c("demande"), c("demande"), c("valide"), c("refuse")]);
    expect(a.find((x) => x.id.startsWith("conges"))?.message).toContain("2 demandes");
  });
});
