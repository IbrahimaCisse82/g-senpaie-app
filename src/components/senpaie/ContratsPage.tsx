import { useState } from "react";
import type { Employee, Entreprise } from "@/lib/payroll";
import { useContrats, type Contrat } from "@/hooks/useRH";
import { exportHtmlToPdf } from "@/lib/pdfExport";
import { buildContratHtml, nomFichierContrat, telechargerContratWord, type ContratOptions } from "@/lib/contratTemplates";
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
  const { contrats, save, remove } = useContrats(userId, entrepriseId);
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
              <tr><td colSpan={5} className="py-4 text-center text-muted-foreground">Aucun contrat enregistré</td></tr>
            ) : contrats.map((c) => {
              const emp = employees.find((e) => e.matricule === c.matricule);
              return (
                <tr key={c.id} className="border-b border-border">
                  <td className="py-1.5 px-3">{emp ? `${emp.nom} ${emp.prenom}` : c.matricule}</td>
                  <td className="py-1.5 px-3"><span className="px-2 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-bold">{c.type}</span></td>
                  <td className="py-1.5 px-3">{c.dateDebut}{c.dateFin ? ` → ${c.dateFin}` : " · durée indéterminée"}</td>
                  <td className="py-1.5 px-3 text-right">{fmt(c.remuneration)} F</td>
                  <td className="py-1.5 px-3 text-right">
                    <button onClick={() => setAGenerer(c)} className="text-primary font-bold mx-1" title="Télécharger le contrat en PDF ou en Word">⬇️ Télécharger</button>
                    <button onClick={() => setShowForm(c)} className="text-primary mx-1">✏️</button>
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
        return emp ? <GenererContratModal emp={emp} contrat={aGenerer} entreprise={entreprise} onClose={() => setAGenerer(null)} /> : null;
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

const CLE_REP = "gsenpaie.contrat.representant";

function GenererContratModal({ emp, contrat, entreprise, onClose }: { emp: Employee; contrat: Contrat; entreprise: Entreprise; onClose: () => void }) {
  const memo = (() => { try { return JSON.parse(localStorage.getItem(CLE_REP) || "{}") as { representant?: string; qualite?: string }; } catch { return {}; } })();
  const [representant, setRep] = useState(memo.representant || "");
  const [qualite, setQualite] = useState(memo.qualite || "Directeur Général");
  const [motifCdd, setMotif] = useState("");
  const [diplome, setDiplome] = useState("");
  const [mission, setMission] = useState(emp.fonction || "");
  const [teletravail, setTele] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState("");
  const cdd = contrat.type === "CDD";
  const stage = contrat.type === "Stage";
  const options: ContratOptions = { representant, qualiteRepresentant: qualite, motifCdd, diplome, missionStage: mission, teletravail };
  const manque = cdd && !motifCdd.trim() ? "Le motif du CDD est obligatoire." : "";

  const memoriser = () => { try { localStorage.setItem(CLE_REP, JSON.stringify({ representant, qualite })); } catch { /* stockage indisponible */ } };
  const pdf = async () => {
    setBusy(true); setErreur(""); memoriser();
    try { await exportHtmlToPdf(buildContratHtml(emp, contrat, entreprise, options), nomFichierContrat(contrat, "pdf"), { paginerParBlocs: true }); onClose(); }
    catch { setErreur("Impossible de générer le PDF. Réessayez ou téléchargez la version Word."); }
    finally { setBusy(false); }
  };
  const word = () => { memoriser(); telechargerContratWord(buildContratHtml(emp, contrat, entreprise, options), nomFichierContrat(contrat, "doc")); onClose(); };

  return (
    <Modal title={`Télécharger le contrat ${contrat.type} — ${emp.nom} ${emp.prenom}`} onClose={onClose} width={560}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Représentant de l'employeur"><input value={representant} onChange={(e) => setRep(e.target.value)} className={inputClass} placeholder="Nom et prénom" /></Field>
        <Field label="Qualité"><input value={qualite} onChange={(e) => setQualite(e.target.value)} className={inputClass} /></Field>
      </div>
      {cdd && <Field label="Motif du CDD (obligatoire)"><textarea value={motifCdd} onChange={(e) => setMotif(e.target.value)} rows={2} className={inputClass} placeholder="Ex. : remplacement de M. X absent ; surcroît temporaire d'activité ; mission déterminée…" /></Field>}
      {stage && (
        <>
          <Field label="Mission / poste du stagiaire"><input value={mission} onChange={(e) => setMission(e.target.value)} className={inputClass} /></Field>
          <Field label="Diplôme préparé ou obtenu"><input value={diplome} onChange={(e) => setDiplome(e.target.value)} className={inputClass} placeholder="Ex. : Licence professionnelle en génie logiciel" /></Field>
          <label className="flex items-center gap-2 text-[12px] text-foreground mb-3"><input type="checkbox" checked={teletravail} onChange={(e) => setTele(e.target.checked)} /> Stage effectué en télétravail</label>
        </>
      )}
      <div className="text-muted-foreground text-[10px] mb-2">Ces informations figurent uniquement dans le document téléchargé. Les champs laissés vides apparaissent en pointillés, à compléter à la main.</div>
      {(manque || erreur) && <div className="text-destructive text-[11px] mb-2">{manque || erreur}</div>}
      <div className="flex gap-3 justify-end mt-3">
        <button onClick={onClose} className="px-4 py-2 border border-muted-foreground text-muted-foreground rounded-lg font-bold text-[13px]">Annuler</button>
        <button onClick={word} disabled={!!manque} className="px-4 py-2 border border-primary text-primary rounded-lg font-bold text-[13px] disabled:opacity-40">📄 Word (modifiable)</button>
        <button onClick={pdf} disabled={busy || !!manque} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg font-bold text-[13px] disabled:opacity-40">{busy ? "Génération…" : "⬇️ PDF"}</button>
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
      <Field label="Clauses particulières"><textarea value={clausesParticulieres} onChange={(e) => setCP(e.target.value)} className={inputClass} rows={3} /></Field>
      {(controle.erreurs.length > 0 || controle.alertes.length > 0) && (
        <div className="mt-2 space-y-1 text-[11px]">
          {controle.erreurs.map((m) => <div key={m} className="text-destructive">⛔ {m}</div>)}
          {controle.alertes.map((m) => <div key={m} className="text-senpaie-yellow">⚠️ {m}</div>)}
        </div>
      )}
      <div className="flex gap-3 justify-end mt-3">
        <button onClick={onClose} className="px-4 py-2 border border-muted-foreground text-muted-foreground rounded-lg font-bold text-[13px]">Annuler</button>
        <button onClick={() => onSave({ id: initial?.id, matricule, type, dateDebut, dateFin: dateFin || null, periodeEssaiMois, lieuTravail, remuneration, clausesParticulieres })}
          className="px-4 py-2 bg-primary text-primary-foreground rounded-lg font-bold text-[13px] disabled:opacity-40" disabled={!matricule || !dateDebut || ((type === "Stage") && !dateFin) || controle.erreurs.length > 0}>
          💾 Enregistrer
        </button>
      </div>
    </Modal>
  );
}

export { buildContratHtml } from "@/lib/contratTemplates";

export default ContratsPage;