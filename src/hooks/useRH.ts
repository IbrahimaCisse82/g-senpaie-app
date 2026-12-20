import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

function handleError(context: string, error: unknown) {
  console.error(`[${context}]`, error);
  const msg = (error as { message?: string })?.message || "Erreur inconnue";
  toast({ title: "Erreur", description: `${context} : ${msg}`, variant: "destructive" });
}

// ══════════════════════════════════════════════════════════════
// Congés
// ══════════════════════════════════════════════════════════════
export interface Conge {
  id: string;
  matricule: string;
  /** « reprise_solde » : jours de congés restant dus à la mise en service de G-SenPaie (date de reprise = dateDebut) */
  type: "paye" | "maladie" | "maternite" | "sans_solde" | "reprise_solde";
  dateDebut: string;
  dateFin: string;
  jours: number;
  statut: "demande" | "valide" | "refuse";
  motif: string;
}

export function useConges(userId: string | undefined, entrepriseId: string | null) {
  const [conges, setConges] = useState<Conge[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    if (!entrepriseId) return;
    const { data, error } = await supabase
      .from("conges").select("*").eq("entreprise_id" as never, entrepriseId as never).order("date_debut", { ascending: false });
    if (error) { handleError("Chargement congés", error); setLoading(false); return; }
    setConges((data || []).map((r) => ({
      id: r.id,
      matricule: r.matricule,
      type: (r.type as Conge["type"]) || "paye",
      dateDebut: r.date_debut,
      dateFin: r.date_fin,
      jours: Number(r.jours) || 0,
      statut: (r.statut as Conge["statut"]) || "demande",
      motif: r.motif || "",
    })));
    setLoading(false);
  }, [entrepriseId]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const save = useCallback(async (c: Omit<Conge, "id"> & { id?: string }) => {
    if (!userId || !entrepriseId) return;
    const row = {
      user_id: userId,
      entreprise_id: entrepriseId,
      matricule: c.matricule,
      type: c.type,
      date_debut: c.dateDebut,
      date_fin: c.dateFin,
      jours: c.jours,
      statut: c.statut,
      motif: c.motif,
    };
    const { error } = c.id
      ? await supabase.from("conges").update(row).eq("id", c.id)
      : await supabase.from("conges").insert(row as never);
    if (error) { handleError("Sauvegarde congé", error); return; }
    await fetchAll();
  }, [userId, entrepriseId, fetchAll]);

  const remove = useCallback(async (id: string) => {
    const { error } = await supabase.from("conges").delete().eq("id", id);
    if (error) { handleError("Suppression congé", error); return; }
    await fetchAll();
  }, [fetchAll]);

  return { conges, loading, save, remove, refetch: fetchAll };
}

// ══════════════════════════════════════════════════════════════
// Contrats
// ══════════════════════════════════════════════════════════════
export interface Contrat {
  id: string;
  matricule: string;
  type: "CDI" | "CDD" | "Stage";
  dateDebut: string;
  dateFin: string | null;
  periodeEssaiMois: number;
  lieuTravail: string;
  remuneration: number;
  clausesParticulieres: string;
  /** Données du document (facultatives pour la paie) */
  motif?: string;
  diplome?: string;
  mission?: string;
  teletravail?: boolean;
  horaires?: string;
  lieuSignature?: string;
  dateSignature?: string | null;
  /** Date de la dernière édition du contrat (document remis pour signature) */
  genereLe?: string | null;
}

export function useContrats(userId: string | undefined, entrepriseId: string | null) {
  const [contrats, setContrats] = useState<Contrat[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    if (!entrepriseId) return;
    const { data, error } = await supabase
      .from("contrats").select("*").eq("entreprise_id" as never, entrepriseId as never).order("date_debut", { ascending: false });
    if (error) { handleError("Chargement contrats", error); setLoading(false); return; }
    setContrats((data || []).map((r) => ({
      id: r.id,
      matricule: r.matricule,
      type: (r.type as Contrat["type"]) || "CDI",
      dateDebut: r.date_debut,
      dateFin: r.date_fin,
      periodeEssaiMois: r.periode_essai_mois ?? 3,
      lieuTravail: r.lieu_travail || "",
      remuneration: Number(r.remuneration) || 0,
      clausesParticulieres: r.clauses_particulieres || "",
      motif: (r as { motif?: string }).motif || "",
      diplome: (r as { diplome?: string }).diplome || "",
      mission: (r as { mission?: string }).mission || "",
      teletravail: (r as { teletravail?: boolean }).teletravail === true,
      horaires: (r as { horaires?: string }).horaires || "",
      lieuSignature: (r as { lieu_signature?: string }).lieu_signature || "",
      dateSignature: (r as { date_signature?: string | null }).date_signature || null,
      genereLe: (r as { genere_le?: string | null }).genere_le || null,
    })));
    setLoading(false);
  }, [entrepriseId]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const save = useCallback(async (c: Omit<Contrat, "id"> & { id?: string }) => {
    if (!userId || !entrepriseId) return;
    const row = {
      user_id: userId,
      entreprise_id: entrepriseId,
      matricule: c.matricule,
      type: c.type,
      date_debut: c.dateDebut,
      date_fin: c.dateFin,
      periode_essai_mois: c.periodeEssaiMois,
      lieu_travail: c.lieuTravail,
      remuneration: c.remuneration,
      clauses_particulieres: c.clausesParticulieres,
      motif: c.motif || "",
      diplome: c.diplome || "",
      mission: c.mission || "",
      teletravail: !!c.teletravail,
      horaires: c.horaires || "",
      lieu_signature: c.lieuSignature || "",
      date_signature: c.dateSignature || null,
      genere_le: null, // toute modification invalide l'édition précédente : le contrat est à régénérer
    };
    const { error } = c.id
      ? await supabase.from("contrats").update(row).eq("id", c.id)
      : await supabase.from("contrats").insert(row as never);
    if (error) { handleError("Sauvegarde contrat", error); return; }
    await fetchAll();
  }, [userId, entrepriseId, fetchAll]);

  const remove = useCallback(async (id: string) => {
    const { error } = await supabase.from("contrats").delete().eq("id", id);
    if (error) { handleError("Suppression contrat", error); return; }
    await fetchAll();
  }, [fetchAll]);

  /** Enregistre la date d'édition du contrat (document remis pour signature) */
  const marquerGenere = useCallback(async (id: string) => {
    const { error } = await supabase.from("contrats").update({ genere_le: new Date().toISOString() } as never).eq("id", id);
    if (error) { handleError("Enregistrement de l'édition du contrat", error); return; }
    await fetchAll();
  }, [fetchAll]);

  return { contrats, loading, save, remove, marquerGenere, refetch: fetchAll };
}

// ══════════════════════════════════════════════════════════════
// Roles
// ══════════════════════════════════════════════════════════════
export type AppRole = "admin" | "drh" | "comptable" | "manager";

export function useRoles(userId: string | undefined) {
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    supabase.from("user_roles").select("role").eq("user_id", userId).then(({ data, error }) => {
      if (error) { handleError("Chargement rôles", error); setLoading(false); return; }
      setRoles((data || []).map((r) => r.role as AppRole));
      setLoading(false);
    });
  }, [userId]);

  const hasRole = (r: AppRole) => roles.includes(r);
  return { roles, hasRole, loading };
}

// ══════════════════════════════════════════════════════════════
// Attestations log
// ══════════════════════════════════════════════════════════════
export async function logAttestation(userId: string, entrepriseId: string, matricule: string, type: string) {
  await supabase.from("attestations_log").insert({ user_id: userId, entreprise_id: entrepriseId, matricule, type } as never);
}