import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { normaliserParams, appliquerTauxOfficiels } from "@/lib/payroll";
import type { Employee, PayrollParams, Entreprise, Convention, ConventionCategory } from "@/lib/payroll";
import { DEFAULT_PARAMS, DEFAULT_ENTREPRISE, DEFAULT_CONVENTIONS } from "@/lib/constants";
import { toast } from "@/hooks/use-toast";

// ── Error handler ──
function handleError(context: string, error: unknown) {
  console.error(`[${context}]`, error);
  toast({
    title: "Erreur",
    description: `${context} : ${(error as { message?: string } | null)?.message || "Erreur inconnue"}`,
    variant: "destructive",
  });
}

// ── Helpers: convert between DB snake_case and app camelCase ──
function dbToEmployee(row: Record<string, unknown> & { [k: string]: unknown }): Employee {
  return {
    dbId: row.id as string,
    matricule: row.matricule as string,
    prenom: row.prenom as string,
    nom: row.nom as string,
    sexe: (row.sexe as "M" | "F") || "M",
    dateNaissance: (row.date_naissance as string) || "",
    lieuNaissance: (row.lieu_naissance as string) || "",
    nationalite: (row.nationalite as string) || "Sénégalaise",
    adresse: (row.adresse as string) || "",
    telephone: (row.telephone as string) || "",
    email: (row.email as string) || "",
    modePaiement: ((row.mode_paiement as string) || "virement") as "virement" | "especes" | "cheque",
    banque: (row.banque as string) || "",
    rib: (row.rib as string) || "",
    situationFamille: (row.situation_famille as string) || "Célibataire",
    femmes: Number(row.femmes) || 0,
    conjointSansRevenu: row.conjoint_sans_revenu === true,
    numeroCni: (row.numero_cni as string) || "",
    filiationPere: (row.filiation_pere as string) || "",
    filiationMere: (row.filiation_mere as string) || "",
    residence: (row.residence as string) || "",
    enfants: Number(row.enfants) || 0,
    fonction: row.fonction as string,
    convention: (row.convention as string) || "",
    categorie: (row.categorie as string) || "",
    statut: (row.statut as string) || "employés",
    contrat: (row.contrat as string) || "CDI",
    dateEntree: row.date_entree as string,
    salaireBase: Number(row.salaire_base) || 0,
    sursalaire: Number(row.sursalaire) || 0,
    heuresAbsence: Number(row.heures_absence) || 0,
    heuresAbsMaladie: Number(row.heures_abs_maladie) || 0,
    tauxMaladie: Number(row.taux_maladie) || 0,
    nbPaniers: Number(row.nb_paniers) || 0,
    hs115: Number(row.hs115) || 0,
    hs140: Number(row.hs140) || 0,
    hs160: Number(row.hs160) || 0,
    hs200: Number(row.hs200) || 0,
    avanceTabaski: Number(row.avance_tabaski) || 0,
    avanceCaisse: Number(row.avance_caisse) || 0,
    avanceFinanciere: Number(row.avance_financiere) || 0,
    retCooperative: Number(row.ret_cooperative) || 0,
    fraisMedicaux: Number(row.frais_medicaux) || 0,
    indKilometrique: Number(row.ind_kilometrique) || 0,
    gratification: Number((row as Record<string, unknown>).gratification) || 0,
    regulIR: Number((row as Record<string, unknown>).regul_ir) || 0,
    dateSortie: (row.date_sortie as string) || "",
    motifSortie: (row.motif_sortie as string) || "",
  };
}

