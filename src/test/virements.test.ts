import { describe, it, expect } from "vitest";
import { construireVirements, virementsCsv, ribValide, ibanValide } from "@/lib/virements";
import type { Employee } from "@/lib/payroll";

const emp = (o: Partial<Employee> & { net: number }) => ({ matricule: "M1", prenom: "Awa", nom: "Diop", ...o, paie: { net: o.net } }) as unknown as Employee & { paie: { net: number } };
const IBAN_OK = "SN08SN0100152000048500003035"; // exemple public de IBAN sénégalais (modulo 97 valide)

describe("RIB / IBAN", () => {
  it("accepte un IBAN valide, espaces et casse ignorés", () => {
    expect(ibanValide(IBAN_OK)).toBe(true);
    expect(ribValide("sn08 sn01 0015 2000 0485 0000 3035")).toBe(true);
  });
  it("refuse un IBAN dont la clé est fausse", () => {
    expect(ribValide("SN09SN0100152000048500003035")).toBe(false);
  });
  it("accepte un RIB national de 24 caractères, refuse les autres longueurs", () => {
    expect(ribValide("SN0100152000048500003035")).toBe(true);
    expect(ribValide("12345")).toBe(false);
  });
  it("vide = non renseigné (valide)", () => expect(ribValide("  ")).toBe(true));
});

describe("fichier de virements", () => {
  it("inclut les virements valides et signale les exclus avec leur motif", () => {
    const r = construireVirements([
      emp({ matricule: "A", net: 250000.4, rib: IBAN_OK, banque: "CBAO" }),
      emp({ matricule: "B", net: 100000 }),                                   // RIB manquant
      emp({ matricule: "C", net: 100000, rib: "XX" }),                        // RIB invalide
      emp({ matricule: "D", net: 100000, modePaiement: "especes" }),          // hors virement : ni inclus ni signalé
      emp({ matricule: "E", net: 0, rib: IBAN_OK }),                          // net nul
    ], "Salaire Décembre 2026");
    expect(r.lignes.map((l) => l.matricule)).toEqual(["A"]);
    expect(r.total).toBe(250000);
    expect(r.exclus.map((x) => [x.matricule, x.motif])).toEqual([["B", "RIB manquant"], ["C", "RIB invalide"], ["E", "Net à payer nul ou négatif"]]);
  });
  it("CSV : BOM, séparateur ;, total, neutralisation des formules", () => {
    const r = construireVirements([emp({ matricule: "A", prenom: "=CMD()", net: 1000, rib: IBAN_OK })], "Salaire");
    const csv = virementsCsv(r);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain('"\'=CMD() Diop"');
    expect(csv.split("\r\n").pop()).toContain('"TOTAL"');
  });
});
