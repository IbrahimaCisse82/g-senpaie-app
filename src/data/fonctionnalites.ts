export type Capture = { src: string; legende: string };
export type Fonctionnalite = {
  slug: string;
  icon: string;
  titre: string;
  resume: string;
  intro: string;
  points: string[];
  captures: Capture[];
};

export const FONCTIONNALITES: Fonctionnalite[] = [
  {
    slug: "bulletins",
    icon: "📄",
    titre: "Bulletins de paie conformes",
    resume: "IR, TRIMF, IPRES, CSS, CFCE, calculés selon la législation sénégalaise. PDF prêts à remettre, envoi par e-mail en un clic.",
    intro: "Saisissez une seule fois les éléments variables du mois pour toute l'équipe : G-SENPAIE calcule le brut, les retenues, les charges patronales et le net à payer de chaque salarié.",
    points: [
      "Saisie du mois en un écran : heures supplémentaires (115 %, 140 %, 160 %, 200 %), absences, maladie, paniers.",
      "Prime d'ancienneté, impôt sur le revenu (IR), TRIMF, IPRES régime général et cadres, CFCE et prestations familiales calculés automatiquement.",
      "Bulletin détaillé avec les charges patronales à titre informatif, exportable en PDF ou en CSV.",
      "10 modèles de bulletin au choix, avec le logo de votre entreprise.",
      "Fichier de virements, import et export Excel de vos salariés.",
      "Envoi des bulletins par e-mail aux salariés.",
    ],
    captures: [
      { src: "/captures/bulletin.png", legende: "Un bulletin de paie complet : éléments de salaire, retenues, indemnités et net à payer." },
      { src: "/captures/saisie.png", legende: "La saisie du mois : le net se met à jour pendant que vous saisissez." },
      { src: "/captures/employes.png", legende: "Le fichier des salariés, avec recherche, tri et accès direct au bulletin." },
    ],
  },
  {
    slug: "taux-legaux",
    icon: "🏛️",
    titre: "Taux légaux toujours à jour",
    resume: "Quand un taux ou un plafond change, il est mis à jour une seule fois pour toutes les entreprises qui le suivent.",
    intro: "Les taux de cotisation et les plafonds changent. Plutôt que de tout recalculer à la main, vous choisissez de suivre les taux officiels publiés par la plateforme, ou de garder vos propres paramètres.",
    points: [
      "Option « Suivre les taux officiels de la plateforme » : les nouveaux taux s'appliquent à votre paie sans ressaisie.",
      "Taux et plafonds modifiables ligne par ligne, avec la part salariale et la part patronale.",
      "Taux accident du travail à choisir selon le risque de l'entreprise (1 %, 3 % ou 5 %).",
      "Chaque changement officiel est daté, référencé et historisé côté plateforme.",
    ],
    captures: [
      { src: "/captures/simulateur.png", legende: "Le simulateur : IR, TRIMF et cotisations calculés avec les taux en vigueur, du brut au net à payer." },
    ],
  },
  {
    slug: "conventions-collectives",
    icon: "⚖️",
    titre: "24 conventions collectives",
    resume: "Barèmes de salaires minima, catégories professionnelles, primes d'ancienneté.",
    intro: "Chaque salarié est rattaché à sa convention collective et à sa catégorie. G-SENPAIE vérifie les minima et applique les règles d'ancienneté correspondantes.",
    points: [
      "24 conventions enregistrées : commerce, BTP, banques, boulangerie, enseignement privé, industries alimentaires, transport et d'autres.",
      "Grille des catégories avec le salaire minimum de chacune.",
      "Recherche dans la grille, et possibilité d'ajouter ou de modifier une convention ou une catégorie.",
      "Les minima conventionnels sécurisent vos salaires dès la création de la fiche salarié.",
    ],
    captures: [
      { src: "/captures/conventions.png", legende: "La grille des catégories d'une convention collective, avec les salaires minima." },
    ],
  },
  {
    slug: "contrats",
    icon: "📝",
    titre: "Contrats de travail",
    resume: "CDI, CDD et stages générés en PDF, avec les mentions légales et les clauses de votre choix.",
    intro: "Créez le contrat de chaque salarié depuis sa fiche, puis téléchargez-le prêt à signer.",
    points: [
      "Trois modèles : CDI, CDD (motif obligatoire) et stage (mission, diplôme, horaires).",
      "Période d'essai, rémunération brute, lieu de travail, horaires et clauses particulières.",
      "Les coordonnées de l'entreprise (NINEA, RCCM, logo) sont reprises automatiquement.",
      "Téléchargement en PDF ou en Word.",
      "Un contrat valide est exigé pour éditer un bulletin ou clôturer le mois : plus d'oubli.",
    ],
    captures: [
      { src: "/captures/contrats.png", legende: "Formulaire de création d'un contrat (compte de démonstration, données fictives)." },
    ],
  },
  {
    slug: "sorties-stc",
    icon: "🚪",
    titre: "Sorties et solde de tout compte",
    resume: "Licenciement, démission, fin de contrat : préavis, indemnités, certificat de travail et STC.",
    intro: "Quand un salarié quitte l'entreprise, G-SENPAIE calcule son solde de tout compte et génère les documents de sortie, sans recopier les données.",
    points: [
      "Calcul du solde de tout compte : préavis, indemnité de licenciement, congés non pris.",
      "Attestations de travail, de salaire et de présence générées en un clic.",
      "Historique de toutes les attestations générées, avec recherche par nom, matricule, type et date.",
      "Récapitulatif des salariés actifs et des sorties.",
    ],
    captures: [
      { src: "/captures/sorties.png", legende: "Sorties et attestations : solde de tout compte, attestations en un clic et historique." },
    ],
  },
  {
    slug: "conges-avances",
    icon: "🌴",
    titre: "Congés, avances et prêts",
    resume: "Suivi des congés, des avances sur salaire et des remboursements de prêt, déduits automatiquement du bulletin.",
    intro: "Les absences et les avances ont un effet direct sur la paie. G-SENPAIE les suit et les reporte au bon mois.",
    points: [
      "Soldes de congés par salarié : jours acquis, pris et restants.",
      "Demandes de congé, de congé sans solde et d'arrêt maladie, avec validation.",
      "Répercussion automatique sur la paie du mois des congés sans solde et des arrêts maladie validés.",
      "Avances et prêts sur salaire avec échéancier généré automatiquement et retenue mensuelle suivie.",
    ],
    captures: [
      { src: "/captures/conges.png", legende: "Congés et absences : soldes par salarié et répercussion sur la paie." },
    ],
  },
  {
    slug: "declarations",
    icon: "📤",
    titre: "Déclarations et exports",
    resume: "États pour l'IPRES, la CSS, l'administration fiscale, exports CSV et PDF, historique des clôtures.",
    intro: "En fin de mois, vos états sont déjà prêts : il suffit de choisir la période et d'exporter.",
    points: [
      "État mensuel IPRES et CSS : régime général, régime des cadres, prestations familiales et accident du travail, salarié par salarié avec les totaux.",
      "Impôts du mois pour l'administration fiscale.",
      "Livre de paie, état annuel des salaires (DADS) et régularisation de l'IR.",
      "Exports CSV et PDF, et historique des mois clôturés.",
    ],
    captures: [
      { src: "/captures/declarations.png", legende: "Déclaration mensuelle IPRES / CSS avec les totaux de la période." },
      { src: "/captures/tableau-de-bord.png", legende: "Le tableau de bord : masse salariale, brut, net et charges patronales du mois." },
    ],
  },
  {
    slug: "multi-entreprises",
    icon: "🏢",
    titre: "Multi-entreprises et équipes",
    resume: "Un cabinet gère plusieurs entreprises, avec des rôles distincts pour chaque membre de l'équipe.",
    intro: "Que vous gériez une seule société ou les dossiers de plusieurs clients, chaque entreprise garde ses propres salariés, paramètres et bulletins.",
    points: [
      "Une fiche par entreprise : coordonnées, NINEA, RCCM, logo et informations utilisées sur les bulletins et les contrats.",
      "Plusieurs entreprises sous un même compte, pour les cabinets et les groupes.",
      "Rôles distincts : administrateur, DRH, comptable, manager, employé.",
      "Invitation de nouveaux membres par e-mail.",
    ],
    captures: [
      { src: "/captures/entreprise.png", legende: "La fiche entreprise : ces informations apparaissent sur les bulletins de paie." },
    ],
  },
  {
    slug: "securite",
    icon: "🔒",
    titre: "Sécurité et confidentialité",
    resume: "Accès isolé par entreprise, double authentification, journal d'audit.",
    intro: "Les données de paie sont parmi les plus sensibles d'une entreprise. G-SENPAIE les protège à plusieurs niveaux.",
    points: [
      "Données isolées par entreprise : un utilisateur ne voit jamais celles d'une autre.",
      "Double authentification disponible pour les comptes.",
      "Journal d'audit des actions sensibles.",
      "Accès par rôle : chacun voit uniquement ce qui relève de sa fonction.",
      "Politique de confidentialité et protection des données consultables sur le site.",
    ],
    captures: [],
  },
];

export const trouverFonctionnalite = (slug?: string) => FONCTIONNALITES.find((f) => f.slug === slug);