function employeeToDb(emp: Employee, userId: string, entrepriseId: string) {
  return {
    user_id: userId,
    entreprise_id: entrepriseId,
    matricule: emp.matricule,
    prenom: emp.prenom,
    nom: emp.nom,
    sexe: emp.sexe,
    date_naissance: emp.dateNaissance,
    lieu_naissance: emp.lieuNaissance,
    nationalite: emp.nationalite,
    adresse: emp.adresse,
    telephone: emp.telephone,
    email: emp.email,
    mode_paiement: emp.modePaiement || "virement",
    banque: emp.banque || "",
    rib: (emp.rib || "").replace(/\s+/g, "").toUpperCase(),
    situation_famille: emp.situationFamille,
    femmes: emp.femmes,
    conjoint_sans_revenu: !!emp.conjointSansRevenu,
    numero_cni: emp.numeroCni || "",
    filiation_pere: emp.filiationPere || "",
    filiation_mere: emp.filiationMere || "",
    residence: emp.residence || "",
    enfants: emp.enfants,
    fonction: emp.fonction,
    convention: emp.convention,
    categorie: emp.categorie,
    statut: emp.statut,
    contrat: emp.contrat,
    date_entree: emp.dateEntree,
    salaire_base: emp.salaireBase,
    sursalaire: emp.sursalaire,
    heures_absence: emp.heuresAbsence,
    heures_abs_maladie: emp.heuresAbsMaladie,
    taux_maladie: emp.tauxMaladie,
    nb_paniers: emp.nbPaniers,
    hs115: emp.hs115,
    hs140: emp.hs140,
    hs160: emp.hs160,
    hs200: emp.hs200,
    avance_tabaski: emp.avanceTabaski,
    avance_caisse: emp.avanceCaisse,
    avance_financiere: emp.avanceFinanciere,
    ret_cooperative: emp.retCooperative,
    frais_medicaux: emp.fraisMedicaux,
    ind_kilometrique: emp.indKilometrique,
    gratification: emp.gratification || 0,
    regul_ir: emp.regulIR || 0,
    date_sortie: emp.dateSortie || null,
    motif_sortie: emp.motifSortie || null,
  };
}

/** Erreur PostgREST / Postgres signalant que les colonnes gratification / regul_ir n'existent pas encore */
export function colonnePrimesAbsente(error: { code?: string; message?: string }): boolean {
  return (error.code === "PGRST204" || error.code === "42703") && /gratification|regul_ir|mode_paiement|banque|\brib\b/.test(error.message || "");
}

// ══════════════════════════════════════════════════════════════
// useEmployees
// ══════════════════════════════════════════════════════════════
export function useEmployees(userId: string | undefined, entrepriseId: string | null) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [archived, setArchived] = useState<(Employee & { archivedAt: string })[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchEmployees = useCallback(async () => {
    if (!entrepriseId) return;
    const { data, error } = await supabase.from("employees").select("*").eq("entreprise_id" as never, entrepriseId as never);
    if (error) { handleError("Chargement des employés", error); setLoading(false); return; }
    if (data) {
      const lignes = data as unknown as ({ archived_at?: string | null } & Record<string, unknown>)[];
      setEmployees(lignes.filter((r) => !r.archived_at).map(dbToEmployee));
      setArchived(lignes.filter((r) => !!r.archived_at).map((r) => ({ ...dbToEmployee(r), archivedAt: String(r.archived_at) })));
    }
    setLoading(false);
  }, [entrepriseId]);

  useEffect(() => { fetchEmployees(); }, [fetchEmployees]);

  const saveEmployee = useCallback(async (emp: Employee, isNew: boolean) => {
    if (!userId || !entrepriseId) return;
    const row = employeeToDb(emp, userId, entrepriseId);
    const envoyer = (r: typeof row) => isNew
      ? supabase.from("employees").insert(r as never)
      : supabase.from("employees").update(r as never).eq("entreprise_id" as never, entrepriseId as never).eq("matricule", emp.matricule);
    let { error } = await envoyer(row);
    // Base pas encore mise à jour (colonnes gratification / regul_ir absentes) : on enregistre le reste de la fiche
    if (error && colonnePrimesAbsente(error)) {
      const { gratification: _g, regul_ir: _r, mode_paiement: _m, banque: _b, rib: _rb, ...sansPrimes } = row;
      ({ error } = await envoyer(sansPrimes as typeof row));
      if (!error && ((emp.gratification || 0) !== 0 || (emp.regulIR || 0) !== 0 || !!emp.rib || !!emp.banque)) {
        toast({ title: "Mise à jour de la base requise", description: "La gratification, la régularisation IR ou les coordonnées bancaires n'ont pas été enregistrées : appliquez la mise à jour de la base de données (migration « primes et régularisation »).", variant: "destructive" });
      }
    }
    if (error) { handleError("Sauvegarde employé", error); return; }
    await fetchEmployees();
  }, [userId, entrepriseId, fetchEmployees]);

  // Aucune suppression physique : la fiche est archivée (historique de paie et audit conservés).
  const changerArchivage = useCallback(async (matricule: string, archive: boolean, libelle: string) => {
    if (!entrepriseId) return;
    const { error } = await supabase.from("employees").update({ archived_at: archive ? new Date().toISOString() : null } as never)
      .eq("entreprise_id" as never, entrepriseId as never).eq("matricule", matricule);
    if (error) { handleError(libelle, error); return; }
    await fetchEmployees();
  }, [entrepriseId, fetchEmployees]);
  const archiveEmployee = useCallback((m: string) => changerArchivage(m, true, "Archivage employé"), [changerArchivage]);
  const restoreEmployee = useCallback((m: string) => changerArchivage(m, false, "Restauration employé"), [changerArchivage]);

  const removeDemoEmployees = useCallback(async () => {
    if (!entrepriseId) return;
    const { error } = await supabase.rpc("supprimer_donnees_demo" as never, { p_entreprise: entrepriseId } as never);
    if (error) { handleError("Suppression des données de démo", error); return; }
    await fetchEmployees();
  }, [entrepriseId, fetchEmployees]);

  return { employees, archived, loading, saveEmployee, archiveEmployee, restoreEmployee, removeDemoEmployees, refetch: fetchEmployees };
}

