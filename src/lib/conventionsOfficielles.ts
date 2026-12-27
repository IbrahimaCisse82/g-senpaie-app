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

// ── Import / export du barème au format modèle (Excel ou CSV) ──────────────────────────────────

/** Colonnes du modèle : une ligne par catégorie. */
export const COLONNES_MODELE = ["Convention", "Secteur", "Date de signature", "Description", "Code catégorie", "Libellé", "Statut", "Salaire minimum (FCFA)"] as const;

/** Lignes du modèle à télécharger : en-têtes puis le catalogue donné (ou un exemple si vide). */
export function lignesModele(catalogue: Convention[]): (string | number)[][] {
  const lignes: (string | number)[][] = [[...COLONNES_MODELE]];
  const source: Convention[] = catalogue.length ? catalogue : [{
    id: "", nom: "EXEMPLE CONVENTION", secteur: "Commerce général", dateSignature: "2023-07-01", description: "À remplacer par votre convention",
    categories: [
      { id: "", code: "1A", libelle: "Manœuvre", statut: "ouvriers", salaireMinima: 75000 },
      { id: "", code: "2B", libelle: "Employé qualifié", statut: "employés", salaireMinima: 110000 },
    ],
  }];
  for (const c of source) {
    if (!c.categories.length) lignes.push([c.nom, c.secteur, c.dateSignature || "", c.description, "", "", "", ""]);
    for (const k of c.categories) lignes.push([c.nom, c.secteur, c.dateSignature || "", c.description, k.code, k.libelle, k.statut, k.salaireMinima]);
  }
  return lignes;
}

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const ALIAS: Record<string, string[]> = {
  nom: ["convention", "nom", "convention collective"],
  secteur: ["secteur", "secteur d activite"],
  dateSignature: ["date de signature", "date signature", "signature"],
  description: ["description"],
  code: ["code categorie", "code", "categorie"],
  libelle: ["libelle", "intitule", "designation"],
  statut: ["statut"],
  minima: ["salaire minimum fcfa", "salaire minimum", "salaire minima", "minimum", "minima", "salaire"],
};
const trouver = (ligne: Record<string, string | number>, cle: keyof typeof ALIAS): string | number => {
  for (const [h, v] of Object.entries(ligne)) if (ALIAS[cle].includes(norm(h))) return v;
  return "";
};
const nombre = (v: string | number): number => {
  if (typeof v === "number") return v;
  const n = Number(String(v).replace(/[\s\u00a0]/g, "").replace(/f?cfa$/i, "").replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};

export interface ResultatImport { conventions: Convention[]; erreurs: string[]; nbCategories: number }

/** Transforme les lignes lues dans le fichier (un objet par ligne, clés = en-têtes) en conventions. Ne rejette rien en silence. */
export function conventionsDepuisLignes(lignes: Record<string, string | number>[]): ResultatImport {
  const erreurs: string[] = [];
  const parCle = new Map<string, Convention>();
  let nbCategories = 0;
  lignes.forEach((l, i) => {
    const n = i + 2; // ligne Excel (1 = en-têtes)
    const nom = String(trouver(l, "nom")).trim();
    if (!nom) { erreurs.push(`Ligne ${n} : nom de convention manquant`); return; }
    const cle = cleConvention(nom);
    let cc = parCle.get(cle);
    if (!cc) {
      cc = { id: "", nom: nom.toUpperCase().replace(/\s+/g, "_"), secteur: String(trouver(l, "secteur")).trim(), dateSignature: String(trouver(l, "dateSignature")).trim(), description: String(trouver(l, "description")).trim(), categories: [] };
      parCle.set(cle, cc);
    }
    const code = String(trouver(l, "code")).trim();
    const minRaw = trouver(l, "minima");
    if (!code && String(minRaw).trim() === "") return; // convention sans catégorie
    if (!code) { erreurs.push(`Ligne ${n} : code catégorie manquant`); return; }
    const minima = nombre(minRaw);
    if (!Number.isFinite(minima) || minima < 0) { erreurs.push(`Ligne ${n} (${code}) : salaire minimum invalide`); return; }
    if (cc.categories.some((k) => cleCategorie(k.code) === cleCategorie(code))) { erreurs.push(`Ligne ${n} : catégorie ${code} en double dans ${nom}`); return; }
    cc.categories.push({ id: "", code, libelle: String(trouver(l, "libelle")).trim() || code, statut: String(trouver(l, "statut")).trim() || "employés", salaireMinima: Math.round(minima) });
    nbCategories++;
  });
  return { conventions: [...parCle.values()], erreurs, nbCategories };
}

/** Intègre les conventions importées dans le brouillon : même convention (par nom) = ses catégories sont remplacées par celles du fichier. */
export function fusionnerImport(brouillon: Convention[], importees: Convention[]): Convention[] {
  const res = brouillon.map((c) => ({ ...c, categories: [...c.categories] }));
  for (const imp of importees) {
    const i = res.findIndex((c) => cleConvention(c.nom) === cleConvention(imp.nom));
    if (i < 0) { res.push(imp); continue; }
    const ancien = res[i];
    const ancCats = new Map(ancien.categories.map((k) => [cleCategorie(k.code), k]));
    res[i] = {
      ...ancien,
      secteur: imp.secteur || ancien.secteur,
      dateSignature: imp.dateSignature || ancien.dateSignature,
      description: imp.description || ancien.description,
      categories: imp.categories.length ? imp.categories.map((k) => ({ ...k, id: ancCats.get(cleCategorie(k.code))?.id ?? "" })) : ancien.categories,
    };
  }
  return res;
}

// ── Visibilité : une entreprise ne voit que sa convention activée ──────────────────────────────

/**
 * Conventions affichées à l'entreprise : celle qu'elle a choisie, ses propres conventions (hors catalogue officiel)
 * et celles qu'utilisent déjà ses salariés (pour ne rien casser). Les autres restent en base mais sont masquées.
 */
export function conventionsVisibles(locales: Convention[], officielles: Convention[], choisie: string | undefined, utilisees: string[]): Convention[] {
  const noms = new Set(officielles.map((c) => cleConvention(c.nom)));
  const choix = choisie ? cleConvention(choisie) : "";
  const util = new Set(utilisees.filter(Boolean).map(cleConvention));
  return locales.filter((c) => {
    const k = cleConvention(c.nom);
    return !noms.has(k) || k === choix || util.has(k);
  });
}

/** Liste proposée dans la fiche entreprise : le catalogue officiel plus les conventions propres de l'entreprise. */
export function conventionsAChoisir(officielles: Convention[], locales: Convention[]): Convention[] {
  const noms = new Set(officielles.map((c) => cleConvention(c.nom)));
  return [...officielles, ...locales.filter((c) => !noms.has(cleConvention(c.nom)))];
}
