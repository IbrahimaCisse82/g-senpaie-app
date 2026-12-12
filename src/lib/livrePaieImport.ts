/** Lecture de l'onglet « Livre de paie » d'un classeur Excel (historique des bulletins). */
import { LIVRE_COLONNES, normaliserLigne, type LigneLivre } from "./livrePaie";

const valeur = (v: unknown): unknown => {
  if (v && typeof v === "object" && !(v instanceof Date) && "result" in v) return (v as { result: unknown }).result;
  return v;
};
const iso = (v: unknown): string => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? "").slice(0, 10));

export async function lireLivreDePaie(buffer: ArrayBuffer): Promise<LigneLivre[]> {
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(buffer); } catch { throw new Error("Fichier illisible : utilisez un classeur .xlsx."); }
  const ws = wb.worksheets.find((w) => w.name.toLowerCase().includes("livre de paie"));
  if (!ws) throw new Error("Onglet « Livre de paie » introuvable dans ce fichier.");
  const rows: unknown[][] = [];
  ws.eachRow({ includeEmpty: false }, (row) => {
    const vals: unknown[] = [];
    for (let i = 1; i <= ws.columnCount; i++) vals.push(valeur(row.getCell(i).value));
    rows.push(vals);
  });
  const entete = (rows[0] ?? []).map((h) => String(h ?? "").trim());
  const idx = LIVRE_COLONNES.map(([, lib]) => entete.indexOf(lib));
  const manquantes = LIVRE_COLONNES.filter((_, i) => idx[i] < 0 && i < 47).map((c) => c[1]);
  if (manquantes.length) throw new Error(`Colonnes manquantes : ${manquantes.join(", ")}`);
  return rows.slice(1).filter((r) => r[idx[1]]).map((r) => {
    const o: Record<string, unknown> = {};
    LIVRE_COLONNES.forEach(([k], i) => { o[k] = idx[i] >= 0 ? r[idx[i]] : undefined; });
    o.periode = iso(o.periode);
    return normaliserLigne(o);
  });
}
