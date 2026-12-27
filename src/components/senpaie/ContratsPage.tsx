import { useState } from "react";
import type { Employee, Entreprise } from "@/lib/payroll";
import { useContrats, type Contrat } from "@/hooks/useRH";
import { exportHtmlToPdf } from "@/lib/pdfExport";
import { buildContratHtml, champsManquantsContrat, nomFichierContrat, telechargerContratWord } from "@/lib/contratTemplates";
import { fmt } from "@/lib/payroll";
import { Modal, Field, inputClass } from "./Modal";
import { confirmer } from "@/lib/dialog";
import { controlerContrat, periodeEssaiMaxMois } from "@/lib/legal";

interface Props {
  userId: string;
  entrepriseId: string | null;
  employees: Employee[];
  entreprise: Entreprise;
}

export function ContratsPage({ userId, entrepriseId, employees, entreprise }: Props) {
  const { contrats, save, remove, marquerGenere } = useContrats(userId, entrepriseId);
  const [showForm, setShowForm] = useState<Contrat | "new" | null>(null);
  const [aGenerer, setAGenerer] = useState<Contrat | null>(null);

  return (
    <div>
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-5 gap-3">
        <div>
          <h1 className="text-foreground text-xl font-extrabold mb-1">Contrats de travail</h1>
          <div className="text-muted-foreground text-[11px]">CDI, CDD et stages — génération PDF conforme aux mentions légales du Sénégal</div>
        </div>
        <button onClick={() => setShowForm("new")} className="px-5 py-2.5 bg-primary text-primary-foreground rounded-lg font-bold text-[13px]">+ Nouveau contrat</button>
      </div>

      <div className="bg-card border border-border rounded-lg overflow-x-auto">
        <table className="w-full text-[11px]">
          <thead><tr className="bg-background text-muted-foreground">
            <th className="py-2 px-3 text-left border-b border-border">Employé</th>
            <th className="py-2 px-3 text-left border-b border-border">Type</th>
            <th className="py-2 px-3 text-left border-b border-border">Période</th>
            <th className="py-2 px-3 text-right border-b border-border">Rémunération</th>
            <th className="py-2 px-3 text-right border-b border-border">Actions</th>
          </tr></thead>
          <tbody>
            {contrats.length === 0 ? (
              <tr><td colSpan={5} className="py-10 text-center">
                <div className="text-3xl mb-2" aria-hidden="true">📝</div>
                <div className="text-foreground text-[13px] font-bold">Aucun contrat pour l'instant</div>
                <p className="text-muted-foreground text-[11px] mt-1 mb-3 max-w-md mx-auto">Un contrat valide est nécessaire pour éditer un bulletin et clôturer le mois. Choisissez un salarié, le type (CDI, CDD, stage) et la date de début : le PDF est généré pour vous.</p>
                <button onClick={() => setShowForm("new")} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg font-bold text-[12px]">+ Créer le premier contrat</button>
              </td></tr>
            ) : contrats.map((c) => {
              const emp = employees.find((e) => e.matricule === c.matricule);
              return (
                <tr key={c.id} className="border-b border-border">
                  <td className="py-1.5 px-3">{emp ? `${emp.nom} ${emp.prenom}` : c.matricule}</td>
                  <td className="py-1.5 px-3"><span className="px-2 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-bold">{c.type}</span>{c.genereLe && <span className="ml-2 text-[10px] text-muted-foreground" title="Contrat édité pour signature">📄 édité le {new Date(c.genereLe).toLocaleDateString("fr-FR")}</span>}</td>
                  <td className="py-1.5 px-3">{c.dateDebut}{c.dateFin ? ` → ${c.dateFin}` : " · durée indéterminée"}</td>
                  <td className="py-1.5 px-3 text-right">{fmt(c.remuneration)} F</td>
                  <td className="py-1.5 px-3 text-right">
                    <button onClick={() => setAGenerer(c)} className="text-primary font-bold mx-1" title="Télécharger le contrat en PDF ou en Word">⬇️ Télécharger</button>
                    <button onClick={async () => { if (!c.genereLe || await confirmer("Ce contrat a déjà été édité pour signature. Le modifier oblige à le régénérer et à refaire signer la nouvelle version. Continuer ?", { titre: "Modifier un contrat édité", confirmer: "Modifier" })) setShowForm(c); }} className="text-primary mx-1">✏️</button>
                    <button onClick={async () => { if (await confirmer(`Supprimer le contrat ${c.type} de ${emp ? `${emp.nom} ${emp.prenom}` : c.matricule} ? Cette action est définitive.`, { titre: "Supprimer le contrat", confirmer: "Supprimer" })) remove(c.id); }} className="text-destructive mx-1">🗑</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {aGenerer && (() => {
        const emp = employees.find((e) => e.matricule === aGenerer.matricule);
        return emp ? <GenererContratModal emp={emp} contrat={aGenerer} entreprise={entreprise} onClose={() => setAGenerer(null)} onModifier={() => { setAGenerer(null); setShowForm(aGenerer); }} onGenere={marquerGenere} /> : null;
      })()}

      {showForm && (
        <ContratForm
          initial={showForm === "new" ? null : showForm}
          employees={employees}
          autresContrats={contrats}
          onClose={() => setShowForm(null)}
          onSave={async (c) => { await save(c); setShowForm(null); }}
        />
      )}
    </div>
  );
}

const OU: Record<string, string> = {
  entreprise: "Menu Entreprise › « Contrats de travail » et coordonnées",
  salarie: "Fiche du salarié (Employés › ✏️)",
  contrat: "Contrat (bouton ✏️ de cette page)",
};

function GenererContratModal({ emp, contrat, entreprise, onClose, onModifier, onGenere }: {
  emp: Employee; contrat: Contrat; entreprise: Entreprise; onClose: () => void; onModifier: () => void; onGenere: (id: string) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState("");
  const manquants = champsManquantsContrat(emp, contrat, entreprise);
  const complet = manquants.length === 0;
  const groupes = (["entreprise", "salarie", "contrat"] as const).map((ou) => ({ ou, champs: manquants.filter((m) => m.ou === ou) })).filter((g) => g.champs.length > 0);

  // Le téléchargement vaut remise du contrat pour signature : la date d'édition est enregistrée.
  const pdf = async () => {
    setBusy(true); setErreur("");
    try {
      await exportHtmlToPdf(buildContratHtml(emp, contrat, entreprise), nomFichierContrat(contrat, "pdf"), { paginerParBlocs: true });
      await onGenere(contrat.id); onClose();
    } catch { setErreur("Impossible de générer le PDF. Réessayez ou téléchargez la version Word."); }
    finally { setBusy(false); }
  };
  const word = async () => {
    telechargerContratWord(buildContratHtml(emp, contrat, entreprise), nomFichierContrat(contrat, "doc"));
    await onGenere(contrat.id); onClose();
  };

  return (
    <Modal title={`Contrat ${contrat.type} — ${emp.nom} ${emp.prenom}`} onClose={onClose} width={560}>
      {complet ? (
        <div className="text-[12px] text-foreground mb-3">
          <div className="text-primary font-bold mb-1">✅ Toutes les informations sont renseignées.</div>
          Le contrat est généré à partir des fiches de l'application, sans champ à compléter : il est prêt à être imprimé et signé.
          {contrat.genereLe && <div className="text-muted-foreground text-[11px] mt-1">Dernière édition le {new Date(contrat.genereLe).toLocaleDateString("fr-FR")}.</div>}
        </div>
      ) : (
        <div className="text-[12px] text-foreground mb-3">
          <div className="text-destructive font-bold mb-2">⛔ Informations manquantes : à compléter avant de télécharger.</div>
          {groupes.map((g) => (
            <div key={g.ou} className="mb-2">
              <div className="text-muted-foreground text-[11px]">{OU[g.ou]}</div>
              <ul className="list-disc ml-5">{g.champs.map((c) => <li key={c.libelle}>{c.libelle}</li>)}</ul>
            </div>
          ))}
        </div>
      )}
      {erreur && <div className="text-destructive text-[11px] mb-2">{erreur}</div>}
      <div className="flex gap-3 justify-end mt-3 flex-wrap">
        <button onClick={onClose} className="px-4 py-2 border border-muted-foreground text-muted-foreground rounded-lg font-bold text-[13px]">Fermer</button>
        {!complet && manquants.some((m) => m.ou === "contrat") && <button onClick={onModifier} className="px-4 py-2 border border-primary text-primary rounded-lg font-bold text-[13px]">✏️ Compléter le contrat</button>}
        <button onClick={word} disabled={!complet} className="px-4 py-2 border border-primary text-primary rounded-lg font-bold text-[13px] disabled:opacity-40">📄 Word (modifiable)</button>
        <button onClick={pdf} disabled={busy || !complet} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg font-bold text-[13px] disabled:opacity-40">{busy ? "Génération…" : "⬇️ PDF à signer"}</button>
      </div>
    </Modal>
  );
}

function ContratForm({ initial, employees, autresContrats = [], onClose, onSave }: {
  initial: Contrat | null;
  employees: Employee[];
  autresContrats?: Contrat[];
  onClose: () => void;
  onSave: (c: Omit<Contrat, "id"> & { id?: string }) => Promise<void>;
}) {
  const [matricule, setMat] = useState(initial?.matricule || employees[0]?.matricule || "");
  const [type, setType] = useState<Contrat["type"]>(initial?.type || "CDI");
  const [dateDebut, setDD] = useState(initial?.dateDebut || "");
  const [dateFin, setDF] = useState(initial?.dateFin || "");
  const empDe = (m: string) => employees.find((e) => e.matricule === m);
  const [periodeEssaiMois, setPE] = useState(initial?.periodeEssaiMois ?? periodeEssaiMaxMois(empDe(initial?.matricule || employees[0]?.matricule || "")?.statut));
  const [lieuTravail, setLT] = useState(initial?.lieuTravail || "Dakar");
  const [remuneration, setRem] = useState(initial?.remuneration || (() => { const e = empDe(initial?.matricule || employees[0]?.matricule || ""); return e ? (e.salaireBase || 0) + (e.sursalaire || 0) : 0; })());
  const [clausesParticulieres, setCP] = useState(initial?.clausesParticulieres || "");
  const [motif, setMotif] = useState(initial?.motif || "");
  const [diplome, setDiplome] = useState(initial?.diplome || "");
  const [mission, setMission] = useState(initial?.mission || empDe(initial?.matricule || employees[0]?.matricule || "")?.fonction || "");
  const [teletravail, setTele] = useState(initial?.teletravail || false);
  const [horaires, setHoraires] = useState(initial?.horaires || "");
  const [lieuSignature, setLS] = useState(initial?.lieuSignature || "Dakar");
  const [dateSignature, setDS] = useState(initial?.dateSignature || "");

  const controle = controlerContrat(
    { id: initial?.id, matricule, type, dateDebut, dateFin: dateFin || null, periodeEssaiMois },
    empDe(matricule)?.statut, autresContrats,
  );

  return (
    <Modal title={initial ? "Modifier le contrat" : "Nouveau contrat"} onClose={onClose} width={620}>
      <Field label="Employé">
        <select value={matricule} onChange={(e) => {
          const m = e.target.value; setMat(m);
          if (!initial) { const emp = empDe(m); setPE(periodeEssaiMaxMois(emp?.statut)); setRem(emp ? (emp.salaireBase || 0) + (emp.sursalaire || 0) : 0); }
        }} className={inputClass}>
          {employees.map((e) => <option key={e.matricule} value={e.matricule}>{e.nom} {e.prenom} ({e.matricule})</option>)}
        </select>
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Type">
          <select value={type} onChange={(e) => setType(e.target.value as Contrat["type"])} className={inputClass}>
            <option value="CDI">CDI</option>
            <option value="CDD">CDD</option>
            <option value="Stage">Stage</option>
          </select>
        </Field>
        <Field label="Date début"><input type="date" value={dateDebut} onChange={(e) => setDD(e.target.value)} className={inputClass} /></Field>
        <Field label="Date fin (CDD / stage)"><input type="date" value={dateFin || ""} onChange={(e) => setDF(e.target.value)} className={inputClass} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Période d'essai (mois)"><input type="number" min={0} max={12} value={periodeEssaiMois} onChange={(e) => setPE(+e.target.value)} className={inputClass} /></Field>
        <Field label="Rémunération brute (FCFA)"><input type="number" value={remuneration} onChange={(e) => setRem(+e.target.value)} className={inputClass} /></Field>
      </div>
      <Field label="Lieu de travail"><input value={lieuTravail} onChange={(e) => setLT(e.target.value)} className={inputClass} /></Field>
      {type === "CDD" && <Field label="Motif du CDD (obligatoire)"><textarea value={motif} onChange={(e) => setMotif(e.target.value)} rows={2} className={inputClass} placeholder="Ex. : remplacement de M. X absent ; surcroît temporaire d'activité ; mission déterminée…" /></Field>}
      {type === "Stage" && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Mission / poste du stagiaire"><input value={mission} onChange={(e) => setMission(e.target.value)} className={inputClass} /></Field>
            <Field label="Diplôme préparé ou obtenu"><input value={diplome} onChange={(e) => setDiplome(e.target.value)} className={inputClass} placeholder="Ex. : Licence en génie logiciel" /></Field>
          </div>
          <label className="flex items-center gap-2 text-[12px] text-foreground mb-3"><input type="checkbox" checked={teletravail} onChange={(e) => setTele(e.target.checked)} /> Stage effectué en télétravail</label>
        </>
      )}
      {type !== "CDI" && <Field label={type === "Stage" ? "Horaires du stage (obligatoire)" : "Horaires de travail (facultatif)"}><input value={horaires} onChange={(e) => setHoraires(e.target.value)} className={inputClass} placeholder="Ex. : du lundi au vendredi, de 9h à 17h" /></Field>}
      {type === "CDI" && <Field label="Horaires de travail (facultatif)"><input value={horaires} onChange={(e) => setHoraires(e.target.value)} className={inputClass} placeholder="Vide = 40 heures par semaine" /></Field>}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Lieu de signature"><input value={lieuSignature} onChange={(e) => setLS(e.target.value)} className={inputClass} /></Field>
        <Field label="Date de signature"><input type="date" value={dateSignature || ""} onChange={(e) => setDS(e.target.value)} className={inputClass} /></Field>
      </div>
      <Field label="Clauses particulières"><textarea value={clausesParticulieres} onChange={(e) => setCP(e.target.value)} className={inputClass} rows={3} /></Field>
      {(controle.erreurs.length > 0 || controle.alertes.length > 0) && (
        <div className="mt-2 space-y-1 text-[11px]">
          {controle.erreurs.map((m) => <div key={m} className="text-destructive">⛔ {m}</div>)}
          {controle.alertes.map((m) => <div key={m} className="text-senpaie-yellow">⚠️ {m}</div>)}
        </div>
      )}
      <div className="flex gap-3 justify-end mt-3">
        <button onClick={onClose} className="px-4 py-2 border border-muted-foreground text-muted-foreground rounded-lg font-bold text-[13px]">Annuler</button>
        <button onClick={() => onSave({ id: initial?.id, matricule, type, dateDebut, dateFin: dateFin || null, periodeEssaiMois, lieuTravail, remuneration, clausesParticulieres,
          motif: type === "CDD" ? motif : "", diplome: type === "Stage" ? diplome : "", mission: type === "Stage" ? mission : "", teletravail: type === "Stage" && teletravail,
          horaires, lieuSignature, dateSignature: dateSignature || dateDebut || null, genereLe: initial?.genereLe ?? null })}
          className="px-4 py-2 bg-primary text-primary-foreground rounded-lg font-bold text-[13px] disabled:opacity-40" disabled={!matricule || !dateDebut || ((type === "Stage") && !dateFin) || controle.erreurs.length > 0}>
          💾 Enregistrer
        </button>
      </div>
    </Modal>
  );
}

export { buildContratHtml } from "@/lib/contratTemplates";

export default ContratsPage;