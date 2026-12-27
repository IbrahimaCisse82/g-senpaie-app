import type { Convention, ConventionCategory } from "@/lib/payroll";

/** Clé de rapprochement d'une convention : insensible à la casse, aux espaces et aux « _ ». */
export const cleConvention = (nom: string) => nom.toUpperCase().replace(/[\s_]+/g, " ").trim();
/** Clé de rapprochement d'une catégorie : son code. */
export const cleCategorie = (code: string) => code.toUpperCase().replace(/[\s_]+/g, " ").trim();

export interface PlanSynchro {
  /** Conventions du catalogue absentes de l'entreprise (avec toutes leurs catégories). */
  conventionsAjouter: Convention[];
  /** Conventions de l'entreprise dont les informations générales diffèrent du catalogue. */
  conventionsMaj: { id: string; patch: Partial<Pick<Convention, "secteur" | "dateSignature" | "description">> }[];
  /** Catégories absentes d'une convention existante. */
  categoriesAjouter: { conventionId: string; cat: ConventionCategory }[];
  /** Catégories existantes dont le libellé, le statut ou le minimum diffèrent du catalogue. */
  categoriesMaj: { id: string; patch: Partial<Pick<ConventionCategory, "libelle" | "statut" | "salaireMinima">> }[];
  nbModifications: number;
}

/**
 * Calcule ce qu'il faut appliquer pour aligner une entreprise sur le catalogue officiel.
 * Règle de sécurité : on ajoute et on met à jour, on ne supprime JAMAIS rien (conventions et catégories propres au client conservées).
 */
export function planSynchronisation(locales: Convention[], officielles: Convention[]): PlanSynchro {
  const plan: PlanSynchro = { conventionsAjouter: [], conventionsMaj: [], categoriesAjouter: [], categoriesMaj: [], nbModifications: 0 };
  const parNom = new Map(locales.map((c) => [cleConvention(c.nom), c]));
  for (const off of officielles) {
    const loc = parNom.get(cleConvention(off.nom));
    if (!loc) { plan.conventionsAjouter.push(off); continue; }
    const patch: PlanSynchro["conventionsMaj"][number]["patch"] = {};
    if ((off.secteur ?? "") !== (loc.secteur ?? "")) patch.secteur = off.secteur;
    if ((off.dateSignature ?? "") !== (loc.dateSignature ?? "")) patch.dateSignature = off.dateSignature;
    if ((off.description ?? "") !== (loc.description ?? "")) patch.description = off.description;
    if (Object.keys(patch).length) plan.conventionsMaj.push({ id: loc.id, patch });
    const parCode = new Map(loc.categories.map((c) => [cleCategorie(c.code), c]));
    for (const cat of off.categories) {
      const lc = parCode.get(cleCategorie(cat.code));
      if (!lc) { plan.categoriesAjouter.push({ conventionId: loc.id, cat }); continue; }
      const p: PlanSynchro["categoriesMaj"][number]["patch"] = {};
      if (cat.libelle !== lc.libelle) p.libelle = cat.libelle;
      if (cat.statut !== lc.statut) p.statut = cat.statut;
      if (+cat.salaireMinima !== +lc.salaireMinima) p.salaireMinima = +cat.salaireMinima;
      if (Object.keys(p).length) plan.categoriesMaj.push({ id: lc.id, patch: p });
    }
  }
  plan.nbModifications = plan.conventionsAjouter.length + plan.conventionsMaj.length + plan.categoriesAjouter.length + plan.categoriesMaj.length;
  return plan;
}

/** Contrôle d'un catalogue avant publication : renvoie la liste des erreurs bloquantes. */
export function validerCatalogue(catalogue: Convention[]): string[] {
  const erreurs: string[] = [];
  const noms = new Set<string>();
  for (const c of catalogue) {
    const nom = cleConvention(c.nom);
    if (!nom) { erreurs.push("Une convention n'a pas de nom."); continue; }
    if (noms.has(nom)) erreurs.push(`La convention « ${c.nom} » apparaît deux fois.`);
    noms.add(nom);
    const codes = new Set<string>();
    for (const k of c.categories) {
      const code = cleCategorie(k.code);
      if (!code) erreurs.push(`${c.nom} : une catégorie n'a pas de code.`);
      else if (codes.has(code)) erreurs.push(`${c.nom} : la catégorie « ${k.code} » apparaît deux fois.`);
      codes.add(code);
      if (!(+k.salaireMinima >= 0) || Number.isNaN(+k.salaireMinima)) erreurs.push(`${c.nom} / ${k.code} : le minimum doit être un montant positif.`);
    }
  }
  return erreurs;
}
