import { useState } from "react";
import type { Employee, Convention } from "@/lib/payroll";
import { fmt } from "@/lib/payroll";
import { Modal, Field, inputClass } from "./Modal";
import { EMPTY_EMPLOYEE, SMIG_MENSUEL } from "@/lib/constants";
import { ribValide } from "@/lib/virements";

// ── Employee Form ─────────────────────────────────────────────────────────────
interface EmpFormProps {
  initial: Employee | null;
  onSave: (emp: Employee) => void;
  onClose: () => void;
  existingMats: string[];
  archivedMats?: string[];
  conventions: Convention[];
  /** Convention de l'entreprise, proposée pour un nouveau salarié */
  conventionParDefaut?: string;
}

export function EmployeeForm({ initial, onSave, onClose, existingMats, archivedMats = [], conventions, conventionParDefaut }: EmpFormProps) {
  const [form, setForm] = useState<Employee>({ ...EMPTY_EMPLOYEE, ...(!initial && conventionParDefaut && conventions.some((c) => c.nom === conventionParDefaut) ? { convention: conventionParDefaut } : {}), ...initial });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (k: keyof Employee, v: string | number | boolean) => setForm((f) => ({ ...f, [k]: v }));

  const selectedCC = conventions.find((c) => c.nom === form.convention);
  const availableCats = selectedCC ? selectedCC.categories : [];

  const handleCatChange = (catCode: string) => {
    set("categorie", catCode);
    const cat = availableCats.find((c) => c.code === catCode);
    if (cat) {
      set("statut", cat.statut);
      if (!form.salaireBase || form.salaireBase === 0) set("salaireBase", cat.salaireMinima);
    }
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.matricule.trim()) e.matricule = "Requis";
    if (!initial?.matricule && existingMats.includes(form.matricule.trim())) e.matricule = "Matricule déjà existant";
    else if (!initial?.matricule && archivedMats.includes(form.matricule.trim())) e.matricule = "Ce matricule appartient à une fiche archivée : restaurez-la ou choisissez un autre matricule";
    if (!form.prenom.trim()) e.prenom = "Requis";
    if (!form.nom.trim()) e.nom = "Requis";
    if (!form.fonction.trim()) e.fonction = "Requis";
    if (!form.dateEntree) e.dateEntree = "Requis";
    if (form.rib && !ribValide(form.rib)) e.rib = "RIB / IBAN invalide : IBAN de 28 caractères (SN08…) ou RIB de 24 caractères";
    if (!(form.salaireBase > 0)) e.salaireBase = "Doit être > 0";
    // Contrôle SMIG + minimum conventionnel (bloquant)
    const sb = +form.salaireBase || 0;
    if (sb > 0 && sb < SMIG_MENSUEL) {
      e.salaireBase = `Sous le SMIG (${SMIG_MENSUEL.toLocaleString("fr-FR")} FCFA)`;
    }
    const cat = availableCats.find((c) => c.code === form.categorie);
    if (cat && sb > 0 && sb < cat.salaireMinima) {
      e.salaireBase = `Sous le minimum conventionnel ${form.convention} · ${cat.code} (${cat.salaireMinima.toLocaleString("fr-FR")} FCFA)`;
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = () => {
    if (validate()) onSave({
      ...form, salaireBase: +form.salaireBase, sursalaire: +form.sursalaire,
      enfants: +form.enfants, femmes: +form.femmes,
      heuresAbsence: +(form.heuresAbsence || 0), heuresAbsMaladie: +(form.heuresAbsMaladie || 0),
      tauxMaladie: +(form.tauxMaladie || 0), nbPaniers: +(form.nbPaniers || 0),
      hs115: +(form.hs115 || 0), hs140: +(form.hs140 || 0), hs160: +(form.hs160 || 0), hs200: +(form.hs200 || 0),
      avanceTabaski: +(form.avanceTabaski || 0), avanceCaisse: +(form.avanceCaisse || 0),
      avanceFinanciere: +(form.avanceFinanciere || 0), retCooperative: +(form.retCooperative || 0),
      fraisMedicaux: +(form.fraisMedicaux || 0), indKilometrique: +(form.indKilometrique || 0),
      gratification: +(form.gratification || 0), regulIR: +(form.regulIR || 0),
    });
  };

  return (
    <div>
      {/* Infos personnelles */}
      <div className="mb-5">
        <div className="text-primary text-xs font-bold mb-3 pb-2 border-b border-border">🪪 Informations personnelles</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5">
          {([
            { label: "Matricule *", key: "matricule" as const, disabled: !!initial?.matricule },
            { label: "Prénom *", key: "prenom" as const },
            { label: "Nom *", key: "nom" as const },
            { label: "Lieu de naissance", key: "lieuNaissance" as const },
            { label: "Nationalité", key: "nationalite" as const },
            { label: "Téléphone", key: "telephone" as const },
            { label: "Email", key: "email" as const },
            { label: "Adresse", key: "adresse" as const },
          ]).map((f) => (
            <Field key={f.key} label={f.label}>
              <input type="text" value={String(form[f.key])} onChange={(e) => set(f.key, e.target.value)} disabled={f.disabled}
                className={`${inputClass} ${f.disabled ? "opacity-50" : ""} ${errors[f.key] ? "border-destructive" : ""}`} />
              {errors[f.key] && <div className="text-destructive text-[11px] mt-1">⚠ {errors[f.key]}</div>}
            </Field>
          ))}
          <Field label="Sexe">
            <select value={form.sexe} onChange={(e) => set("sexe", e.target.value)} className={inputClass}>
              <option value="M">M</option><option value="F">F</option>
            </select>
          </Field>
          <Field label="Date de naissance">
            <input type="date" value={form.dateNaissance} onChange={(e) => set("dateNaissance", e.target.value)} className={inputClass} />
          </Field>
          <Field label="N° carte d'identité (contrat)"><input value={form.numeroCni || ""} onChange={(e) => set("numeroCni", e.target.value)} className={inputClass} /></Field>
          <Field label="Résidence habituelle (si différente de l'adresse)"><input value={form.residence || ""} onChange={(e) => set("residence", e.target.value)} className={inputClass} /></Field>
          <Field label="Filiation : nom du père (contrat)"><input value={form.filiationPere || ""} onChange={(e) => set("filiationPere", e.target.value)} className={inputClass} /></Field>
          <Field label="Filiation : nom de la mère (contrat)"><input value={form.filiationMere || ""} onChange={(e) => set("filiationMere", e.target.value)} className={inputClass} /></Field>
        </div>
      </div>

      {/* Paiement du salaire */}
      <div className="mb-5">
        <div className="text-primary text-xs font-bold mb-3 pb-2 border-b border-border">🏦 Paiement du salaire</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-5">
          <Field label="Mode de paiement">
            <select value={form.modePaiement || "virement"} onChange={(e) => set("modePaiement", e.target.value)} className={inputClass}>
              <option value="virement">Virement</option><option value="especes">Espèces</option><option value="cheque">Chèque</option>
            </select>
          </Field>
          <Field label="Banque">
            <input type="text" value={form.banque || ""} onChange={(e) => set("banque", e.target.value)} className={inputClass} />
          </Field>
          <Field label="RIB / IBAN">
            <input type="text" value={form.rib || ""} onChange={(e) => set("rib", e.target.value)} placeholder="SN08 … ou 24 caractères"
              className={`${inputClass} ${errors.rib ? "border-destructive" : ""}`} />
            {errors.rib && <div className="text-destructive text-[11px] mt-1">⚠ {errors.rib}</div>}
          </Field>
        </div>
      </div>

      {/* Situation familiale */}
      <div className="mb-5">
        <div className="text-primary text-xs font-bold mb-3 pb-2 border-b border-border">👨‍👩‍👧 Situation familiale</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-5">
          <Field label="Situation de famille">
            <select value={form.situationFamille} onChange={(e) => set("situationFamille", e.target.value)} className={inputClass}>
              {["Célibataire", "Marié(e)", "Veuf(ve)", "Divorcé(e)"].map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </Field>
          <Field label="Nombre de femmes">
            <input type="number" value={form.femmes} onChange={(e) => set("femmes", e.target.value)} className={inputClass} />
          </Field>
          <Field label="Nombre d'enfants">
            <input type="number" value={form.enfants} onChange={(e) => set("enfants", e.target.value)} className={inputClass} />
          </Field>
          {form.situationFamille === "Marié(e)" && (
            <label className="flex items-start gap-2 text-[12px] text-foreground sm:col-span-3 mb-3 cursor-pointer">
              <input type="checkbox" checked={!!form.conjointSansRevenu} onChange={(e) => set("conjointSansRevenu", e.target.checked)} className="mt-0.5" />
              <span>Conjoint sans revenus imposables <span className="text-muted-foreground">(+0,5 part d'IR, CGI art. 174 §3)</span></span>
            </label>
          )}
        </div>
      </div>

      {/* Infos professionnelles */}
      <div className="mb-5">
        <div className="text-primary text-xs font-bold mb-3 pb-2 border-b border-border">💼 Informations professionnelles</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5">
          <Field label="Fonction *">
            <input value={form.fonction} onChange={(e) => set("fonction", e.target.value)} className={`${inputClass} ${errors.fonction ? "border-destructive" : ""}`} />
            {errors.fonction && <div className="text-destructive text-[11px] mt-1">⚠ {errors.fonction}</div>}
          </Field>
          <Field label="Type de contrat">
            <select value={form.contrat} onChange={(e) => set("contrat", e.target.value)} className={inputClass}>
              {["CDI", "CDD", "Stage", "Prestation"].map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </Field>
          <Field label="Convention collective">
            <select value={form.convention} onChange={(e) => { set("convention", e.target.value); set("categorie", ""); }} className={inputClass}>
              <option value="">— Aucune —</option>
              {conventions.map((cc) => <option key={cc.id} value={cc.nom}>{cc.nom} · {cc.secteur}</option>)}
            </select>
          </Field>
          <Field label="Catégorie">
            {availableCats.length > 0 ? (
              <select value={form.categorie} onChange={(e) => handleCatChange(e.target.value)} className={inputClass}>
                <option value="">— Sélectionner —</option>
                {availableCats.map((cat) => <option key={cat.id} value={cat.code}>{cat.code} · {cat.libelle} (min. {fmt(cat.salaireMinima)} F)</option>)}
              </select>
            ) : (
              <input value={form.categorie} onChange={(e) => set("categorie", e.target.value)} placeholder="ex: 3_ème" className={inputClass} />
            )}
          </Field>
          <Field label="Statut">
            <select value={form.statut} onChange={(e) => set("statut", e.target.value)} className={inputClass}>
              {["employés", "agents de maîtrise", "cadres", "ouvriers"].map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </Field>
          <Field label="Date d'entrée *">
            <input type="date" value={form.dateEntree} onChange={(e) => set("dateEntree", e.target.value)} className={`${inputClass} ${errors.dateEntree ? "border-destructive" : ""}`} />
            {errors.dateEntree && <div className="text-destructive text-[11px] mt-1">⚠ {errors.dateEntree}</div>}
          </Field>
        </div>
      </div>

      {/* Rémunération */}
      <div className="mb-5">
        <div className="text-primary text-xs font-bold mb-3 pb-2 border-b border-border">💰 Rémunération</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5">
          <Field label="Salaire de base (FCFA) *">
            <input type="number" value={form.salaireBase} onChange={(e) => set("salaireBase", e.target.value)} className={`${inputClass} ${errors.salaireBase ? "border-destructive" : ""}`} />
            {errors.salaireBase && <div className="text-destructive text-[11px] mt-1">⚠ {errors.salaireBase}</div>}
          </Field>
          <Field label="Sursalaire (FCFA)">
            <input type="number" value={form.sursalaire} onChange={(e) => set("sursalaire", e.target.value)} className={inputClass} />
          </Field>
        </div>
      </div>

      {/* Heures supplémentaires */}
      <div className="mb-5">
        <div className="text-primary text-xs font-bold mb-3 pb-2 border-b border-border">⏱️ Heures Supplémentaires</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-5">
          <Field label="HS 115%">
            <input type="number" min="0" value={form.hs115 || ""} onChange={(e) => set("hs115", e.target.value)} placeholder="0" className={inputClass} />
          </Field>
          <Field label="HS 140%">
            <input type="number" min="0" value={form.hs140 || ""} onChange={(e) => set("hs140", e.target.value)} placeholder="0" className={inputClass} />
          </Field>
          <Field label="HS 160%">
            <input type="number" min="0" value={form.hs160 || ""} onChange={(e) => set("hs160", e.target.value)} placeholder="0" className={inputClass} />
          </Field>
          <Field label="HS 200%">
            <input type="number" min="0" value={form.hs200 || ""} onChange={(e) => set("hs200", e.target.value)} placeholder="0" className={inputClass} />
          </Field>
        </div>
      </div>

      {/* Absences & Maladie */}
      <div className="mb-5">
        <div className="text-primary text-xs font-bold mb-3 pb-2 border-b border-border">🏥 Absences & Maladie</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-5">
          <Field label="Heures d'absence">
            <input type="number" min="0" value={form.heuresAbsence || ""} onChange={(e) => set("heuresAbsence", e.target.value)} placeholder="0" className={inputClass} />
          </Field>
          <Field label="Heures abs. maladie">
            <input type="number" min="0" value={form.heuresAbsMaladie || ""} onChange={(e) => set("heuresAbsMaladie", e.target.value)} placeholder="0" className={inputClass} />
          </Field>
          <Field label="Maintien salaire maladie (0 à 1)">
            <input type="number" min="0" max="1" step="0.01" value={form.tauxMaladie || ""} onChange={(e) => set("tauxMaladie", e.target.value)} placeholder="1 = 100 % (par défaut)" className={inputClass} />
          </Field>
        </div>
      </div>

      {/* Indemnités supplémentaires */}
      <div className="mb-5">
        <div className="text-primary text-xs font-bold mb-3 pb-2 border-b border-border">🎫 Indemnités supplémentaires</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5">
          <Field label="Nombre de paniers">
            <input type="number" min="0" value={form.nbPaniers || ""} onChange={(e) => set("nbPaniers", e.target.value)} placeholder="0" className={inputClass} />
          </Field>
          <Field label="Indemnité kilométrique (FCFA)">
            <input type="number" min="0" value={form.indKilometrique || ""} onChange={(e) => set("indKilometrique", e.target.value)} placeholder="0" className={inputClass} />
          </Field>
          <Field label="Gratification / 13e mois du mois (FCFA)">
            <input type="number" min="0" value={form.gratification || ""} onChange={(e) => set("gratification", e.target.value)} placeholder="0" className={inputClass} />
          </Field>
          <Field label="Régularisation IR (+ retenue, − remboursement)">
            <input type="number" value={form.regulIR || ""} onChange={(e) => set("regulIR", e.target.value)} placeholder="0" className={inputClass} />
          </Field>
        </div>
        <div className="text-muted-foreground text-[10px] -mt-2">
          La gratification est soumise aux cotisations et imposée sans être multipliée par 12. Ces deux montants ne valent que pour le mois en cours : ils sont remis à zéro à la clôture.
        </div>
      </div>

      {/* Avances & Retenues */}
      <div className="mb-5">
        <div className="text-primary text-xs font-bold mb-3 pb-2 border-b border-border">💸 Avances & Retenues Diverses</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-5">
          <Field label="Avance Tabaski/Noël">
            <input type="number" min="0" value={form.avanceTabaski || ""} onChange={(e) => set("avanceTabaski", e.target.value)} placeholder="0" className={inputClass} />
          </Field>
          <Field label="Avance caisse">
            <input type="number" min="0" value={form.avanceCaisse || ""} onChange={(e) => set("avanceCaisse", e.target.value)} placeholder="0" className={inputClass} />
          </Field>
          <Field label="Avance financière">
            <input type="number" min="0" value={form.avanceFinanciere || ""} onChange={(e) => set("avanceFinanciere", e.target.value)} placeholder="0" className={inputClass} />
          </Field>
          <Field label="Retenue coopérative">
            <input type="number" min="0" value={form.retCooperative || ""} onChange={(e) => set("retCooperative", e.target.value)} placeholder="0" className={inputClass} />
          </Field>
          <Field label="Frais médicaux">
            <input type="number" min="0" value={form.fraisMedicaux || ""} onChange={(e) => set("fraisMedicaux", e.target.value)} placeholder="0" className={inputClass} />
          </Field>
        </div>
      </div>

      <div className="flex gap-3 justify-end pt-2 border-t border-border">
        <button onClick={onClose} className="px-4 py-2 bg-transparent border border-muted-foreground text-muted-foreground rounded-lg font-bold text-[13px] cursor-pointer">Annuler</button>
        <button onClick={handleSave} className="px-5 py-2.5 bg-primary text-primary-foreground rounded-lg font-bold text-[13px] cursor-pointer border-none">💾 Enregistrer</button>
      </div>
    </div>
  );
}