// ══════════════════════════════════════════════════════════════
// useEntreprise (with Storage for logo)
// ══════════════════════════════════════════════════════════════
export function useEntreprise(userId: string | undefined, entrepriseId: string | null) {
  const [entreprise, setEntreprise] = useState<Entreprise>(DEFAULT_ENTREPRISE);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!entrepriseId) return;
    supabase.from("entreprises").select("*").eq("id", entrepriseId).maybeSingle().then(({ data, error }) => {
      if (error) { handleError("Chargement entreprise", error); setLoading(false); return; }
      if (data) {
        setEntreprise({
          nom: data.nom, logo: data.logo || "", adresse: data.adresse || "",
          telephone: data.telephone || "", email: data.email || "",
          ninea: data.ninea || "", rccm: data.rccm || "",
          bulletinTemplate: (data as { bulletin_template?: string }).bulletin_template || "classique",
          formeJuridique: (data as { forme_juridique?: string }).forme_juridique || "",
          capital: (data as { capital?: string }).capital || "",
          representant: (data as { representant_nom?: string }).representant_nom || "",
          qualiteRepresentant: (data as { representant_qualite?: string }).representant_qualite || "Directeur Général",
          secteurActivite: (data as { secteur_activite?: string }).secteur_activite || "",
          conventionCollective: (data as { convention_collective?: string }).convention_collective || "",
        });
      }
      setLoading(false);
    });
  }, [entrepriseId]);

  const uploadLogo = useCallback(async (file: File): Promise<string | null> => {
    if (!entrepriseId) return null;
    const ext = file.name.split(".").pop() || "png";
    const path = `${entrepriseId}/logo.${ext}`;

    await supabase.storage.from("logos").remove([path]);

    const { error } = await supabase.storage.from("logos").upload(path, file, { upsert: true });
    if (error) { handleError("Upload logo", error); return null; }

    const { data: urlData } = supabase.storage.from("logos").getPublicUrl(path);
    return urlData.publicUrl + `?t=${Date.now()}`;
  }, [entrepriseId]);

  const saveEntreprise = useCallback(async (ent: Entreprise) => {
    if (!userId || !entrepriseId) return;
    const { bulletinTemplate, formeJuridique, capital, representant, qualiteRepresentant, secteurActivite, conventionCollective, ...rest } = ent;
    const dbRow = {
      ...rest, bulletin_template: bulletinTemplate,
      forme_juridique: formeJuridique || "", capital: capital || "",
      representant_nom: representant || "", representant_qualite: qualiteRepresentant || "Directeur Général",
      secteur_activite: secteurActivite || "", convention_collective: conventionCollective || "",
    };
    const { error } = await supabase.from("entreprises").update(dbRow).eq("id", entrepriseId);
    if (error) { handleError("Sauvegarde entreprise", error); return; }
    setEntreprise(ent);
  }, [userId, entrepriseId]);

  return { entreprise, loading, saveEntreprise, uploadLogo };
}

