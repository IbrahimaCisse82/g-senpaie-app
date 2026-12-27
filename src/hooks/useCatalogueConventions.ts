import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { DEFAULT_PARAMS } from "@/lib/constants";
import type { Convention } from "@/lib/payroll";
import { planSynchronisation, cleConvention } from "@/lib/conventionsOfficielles";

export interface Catalogue { data: Convention[]; reference: string; dateEffet: string | null; majLe: string | null }

/** Catalogue officiel (lecture seule) ; null tant qu'il n'est pas publié. */
export function useCatalogueOfficiel(): Convention[] | null {
  const [liste, setListe] = useState<Convention[] | null>(null);
  useEffect(() => {
    let annule = false;
    supabase.from("conventions_officielles" as never).select("data").maybeSingle().then(({ data }) => {
      const d = (data as { data?: Convention[] } | null)?.data;
      if (!annule) setListe(Array.isArray(d) && d.length ? d : null);
    });
    return () => { annule = true; };
  }, []);
  return liste;
}

/** Ajoute à l'entreprise une convention du catalogue (avec toutes ses catégories). */
export async function ajouterConventionOfficielle(userId: string, entrepriseId: string, cc: Convention): Promise<void> {
  const { data: ins, error } = await supabase.from("conventions")
    .insert({ user_id: userId, entreprise_id: entrepriseId, nom: cc.nom, secteur: cc.secteur, date_signature: cc.dateSignature || null, description: cc.description } as never)
    .select("id").single();
  if (error || !ins) throw error ?? new Error("Ajout de convention impossible");
  if (cc.categories.length) {
    const { error: e2 } = await supabase.from("convention_categories").insert(cc.categories.map((k) => ({ convention_id: ins.id, entreprise_id: entrepriseId, code: k.code, libelle: k.libelle, statut: k.statut, salaire_minima: k.salaireMinima })) as never);
    if (e2) throw e2;
  }
}

/** Catalogue officiel des conventions (publié par la plateforme) et choix de l'entreprise de le suivre. */
export function useCatalogueConventions(userId: string | undefined, entrepriseId: string | null, conventions: Convention[], rafraichir: () => Promise<void> | void, conventionChoisie?: string) {
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [suivre, setSuivre] = useState(false);
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    if (!entrepriseId) return;
    let annule = false;
    (async () => {
      const { data: c } = await supabase.from("conventions_officielles" as never).select("data, reference, date_effet, updated_at").maybeSingle();
      const d = c as { data?: Convention[]; reference?: string; date_effet?: string | null; updated_at?: string } | null;
      const { data: p } = await supabase.from("payroll_params").select("*").eq("entreprise_id" as never, entrepriseId as never).maybeSingle();
      if (annule) return;
      setCatalogue(d && Array.isArray(d.data) && d.data.length ? { data: d.data, reference: d.reference ?? "", dateEffet: d.date_effet ?? null, majLe: d.updated_at ?? null } : null);
      setSuivre(Boolean((p as { suivre_conventions_officielles?: boolean } | null)?.suivre_conventions_officielles));
    })();
    return () => { annule = true; };
  }, [entrepriseId]);

  /** Applique le catalogue : ajoute et met à jour, ne supprime rien. Renvoie le nombre de changements. */
  const synchroniser = useCallback(async (): Promise<number> => {
    if (!userId || !entrepriseId || !catalogue) return 0;
    setEnCours(true);
    try {
      // Seules la convention choisie et celles que l'entreprise possède déjà (visibles) sont synchronisées
      const retenues = new Set([...conventions.map((c) => cleConvention(c.nom)), ...(conventionChoisie ? [cleConvention(conventionChoisie)] : [])]);
      const plan = planSynchronisation(conventions, catalogue.data.filter((c) => retenues.has(cleConvention(c.nom))));
      for (const cc of plan.conventionsAjouter) {
        const { data: ins, error } = await supabase.from("conventions")
          .insert({ user_id: userId, entreprise_id: entrepriseId, nom: cc.nom, secteur: cc.secteur, date_signature: cc.dateSignature || null, description: cc.description } as never)
          .select("id").single();
        if (error || !ins) throw error ?? new Error("Ajout de convention impossible");
        if (cc.categories.length) {
          const { error: e2 } = await supabase.from("convention_categories").insert(cc.categories.map((k) => ({ convention_id: ins.id, entreprise_id: entrepriseId, code: k.code, libelle: k.libelle, statut: k.statut, salaire_minima: k.salaireMinima })) as never);
          if (e2) throw e2;
        }
      }
      for (const m of plan.conventionsMaj) {
        const patch: Record<string, unknown> = {};
        if (m.patch.secteur !== undefined) patch.secteur = m.patch.secteur;
        if (m.patch.dateSignature !== undefined) patch.date_signature = m.patch.dateSignature || null;
        if (m.patch.description !== undefined) patch.description = m.patch.description;
        const { error } = await supabase.from("conventions").update(patch as never).eq("id", m.id);
        if (error) throw error;
      }
      if (plan.categoriesAjouter.length) {
        const { error } = await supabase.from("convention_categories").insert(plan.categoriesAjouter.map((a) => ({ convention_id: a.conventionId, entreprise_id: entrepriseId, code: a.cat.code, libelle: a.cat.libelle, statut: a.cat.statut, salaire_minima: a.cat.salaireMinima })) as never);
        if (error) throw error;
      }
      for (const m of plan.categoriesMaj) {
        const patch: Record<string, unknown> = {};
        if (m.patch.libelle !== undefined) patch.libelle = m.patch.libelle;
        if (m.patch.statut !== undefined) patch.statut = m.patch.statut;
        if (m.patch.salaireMinima !== undefined) patch.salaire_minima = m.patch.salaireMinima;
        const { error } = await supabase.from("convention_categories").update(patch as never).eq("id", m.id);
        if (error) throw error;
      }
      if (plan.nbModifications) await rafraichir();
      return plan.nbModifications;
    } catch (e) {
      toast({ title: "Erreur", description: `Synchronisation des conventions : ${(e as { message?: string })?.message ?? "erreur inconnue"}`, variant: "destructive" });
      return 0;
    } finally { setEnCours(false); }
  }, [userId, entrepriseId, catalogue, conventions, rafraichir, conventionChoisie]);

  /** Active ou désactive le suivi du catalogue officiel pour cette entreprise. */
  const choisirSuivi = useCallback(async (valeur: boolean) => {
    if (!userId || !entrepriseId) return false;
    const { data: ex } = await supabase.from("payroll_params").select("entreprise_id").eq("entreprise_id" as never, entrepriseId as never).maybeSingle();
    const { error } = ex
      ? await supabase.from("payroll_params").update({ suivre_conventions_officielles: valeur } as never).eq("entreprise_id" as never, entrepriseId as never)
      : await supabase.from("payroll_params").insert([{ user_id: userId, entreprise_id: entrepriseId, params: JSON.parse(JSON.stringify(DEFAULT_PARAMS)), suivre_conventions_officielles: valeur } as never]);
    if (error) { toast({ title: "Erreur", description: error.message, variant: "destructive" }); return false; }
    setSuivre(valeur);
    return true;
  }, [userId, entrepriseId]);

  return { catalogue, suivre, enCours, synchroniser, choisirSuivi };
}
