import type { TabId } from "@/lib/constants";

/**
 * Parcours « Premiers pas » : l'ordre suit le vrai déroulement d'une paie.
 * Chaque étape est cochée à partir des données réelles quand c'est possible
 * (entreprise, salariés, contrats, clôture) ; les autres sont cochées quand l'utilisateur les a ouvertes.
 */
export type EtapeId = "entreprise" | "conventions" | "employes" | "contrats" | "saisie" | "bulletin" | "cloture";

export interface EntreeOnboarding {
  entrepriseComplete: boolean;
  nbSalaries: number;
  /** Salariés sans contrat valide pour le mois courant */
  nbSansContrat: number;
  nbMoisClotures: number;
  /** L'entreprise a choisi sa convention collective (fiche entreprise) */
  conventionChoisie?: boolean;
  /** Étapes déjà ouvertes par l'utilisateur */
  vues: Partial<Record<EtapeId, boolean>>;
}

export interface EtapeOnboarding {
  id: EtapeId;
  tab: TabId;
  icon: string;
  titre: string;
  pourquoi: string;
  actions: string[];
  cta: string;
  done: boolean;
  /** Étape cochée dès qu'on l'ouvre (aucune donnée ne permet de savoir si elle est faite) */
  manuelle: boolean;
}

export function etapesOnboarding(e: EntreeOnboarding): EtapeOnboarding[] {
  const clos = e.nbMoisClotures > 0;
  return [
    {
      id: "entreprise", tab: "entreprise", icon: "🏢", titre: "Renseigner votre entreprise", manuelle: false,
      pourquoi: "Ces informations figurent sur chaque bulletin et chaque contrat.",
      actions: ["Nom et adresse", "NINEA et RCCM", "Logo (facultatif)"],
      cta: "Compléter la fiche", done: e.entrepriseComplete,
    },
    {
      id: "conventions", tab: "entreprise", icon: "📋", titre: "Choisir votre convention collective", manuelle: true,
      pourquoi: "Elle fixe les minima de salaire et les primes d'ancienneté de vos catégories.",
      actions: ["Choisissez votre secteur d'activité", "Puis la convention collective qui s'applique", "Elle sera proposée pour chaque salarié"],
      cta: "Choisir ma convention", done: !!e.conventionChoisie || !!e.vues.conventions || e.nbSalaries > 0 || clos,
    },
    {
      id: "employes", tab: "employes", icon: "👥", titre: "Ajouter vos salariés", manuelle: false,
      pourquoi: "Chaque salarié a une fiche : poste, catégorie, salaire de base, date d'entrée.",
      actions: ["Cliquez sur « Nouvel employé »", "Ou importez un fichier Excel", "Choisissez sa convention et sa catégorie"],
      cta: "Ajouter un salarié", done: e.nbSalaries > 0,
    },
    {
      id: "contrats", tab: "contrats", icon: "📝", titre: "Créer les contrats de travail", manuelle: false,
      pourquoi: "Sans contrat valide, le bulletin et la clôture du mois sont bloqués.",
      actions: ["CDI, CDD ou stage", "Date de début et période d'essai", "Téléchargez le PDF prêt à signer"],
      cta: e.nbSansContrat > 0 && e.nbSalaries > 0 ? `Créer ${e.nbSansContrat} contrat${e.nbSansContrat > 1 ? "s" : ""}` : "Créer un contrat",
      done: e.nbSalaries > 0 && e.nbSansContrat === 0,
    },
    {
      id: "saisie", tab: "saisie", icon: "✎", titre: "Saisir les variables du mois", manuelle: true,
      pourquoi: "Heures supplémentaires, absences, maladie, paniers : une seule saisie pour toute l'équipe.",
      actions: ["Un tableau pour tous les salariés", "Le net se met à jour en direct"],
      cta: "Ouvrir la saisie", done: !!e.vues.saisie || clos,
    },
    {
      id: "bulletin", tab: "employes", icon: "🧾", titre: "Contrôler un bulletin de paie", manuelle: true,
      pourquoi: "Vérifiez le brut, les retenues (IR, TRIMF, IPRES…) et le net à payer avant de clôturer.",
      actions: ["Ouvrez un salarié, puis « Bulletin »", "Exportez en PDF ou envoyez par e-mail"],
      cta: "Voir un bulletin", done: !!e.vues.bulletin || clos,
    },
    {
      id: "cloture", tab: "dashboard", icon: "🔒", titre: "Clôturer le mois", manuelle: false,
      pourquoi: "La clôture fige les montants et alimente l'historique, les tendances et les déclarations.",
      actions: ["Bouton « Clôturer le mois » en haut du tableau de bord", "Puis exportez vos déclarations"],
      cta: "Aller à la clôture", done: clos,
    },
  ];
}

export function etapeCourante(etapes: EtapeOnboarding[]): EtapeOnboarding | null {
  return etapes.find((s) => !s.done) ?? null;
}