// ══════════════════════════════════════════════════════════════
// usePayrollParams
// ══════════════════════════════════════════════════════════════
export function usePayrollParams(userId: string | undefined, entrepriseId: string | null) {
  const [propres, setPropres] = useState<PayrollParams>(DEFAULT_PARAMS);
  const [officiels, setOfficiels] = useState<Partial<PayrollParams> | null>(null);
  const [suivre, setSuivre] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!entrepriseId) return;
    supabase.from("payroll_params").select("*").eq("entreprise_id" as never, entrepriseId as never).maybeSingle().then(({ data, error }) => {
      if (error) { handleError("Chargement paramètres", error); setLoading(false); return; }
      if (data?.params) setPropres(normaliserParams(data.params as unknown as Partial<PayrollParams>, DEFAULT_PARAMS));
      setSuivre(Boolean((data as { suivre_taux_officiels?: boolean } | null)?.suivre_taux_officiels));
      setLoading(false);
    });
    // Taux officiels de la plateforme (lecture seule ; absents = aucune surcharge)
    supabase.from("taux_officiels" as never).select("params").maybeSingle().then(({ data }) => {
      setOfficiels(((data as { params?: Partial<PayrollParams> } | null)?.params) ?? null);
    });
  }, [entrepriseId]);

  const params = useMemo(() => (suivre ? appliquerTauxOfficiels(propres, officiels) : propres), [propres, officiels, suivre]);

  const saveParams = useCallback(async (p: PayrollParams, suivreOfficiels: boolean = suivre) => {
    if (!userId || !entrepriseId) return;
    const { data: existing, error: fetchErr } = await supabase.from("payroll_params").select("id").eq("entreprise_id" as never, entrepriseId as never).maybeSingle();
    if (fetchErr) { handleError("Vérification paramètres", fetchErr); return; }

    const contenu = JSON.parse(JSON.stringify(p));
    const { error } = existing
      ? await supabase.from("payroll_params").update({ params: contenu, suivre_taux_officiels: suivreOfficiels } as never).eq("entreprise_id" as never, entrepriseId as never)
      : await supabase.from("payroll_params").insert([{ user_id: userId, entreprise_id: entrepriseId, params: contenu, suivre_taux_officiels: suivreOfficiels } as never]);
    if (error) { handleError("Sauvegarde paramètres", error); return; }
    setPropres(p);
    setSuivre(suivreOfficiels);
  }, [userId, entrepriseId, suivre]);

  const resetParams = useCallback(async () => {
    if (!entrepriseId) return;
    const { error } = await supabase.from("payroll_params").update({ params: JSON.parse(JSON.stringify(DEFAULT_PARAMS)), suivre_taux_officiels: false } as never).eq("entreprise_id" as never, entrepriseId as never);
    if (error) { handleError("Réinitialisation paramètres", error); return; }
    setPropres(DEFAULT_PARAMS);
    setSuivre(false);
  }, [entrepriseId]);

  return { params, loading, saveParams, resetParams, suivreOfficiels: suivre, officielsDisponibles: officiels !== null && Object.keys(officiels).length > 0 };
}

// ══════════════════════════════════════════════════════════════
// useConventions — persisted in database
// ══════════════════════════════════════════════════════════════
function dbToConvention(row: Record<string, unknown>, categories: ConventionCategory[]): Convention {
  return {
    id: row.id as string,
    nom: row.nom as string,
    secteur: (row.secteur as string) || "",
    dateSignature: (row.date_signature as string) || "",
    description: (row.description as string) || "",
    categories,
  };
}

