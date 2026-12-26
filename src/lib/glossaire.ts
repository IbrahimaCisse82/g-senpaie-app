/** Explications en clair des sigles de la paie sénégalaise (affichées au survol). */
const GLOSSAIRE: Record<string, string> = {
  IPRES: "Institut de Prévoyance Retraite du Sénégal : cotisations de retraite (régime général et régime des cadres).",
  CSS: "Caisse de Sécurité Sociale : prestations familiales et accidents du travail, à la charge de l'employeur.",
  IPM: "Institution de Prévoyance Maladie : couverture santé des salariés.",
  CFCE: "Contribution Forfaitaire à la Charge de l'Employeur : impôt patronal sur les salaires.",
  IR: "Impôt sur le Revenu : retenu sur le salaire et reversé à l'administration fiscale.",
  TRIMF: "Taxe Représentative de l'Impôt Minimum Fiscal : petite retenue mensuelle fixe sur le salaire.",
  STC: "Solde de Tout Compte : sommes dues à un salarié à son départ (congés, préavis, indemnités).",
  DADS: "Déclaration Annuelle des Données Sociales : état annuel des salaires.",
  CDI: "Contrat à durée indéterminée.",
  CDD: "Contrat à durée déterminée : un motif est obligatoire.",
  SMIG: "Salaire minimum interprofessionnel garanti.",
  NINEA: "Numéro d'identification nationale des entreprises et associations.",
  RCCM: "Registre du commerce et du crédit mobilier.",
};

/** Cherche un sigle dans un libellé (« IPRES RG salarié » → explication de IPRES). */
export function expliquer(libelle: string): string | undefined {
  for (const mot of libelle.split(/[^A-Za-zÉé]+/)) {
    const k = mot.toUpperCase();
    if (GLOSSAIRE[k]) return GLOSSAIRE[k];
  }
  return undefined;
}
