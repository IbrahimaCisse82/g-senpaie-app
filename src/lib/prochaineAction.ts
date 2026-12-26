import type { TabId } from "@/lib/constants";

export type BoutonAction = { id: TabId | "cloturer"; label: string; primaire?: boolean };
export interface ProchaineAction { etat: "contrats" | "a_cloturer" | "cloture"; titre: string; texte: string; boutons: BoutonAction[] }

/** Carte « Paie du mois » : propose toujours la prochaine chose à faire. */
export function prochaineAction(p: { moisLabel: string; annee: number; nbSalaries: number; nbSansContrat: number; moisCloture: boolean }): ProchaineAction {
  const m = `${p.moisLabel} ${p.annee}`;
  if (p.nbSalaries === 0) {
    return { etat: "contrats", titre: "Ajoutez vos salariés", texte: "Aucun salarié pour l'instant : la paie ne peut pas être calculée.", boutons: [{ id: "employes", label: "Ajouter un salarié", primaire: true }] };
  }
  if (!p.moisCloture && p.nbSansContrat > 0) {
    const s = p.nbSansContrat > 1;
    return { etat: "contrats", titre: `${p.nbSansContrat} salarié${s ? "s" : ""} sans contrat valide`, texte: `Sans contrat, la clôture de ${m} est bloquée. Créez ou prolongez ${s ? "leurs contrats" : "son contrat"}.`, boutons: [{ id: "contrats", label: "Gérer les contrats", primaire: true }] };
  }
  if (!p.moisCloture) {
    return {
      etat: "a_cloturer", titre: `Paie de ${m} : à clôturer`,
      texte: "Saisissez les variables du mois, contrôlez les bulletins, puis clôturez.",
      boutons: [{ id: "saisie", label: "1. Saisir les variables" }, { id: "employes", label: "2. Contrôler les bulletins" }, { id: "cloturer", label: "3. Clôturer le mois", primaire: true }],
    };
  }
  return {
    etat: "cloture", titre: `✓ ${m} est clôturé`,
    texte: "Envoyez les bulletins aux salariés et préparez vos déclarations.",
    boutons: [{ id: "entreprise", label: "Envoyer les bulletins", primaire: true }, { id: "declarations", label: "Préparer les déclarations" }],
  };
}