function dbToCategory(row: Record<string, unknown>): ConventionCategory {
  return {
    id: row.id as string,
    code: row.code as string,
    libelle: row.libelle as string,
    statut: (row.statut as string) || "employés",
    salaireMinima: Number(row.salaire_minima) || 0,
  };
}

export function useConventions(userId: string | undefined, entrepriseId: string | null) {
  const [conventions, setConventions] = useState<Convention[]>([]);
  const [loading, setLoading] = useState(true);
  const [initialized, setInitialized] = useState(false);

  const fetchConventions = useCallback(async () => {
    if (!entrepriseId) return;
    const { data: convRows, error: convErr } = await supabase
      .from("conventions").select("*").eq("entreprise_id" as never, entrepriseId as never).order("nom");
    if (convErr) { handleError("Chargement conventions", convErr); setLoading(false); return; }

    const { data: catRows, error: catErr } = await supabase
      .from("convention_categories").select("*").eq("entreprise_id" as never, entrepriseId as never);
    if (catErr) { handleError("Chargement catégories", catErr); setLoading(false); return; }

    const catsMap = new Map<string, ConventionCategory[]>();
    (catRows || []).forEach((r) => {
      const convId = r.convention_id as string;
      if (!catsMap.has(convId)) catsMap.set(convId, []);
      catsMap.get(convId)!.push(dbToCategory(r as Record<string, unknown>));
    });

    const result = (convRows || []).map((r) =>
      dbToConvention(r as Record<string, unknown>, catsMap.get(r.id as string) || [])
    );

    setConventions(result);
    setLoading(false);
    setInitialized(true);
  }, [entrepriseId]);

  const seedDefaults = useCallback(async () => {
    if (!userId || !entrepriseId) return;
    for (const cc of DEFAULT_CONVENTIONS) {
      const { data: inserted, error } = await supabase
        .from("conventions")
        .insert({ user_id: userId, entreprise_id: entrepriseId, nom: cc.nom, secteur: cc.secteur, date_signature: cc.dateSignature, description: cc.description } as never)
        .select("id")
        .single();
      if (error || !inserted) continue;

      const catRows = cc.categories.map((cat) => ({
        convention_id: inserted.id,
        entreprise_id: entrepriseId,
        code: cat.code,
        libelle: cat.libelle,
        statut: cat.statut,
        salaire_minima: cat.salaireMinima,
      }));
      if (catRows.length > 0) {
        await supabase.from("convention_categories").insert(catRows as never);
      }
    }
    await fetchConventions();
  }, [userId, entrepriseId, fetchConventions]);

  useEffect(() => { fetchConventions(); }, [fetchConventions]);

  useEffect(() => {
    if (initialized && conventions.length === 0 && userId && entrepriseId) {
      seedDefaults();
    }
  }, [initialized, conventions.length, userId, entrepriseId, seedDefaults]);

  const saveConvention = useCallback(async (cc: Convention, isNew: boolean) => {
    if (!userId || !entrepriseId) return;
    if (isNew) {
      const { data, error } = await supabase
        .from("conventions")
        .insert({ user_id: userId, entreprise_id: entrepriseId, nom: cc.nom, secteur: cc.secteur, date_signature: cc.dateSignature, description: cc.description } as never)
        .select("id")
        .single();
      if (error || !data) { handleError("Sauvegarde convention", error); return; }
    } else {
      const { error } = await supabase
        .from("conventions")
        .update({ nom: cc.nom, secteur: cc.secteur, date_signature: cc.dateSignature, description: cc.description })
        .eq("id", cc.id);
      if (error) { handleError("Modification convention", error); return; }
    }
    await fetchConventions();
  }, [userId, entrepriseId, fetchConventions]);

  const deleteConvention = useCallback(async (id: string) => {
    const { error } = await supabase.from("conventions").delete().eq("id", id);
    if (error) { handleError("Suppression convention", error); return; }
    await fetchConventions();
  }, [fetchConventions]);

  const saveCategory = useCallback(async (conventionId: string, cat: ConventionCategory, isNew: boolean) => {
    if (!entrepriseId) return;
    if (isNew) {
      const { error } = await supabase.from("convention_categories").insert({
        convention_id: conventionId, entreprise_id: entrepriseId, code: cat.code, libelle: cat.libelle, statut: cat.statut, salaire_minima: cat.salaireMinima,
      } as never);
      if (error) { handleError("Ajout catégorie", error); return; }
    } else {
      const { error } = await supabase.from("convention_categories").update({
        code: cat.code, libelle: cat.libelle, statut: cat.statut, salaire_minima: cat.salaireMinima,
      }).eq("id", cat.id);
      if (error) { handleError("Modification catégorie", error); return; }
    }
    await fetchConventions();
  }, [entrepriseId, fetchConventions]);

  const deleteCategory = useCallback(async (id: string) => {
    const { error } = await supabase.from("convention_categories").delete().eq("id", id);
    if (error) { handleError("Suppression catégorie", error); return; }
    await fetchConventions();
  }, [fetchConventions]);

  return { conventions, loading, saveConvention, deleteConvention, saveCategory, deleteCategory, refetch: fetchConventions };
}

