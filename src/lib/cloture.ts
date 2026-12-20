import { supabase } from "@/integrations/supabase/client";
import { ELEMENTS_VARIABLES, type Employee, type PayrollResult } from "@/lib/payroll";
import type { Avance } from "@/hooks/useAvances";

/** Fige un bulletin par salarié dans bulletins_mois (montants + éléments variables du mois). Retourne un message d'erreur ou null. */
export async function figerBulletinsMois(entrepriseId: string, mois: number, annee: number, lignes: (Employee & { paie: PayrollResult })[]): Promise<string | null> {
  const payload = lignes.map((e) => ({
    entreprise_id: entrepriseId, mois, annee,
    matricule: e.matricule,
    nom_complet: `${e.prenom} ${e.nom}`,
    email: e.email?.trim() || null,
    brut: Math.round(e.paie.brut),
    net: Math.round(e.paie.net),
    // Montants figés + éléments variables saisis ce mois-là (heures, paniers…) pour réafficher le bulletin à l'identique
    data: JSON.parse(JSON.stringify({ ...e.paie, variables: Object.fromEntries(ELEMENTS_VARIABLES.map((k) => [k, e[k] || 0])) })),
    statut_envoi: e.email?.trim() ? "en_attente" : "sans_email",
  }));
  const { error } = await supabase.from("bulletins_mois").upsert(payload as never, { onConflict: "entreprise_id,mois,annee,matricule" });
  return error ? error.message : null;
}

/** Marque payées les échéances retenues sur le mois clôturé et solde les avances entièrement remboursées. Retourne true si des données ont changé. */
export async function solderEcheancesRetenues(avances: Avance[], mois: number, annee: number): Promise<boolean> {
  const retenues = avances.filter((a) => a.statut === "en_cours")
    .flatMap((a) => a.echeances.filter((ec) => ec.statut === "en_attente" && ec.mois === mois + 1 && ec.annee === annee).map((ec) => ({ ec, a })));
  if (!retenues.length) return false;
  await supabase.from("echeances_avance").update({ statut: "paye" } as never).in("id", retenues.map((x) => x.ec.id));
  const soldees = [...new Set(retenues.map((x) => x.a))].filter((a) =>
    a.echeances.every((ec) => ec.statut === "paye" || retenues.some((x) => x.ec.id === ec.id)));
  if (soldees.length) await supabase.from("avances_pret").update({ statut: "solde" } as never).in("id", soldees.map((a) => a.id));
  return true;
}
