import type { Contrat } from "@/hooks/useRH";

/**
 * Règle : aucun bulletin ne peut être généré pour un salarié sans contrat valide.
 * Un contrat est valide pour un mois s'il couvre au moins un jour de ce mois :
 * date de début ≤ dernier jour du mois et (pas de date de fin ou date de fin ≥ premier jour du mois).
 * `mois` est indexé à partir de 0 (janvier = 0).
 */
const iso = (a: number, m: number, j: number) => `${a}-${String(m + 1).padStart(2, "0")}-${String(j).padStart(2, "0")}`;

export function contratValidePour(contrats: Pick<Contrat, "matricule" | "dateDebut" | "dateFin">[], matricule: string, mois: number, annee: number): boolean {
  const premier = iso(annee, mois, 1);
  const dernier = iso(annee, mois, new Date(annee, mois + 1, 0).getDate());
  return contrats.some((c) => c.matricule === matricule && !!c.dateDebut && c.dateDebut <= dernier && (!c.dateFin || c.dateFin >= premier));
}

/** Salariés (matricule + nom) sans contrat valide pour le mois. */
export function sansContratValide<T extends { matricule: string; prenom: string; nom: string }>(
  salaries: T[], contrats: Pick<Contrat, "matricule" | "dateDebut" | "dateFin">[], mois: number, annee: number, exemptes: (matricule: string) => boolean = () => false,
): T[] {
  return salaries.filter((s) => !exemptes(s.matricule) && !contratValidePour(contrats, s.matricule, mois, annee));
}