// ══════════════════════════════════════════════════════════════
// usePayrollHistory — monthly payroll snapshots
// ══════════════════════════════════════════════════════════════
export interface PayrollSnapshot {
  mois: number;
  annee: number;
  totaux: { brut: number; net: number; ch: number; mass: number };
  nbEmployees: number;
  savedAt: string;
}

export function usePayrollHistory(userId: string | undefined, entrepriseId: string | null) {
  const [history, setHistory] = useState<PayrollSnapshot[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchHistory = useCallback(async () => {
    if (!entrepriseId) return;
    const { data, error } = await supabase
      .from("payroll_history")
      .select("*")
      .eq("entreprise_id" as never, entrepriseId as never)
      .order("annee", { ascending: false })
      .order("mois", { ascending: false });
    if (error) { handleError("Chargement historique", error); setLoading(false); return; }
    if (data) {
      setHistory(data.map((r) => {
        const d = r.data as Record<string, unknown> | null;
        return {
          mois: r.mois,
          annee: r.annee,
          totaux: (d?.totaux as { brut: number; net: number; ch: number; mass: number }) || { brut: 0, net: 0, ch: 0, mass: 0 },
          nbEmployees: (d?.nbEmployees as number) || 0,
          savedAt: r.updated_at,
        };
      }));
    }
    setLoading(false);
  }, [entrepriseId]);

  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  const saveSnapshot = useCallback(async (mois: number, annee: number, totaux: { brut: number; net: number; ch: number; mass: number }, nbEmployees: number) => {
    if (!userId || !entrepriseId) return;
    const payload = { totaux, nbEmployees };

    // Upsert
    const { data: existing } = await supabase
      .from("payroll_history")
      .select("id")
      .eq("entreprise_id" as never, entrepriseId as never)
      .eq("mois", mois)
      .eq("annee", annee)
      .maybeSingle();

    const jsonPayload = JSON.parse(JSON.stringify(payload));
    const { error } = existing
      ? await supabase.from("payroll_history").update({ data: jsonPayload }).eq("id", existing.id)
      : await supabase.from("payroll_history").insert([{ user_id: userId, entreprise_id: entrepriseId, mois, annee, data: jsonPayload } as never]);

    if (error) { handleError("Sauvegarde historique", error); return; }
    await fetchHistory();
  }, [userId, entrepriseId, fetchHistory]);

  const deleteSnapshot = useCallback(async (mois: number, annee: number) => {
    if (!entrepriseId) return;
    const { error } = await supabase
      .from("payroll_history")
      .delete()
      .eq("entreprise_id" as never, entrepriseId as never)
      .eq("mois", mois)
      .eq("annee", annee);
    if (error) { handleError("Réouverture du mois", error); return; }
    await fetchHistory();
  }, [entrepriseId, fetchHistory]);

  return { history, loading, saveSnapshot, deleteSnapshot, refetch: fetchHistory };
}
