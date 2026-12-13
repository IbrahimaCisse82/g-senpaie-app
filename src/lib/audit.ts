// Présentation du journal d'audit (la consignation elle-même est faite par la base, voir migration 20261126090000).

export interface AuditEntry {
  id: number;
  entreprise_id: string;
  user_id: string | null;
  action: string;
  table_name: string;
  row_id: string | null;
  avant: Record<string, unknown> | null;
  apres: Record<string, unknown> | null;
  created_at: string;
}

export const AUDIT_PAGE_SIZE = 25;

export const AUDIT_TABLES: Record<string, string> = {
  employees: "Employés",
  payroll_params: "Paramètres de paie",
  entreprises: "Entreprise",
  entreprise_members: "Équipe & rôles",
  conges: "Congés",
  contrats: "Contrats",
  avances_pret: "Avances & prêts",
  bulletins_mois: "Bulletins clôturés",
  payroll_history: "Historique de paie",
  conventions: "Conventions",
  convention_categories: "Catégories de convention",
};

export const AUDIT_ACTIONS: Record<string, string> = {
  INSERT: "Création",
  UPDATE: "Modification",
  DELETE: "Suppression",
  ARCHIVE: "Archivage",
  RESTORE: "Restauration",
};

export const tableLibelle = (t: string) => AUDIT_TABLES[t] ?? t;
export const actionLibelle = (a: string) => AUDIT_ACTIONS[a] ?? a;

export interface Changement { champ: string; avant: string; apres: string }

const CHAMPS_TECHNIQUES = new Set(["id", "user_id", "entreprise_id", "created_at", "updated_at"]);

export function formaterValeur(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "object") return JSON.stringify(v);
  const s = String(v);
  return s.length > 120 ? s.slice(0, 117) + "…" : s;
}

/** Liste lisible des champs touchés : création et suppression montrent les valeurs non vides, une modification montre avant → après. */
export function resumerChangements(e: Pick<AuditEntry, "action" | "avant" | "apres">): Changement[] {
  const avant = e.avant ?? {}, apres = e.apres ?? {};
  const champs = Array.from(new Set([...Object.keys(avant), ...Object.keys(apres)])).filter((c) => !CHAMPS_TECHNIQUES.has(c));
  return champs
    .filter((c) => (e.action === "INSERT" ? apres[c] != null && apres[c] !== "" : e.action === "DELETE" ? avant[c] != null && avant[c] !== "" : true))
    .map((champ) => ({ champ, avant: formaterValeur(avant[champ]), apres: formaterValeur(apres[champ]) }));
}

/** Borne haute exclusive d'un filtre « jusqu'au » (le jour choisi est inclus). */
export function finDeJour(dateIso: string): string {
  const d = new Date(dateIso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString();
}
