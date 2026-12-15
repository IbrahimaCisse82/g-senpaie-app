import type { Employee } from "@/lib/payroll";
import { telechargerXlsx, lireFeuille, type Cellule } from "@/lib/xlsxIO";
import { EMPTY_EMPLOYEE } from "@/lib/constants";
import { normaliserStatut, normaliserSituation, STATUTS } from "./payroll";

/** Colonnes du modèle d'import (libellé → clé Employee) */
export const IMPORT_COLUMNS: { header: string; key: keyof Employee; type: "text" | "number" | "bool" }[] = [
  { header: "Matricule", key: "matricule", type: "text" },
  { header: "Prenom", key: "prenom", type: "text" },
  { header: "Nom", key: "nom", type: "text" },
  { header: "Sexe (M/F)", key: "sexe", type: "text" },
  { header: "Date naissance (AAAA-MM-JJ)", key: "dateNaissance", type: "text" },
  { header: "Telephone", key: "telephone", type: "text" },
  { header: "Email", key: "email", type: "text" },
  { header: "Situation famille", key: "situationFamille", type: "text" },
  { header: "Femmes", key: "femmes", type: "number" },
  { header: "Enfants", key: "enfants", type: "number" },
  { header: "Fonction", key: "fonction", type: "text" },
  { header: "Convention", key: "convention", type: "text" },
  { header: "Categorie", key: "categorie", type: "text" },
  { header: "Statut", key: "statut", type: "text" },
  { header: "Contrat", key: "contrat", type: "text" },
  { header: "Date entree (AAAA-MM-JJ)", key: "dateEntree", type: "text" },
  { header: "Salaire de base", key: "salaireBase", type: "number" },
  { header: "Sursalaire", key: "sursalaire", type: "number" },
  { header: "Conjoint sans revenus (Oui/Non)", key: "conjointSansRevenu", type: "bool" },
];

export interface ImportRowError { ligne: number; message: string }
export interface ImportResult { employees: Employee[]; errors: ImportRowError[] }

const num = (v: unknown): number => {
  if (typeof v === "number") return isFinite(v) ? v : 0;
  const n = Number(String(v ?? "").replace(/[^0-9.,-]/g, "").replace(/\s/g, "").replace(",", "."));
  return isFinite(n) ? n : 0;
};

const txt = (v: unknown): string => String(v ?? "").trim();

/** Normalise une date Excel (serial ou texte) en AAAA-MM-JJ */
const toDate = (v: unknown): string => {
  if (v == null || v === "") return "";
  if (typeof v === "number") {
    // Date sérielle Excel (époque 1899-12-30) → AAAA-MM-JJ
    const d = new Date(Math.round((v - 25569) * 86400 * 1000));
    if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  const s = txt(v);
  const fr = s.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (fr) return `${fr[3]}-${fr[2]}-${fr[1]}`;
  return s;
};

/** Génère et télécharge le fichier modèle d'import */
export async function downloadImportTemplate() {
  const headers = IMPORT_COLUMNS.map((c) => c.header);
  const example = [
    "EMP001", "Fatou", "Diop", "F", "1992-04-15", "770000000", "fatou.diop@exemple.sn",
    "Marié(e)", 0, 2, "Comptable", "COMMERCE", "M1", "employés", "CDI", "2020-01-06", 250000, 50000, "Non",
  ];
  await telechargerXlsx("modele_import_employes.xlsx", "Employés", [headers, example]);
}

/** Exporte la liste des employés au format Excel */
export async function exportEmployeesXlsx(employees: Employee[]) {
  const lignes: Cellule[][] = [
    IMPORT_COLUMNS.map((c) => c.header),
    ...employees.map((e) => IMPORT_COLUMNS.map((c) => (c.type === "bool" ? (e[c.key] ? "Oui" : "Non") : (e[c.key] ?? "")) as string | number)),
  ];
  await telechargerXlsx(`employes_${new Date().toISOString().slice(0, 10)}.xlsx`, "Employés", lignes);
}

/** Parse un fichier Excel/CSV en employés, avec contrôles de cohérence */
export async function parseEmployeeFile(file: Pick<File, "name" | "type" | "text" | "arrayBuffer">, existingMats: string[] = []): Promise<ImportResult> {
  const raw: Record<string, unknown>[] = await lireFeuille(file);

  const employees: Employee[] = [];
  const errors: ImportRowError[] = [];
  const seen = new Set(existingMats.map((m) => m.toUpperCase()));

  raw.forEach((row, i) => {
    const ligne = i + 2;
    const get = (header: string) => {
      const found = Object.keys(row).find((k) => k.trim().toLowerCase() === header.trim().toLowerCase());
      return found ? row[found] : "";
    };
    const emp: Employee = { ...EMPTY_EMPLOYEE };
    for (const col of IMPORT_COLUMNS) {
      const v = get(col.header);
      if (col.type === "bool") (emp[col.key] as boolean) = /^(oui|o|yes|y|true|vrai|1|x)$/i.test(txt(v));
      else if (col.type === "number") (emp[col.key] as number) = num(v);
      else (emp[col.key] as string) = txt(v);
    }
    emp.dateNaissance = toDate(get("Date naissance (AAAA-MM-JJ)"));
    emp.dateEntree = toDate(get("Date entree (AAAA-MM-JJ)"));
    emp.sexe = emp.sexe.toUpperCase().startsWith("F") ? "F" : "M";
    // Valeurs canoniques : « Cadre », « CADRES », « Mariée »… sont reconnues par le moteur de paie
    emp.statut = normaliserStatut(emp.statut) || "employés";
    emp.situationFamille = normaliserSituation(emp.situationFamille) || "Célibataire";
    // La case « conjoint sans revenus » n'a de sens que pour un(e) marié(e) (CGI art. 174 §3)
    if (emp.conjointSansRevenu && emp.situationFamille !== "Marié(e)") emp.conjointSansRevenu = false;
    if (emp.statut && !(STATUTS as readonly string[]).includes(emp.statut)) {
      errors.push({ ligne, message: `${emp.matricule || "?"} : statut « ${emp.statut} » inconnu (attendu : ${STATUTS.join(", ")})` }); return;
    }

    if (!emp.matricule) { errors.push({ ligne, message: "Matricule manquant" }); return; }
    if (!emp.nom || !emp.prenom) { errors.push({ ligne, message: `${emp.matricule} : nom ou prénom manquant` }); return; }
    if (!emp.dateEntree) { errors.push({ ligne, message: `${emp.matricule} : date d'entrée manquante` }); return; }
    if (seen.has(emp.matricule.toUpperCase())) { errors.push({ ligne, message: `${emp.matricule} : matricule en doublon` }); return; }
    if (emp.salaireBase <= 0) { errors.push({ ligne, message: `${emp.matricule} : salaire de base invalide` }); return; }

    seen.add(emp.matricule.toUpperCase());
    employees.push(emp);
  });

  return { employees, errors };
}
