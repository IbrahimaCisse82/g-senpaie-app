import { useState, useMemo, useRef } from "react";
import type { Employee, PayrollResult, Convention } from "@/lib/payroll";
import { fmt, getAnciennete } from "@/lib/payroll";
import { Modal, Field, inputClass } from "./Modal";
import { EMPTY_EMPLOYEE } from "@/lib/constants";
import { parseEmployeeFile, downloadImportTemplate, exportEmployeesXlsx, type ImportRowError } from "@/lib/employeeImport";
import { useProgressiveList } from "@/hooks/useProgressiveList";
import { construireVirements, virementsCsv, ribValide } from "@/lib/virements";
import { MOIS } from "@/lib/payroll";
import { avertir } from "@/lib/dialog";

/** SMIG mensuel de référence Sénégal (FCFA) */
const SMIG_MENSUEL = 64281;

interface EmployeeListProps {
  employees: (Employee & { paie: PayrollResult })[];
  search: string;
  onSearchChange: (s: string) => void;
  onAdd: () => void;
  onEdit: (emp: Employee) => void;
  onDelete: (matricule: string) => void;
  onBulletin: (emp: Employee) => void;
  canWrite?: boolean;
  onImport?: (emps: Employee[]) => Promise<void>;
  archived?: (Employee & { archivedAt: string })[];
  /** Tous les salariés actifs (la liste affichée peut être filtrée par la recherche). */
  tous?: (Employee & { paie: PayrollResult })[];
  onRestore?: (matricule: string) => Promise<void>;
}

type SortKey = "nom" | "net" | "brut" | "anciennete";
type SortDir = "asc" | "desc";

export function EmployeeList({ employees, search, onSearchChange, onAdd, onEdit, onDelete, onBulletin, canWrite = true, onImport, archived = [], onRestore, tous }: EmployeeListProps) {
  const [showArchived, setShowArchived] = useState(false);

  const exporterVirements = async () => {
    const d = new Date();
    const periode = `${MOIS[d.getMonth()]} ${d.getFullYear()}`;
    const r = construireVirements(tous ?? employees, `Salaire ${periode}`);
    if (!r.lignes.length) { await avertir("Aucun virement à générer : renseignez le RIB des salariés payés par virement.", "Fichier de virements"); return; }
    const blob = new Blob([virementsCsv(r)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `virements-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}.csv`; a.click();
    URL.revokeObjectURL(url);
    const lignes = r.exclus.length ? `\n\nNon inclus (${r.exclus.length}) :\n` + r.exclus.slice(0, 10).map((x) => `• ${x.nom} (${x.matricule}) : ${x.motif}`).join("\n") : "";
    await avertir(`${r.lignes.length} virement(s) pour un total de ${fmt(r.total)} F.${lignes}`, "Fichier de virements");
  };
  const [expanded, setExpanded] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [importReport, setImportReport] = useState<{ ok: number; errors: ImportRowError[] } | null>(null);
  const [filterStatut, setFilterStatut] = useState("");
  const [filterContrat, setFilterContrat] = useState("");
  const [filterConvention, setFilterConvention] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("nom");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [showFilters, setShowFilters] = useState(false);

  const handleFile = async (file: File) => {
    if (!onImport) return;
    setImporting(true);
    try {
      const { employees: parsed, errors } = await parseEmployeeFile(file, employees.map((e) => e.matricule));
      if (parsed.length) await onImport(parsed);
      setImportReport({ ok: parsed.length, errors });
    } catch (e) {
      setImportReport({ ok: 0, errors: [{ ligne: 0, message: e instanceof Error && e.message ? e.message : "Fichier illisible — utilisez le modèle Excel." }] });
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  // Extract unique values for filters
  const statuts = useMemo(() => [...new Set(employees.map((e) => e.statut).filter(Boolean))], [employees]);
  const contrats = useMemo(() => [...new Set(employees.map((e) => e.contrat).filter(Boolean))], [employees]);
  const conventions = useMemo(() => [...new Set(employees.map((e) => e.convention).filter(Boolean))], [employees]);

  const activeFilters = [filterStatut, filterContrat, filterConvention].filter(Boolean).length;

  // Filter & sort
  const displayed = useMemo(() => {
    let list = [...employees];
    if (filterStatut) list = list.filter((e) => e.statut === filterStatut);
    if (filterContrat) list = list.filter((e) => e.contrat === filterContrat);
    if (filterConvention) list = list.filter((e) => e.convention === filterConvention);

    list.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "nom": cmp = `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`); break;
        case "net": cmp = a.paie.net - b.paie.net; break;
        case "brut": cmp = a.paie.brut - b.paie.brut; break;
        case "anciennete": cmp = getAnciennete(a.dateEntree) - getAnciennete(b.dateEntree); break;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return list;
  }, [employees, filterStatut, filterContrat, filterConvention, sortKey, sortDir]);

  const prog = useProgressiveList(displayed, 50, `${search}|${filterStatut}|${filterContrat}|${filterConvention}|${sortKey}|${sortDir}`);
  const clearFilters = () => { setFilterStatut(""); setFilterContrat(""); setFilterConvention(""); };

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => d === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDir("asc"); }
  };

  return (
    <div className="page-enter">
      <div className="page-section flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
        <div>
          <h1 className="text-foreground text-xl font-extrabold mb-1">Gestion des Employés</h1>
          <div className="text-muted-foreground text-[11px]">{displayed.length} employé{displayed.length > 1 ? "s" : ""} affiché{displayed.length > 1 ? "s" : ""} sur {employees.length}</div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canWrite && (
            <button onClick={() => void exporterVirements()} className="px-3 py-2.5 bg-transparent border border-border text-muted-foreground rounded-lg font-bold text-[11px] cursor-pointer hover:text-foreground whitespace-nowrap">
              🏦 Fichier de virements
            </button>
          )}
          <button onClick={() => void exportEmployeesXlsx(employees)} className="px-3 py-2.5 bg-transparent border border-border text-muted-foreground rounded-lg font-bold text-[11px] cursor-pointer hover:text-foreground whitespace-nowrap">
            ⬇ Exporter Excel
          </button>
          {canWrite && onImport && (
            <>
              <button onClick={() => void downloadImportTemplate()} className="px-3 py-2.5 bg-transparent border border-border text-muted-foreground rounded-lg font-bold text-[11px] cursor-pointer hover:text-foreground whitespace-nowrap">
                📄 Modèle
              </button>
              <button onClick={() => fileRef.current?.click()} disabled={importing} className="px-3 py-2.5 bg-secondary border border-border text-foreground rounded-lg font-bold text-[11px] cursor-pointer whitespace-nowrap disabled:opacity-50">
                {importing ? "Import…" : "⬆ Importer Excel"}
              </button>
              <input ref={fileRef} type="file" accept=".xlsx,.csv" className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleFile(f); }} />
            </>
          )}
          {archived.length > 0 && (
            <button onClick={() => setShowArchived((v) => !v)} aria-pressed={showArchived} className="px-3 py-2.5 bg-transparent border border-border text-muted-foreground rounded-lg font-bold text-[11px] cursor-pointer hover:text-foreground whitespace-nowrap">
              📦 Archivés ({archived.length})
            </button>
          )}
          {canWrite && (
            <button onClick={onAdd} className="px-5 py-2.5 bg-primary text-primary-foreground rounded-lg font-bold text-[13px] cursor-pointer border-none whitespace-nowrap">
              + Nouvel Employé
            </button>
          )}
        </div>
      </div>

      {showArchived && archived.length > 0 && (
        <div className="bg-card border border-border rounded-lg p-4 mb-4" data-testid="liste-archives">
          <div className="text-foreground font-bold text-[13px] mb-2">Employés archivés</div>
          <ul className="divide-y divide-border">
            {archived.map((a) => (
              <li key={a.matricule} className="flex justify-between items-center gap-3 py-2 text-[12px]">
                <span className="text-muted-foreground">{a.prenom} {a.nom} · {a.matricule} · archivé le {new Date(a.archivedAt).toLocaleDateString("fr-FR")}</span>
                {canWrite && onRestore && (
                  <button onClick={() => void onRestore(a.matricule)} className="px-3 py-1.5 bg-transparent border border-primary text-primary rounded-lg text-[11px] font-bold cursor-pointer">♻️ Restaurer</button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {importReport && (
        <div className="bg-card border border-border rounded-lg p-4 mb-4">
          <div className="flex justify-between items-start gap-3">
            <div className="text-[12px]">
              <div className="text-primary font-bold">✅ {importReport.ok} employé{importReport.ok > 1 ? "s" : ""} importé{importReport.ok > 1 ? "s" : ""}</div>
              {importReport.errors.length > 0 && (
                <div className="mt-2">
                  <div className="text-destructive font-bold mb-1">⚠️ {importReport.errors.length} ligne(s) ignorée(s)</div>
                  <ul className="text-muted-foreground text-[11px] space-y-0.5 max-h-40 overflow-y-auto">
                    {importReport.errors.map((er, i) => <li key={i}>Ligne {er.ligne} — {er.message}</li>)}
                  </ul>
                </div>
              )}
            </div>
            <button onClick={() => setImportReport(null)} className="text-muted-foreground bg-transparent border-none cursor-pointer text-sm">✕</button>
          </div>
        </div>
      )}

      {/* Search + Filter bar */}
      <div className="page-section flex flex-col sm:flex-row gap-2 mb-4 [animation-delay:70ms]">
        <input
          placeholder="🔍  Rechercher par nom, matricule, fonction…"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className={`${inputClass} flex-1 max-w-full sm:max-w-[420px]`}
        />
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`px-3 py-2 rounded-lg text-[11px] font-bold cursor-pointer border transition-colors ${
            showFilters || activeFilters > 0
              ? "bg-primary/10 border-primary text-primary"
              : "bg-transparent border-border text-muted-foreground hover:border-primary hover:text-primary"
          }`}
        >
          🔽 Filtres{activeFilters > 0 ? ` (${activeFilters})` : ""}
        </button>
        <div className="flex gap-1.5">
          {(["nom", "net", "brut", "anciennete"] as SortKey[]).map((k) => (
            <button key={k} onClick={() => toggleSort(k)}
              className={`px-2.5 py-2 rounded-lg text-[10px] font-bold cursor-pointer border transition-colors ${
                sortKey === k
                  ? "bg-primary/10 border-primary text-primary"
                  : "bg-transparent border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {k === "nom" ? "A-Z" : k === "net" ? "Net" : k === "brut" ? "Brut" : "Anc."}
              {sortKey === k && (sortDir === "asc" ? " ↑" : " ↓")}
            </button>
          ))}
        </div>
      </div>

      {/* Filter dropdowns */}
      {showFilters && (
        <div className="bg-card border border-border rounded-lg p-4 mb-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-muted-foreground text-[10px] uppercase tracking-wider block mb-1">Statut</label>
            <select value={filterStatut} onChange={(e) => setFilterStatut(e.target.value)} className={`${inputClass} py-2 text-[12px]`}>
              <option value="">Tous</option>
              {statuts.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="text-muted-foreground text-[10px] uppercase tracking-wider block mb-1">Contrat</label>
            <select value={filterContrat} onChange={(e) => setFilterContrat(e.target.value)} className={`${inputClass} py-2 text-[12px]`}>
              <option value="">Tous</option>
              {contrats.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="text-muted-foreground text-[10px] uppercase tracking-wider block mb-1">Convention</label>
            <select value={filterConvention} onChange={(e) => setFilterConvention(e.target.value)} className={`${inputClass} py-2 text-[12px]`}>
              <option value="">Toutes</option>
              {conventions.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          {activeFilters > 0 && (
            <button onClick={clearFilters} className="text-destructive text-[11px] font-bold cursor-pointer bg-transparent border-none hover:underline sm:col-span-3 text-left">
              ✕ Effacer les filtres
            </button>
          )}
        </div>
      )}

      {displayed.length === 0 && (
        <div className="text-center text-muted-foreground py-16 bg-card rounded-lg">
          {search || activeFilters > 0 ? "Aucun résultat pour ces critères" : "Aucun employé. Cliquez sur « + Nouvel Employé »."}
        </div>
      )}

      <div className="grid gap-2.5">
        {prog.visible.map((emp) => (
          <div key={emp.matricule} className={`bg-card rounded-lg border overflow-hidden transition-colors ${expanded === emp.matricule ? "border-primary" : "border-border"}`}>
            <div
              className="px-4 md:px-5 py-3.5 flex flex-col sm:flex-row justify-between gap-3 cursor-pointer"
              onClick={() => setExpanded(expanded === emp.matricule ? null : emp.matricule)}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className={`w-[38px] h-[38px] rounded-full flex items-center justify-center text-base shrink-0 ${emp.sexe === "F" ? "bg-senpaie-purple/20" : "bg-senpaie-blue/20"}`}>
                  {emp.sexe === "F" ? "♀" : "♂"}
                </div>
                <div className="min-w-0">
                  <div className="text-foreground font-bold truncate">{emp.prenom} {emp.nom}</div>
                  <div className="text-muted-foreground text-[11px] mt-0.5 truncate">
                    {emp.matricule} · {emp.fonction} · {emp.contrat}
                    {emp.statut && <span className="ml-1 text-senpaie-blue">· {emp.statut}</span>}
                  </div>
                </div>
              </div>
              <div className="flex gap-3 items-center justify-between sm:justify-end">
                <div className="text-right">
                  <div className="text-primary font-extrabold text-sm">{fmt(emp.paie.net)} F</div>
                  <div className="text-muted-foreground text-[10px]">Brut {fmt(emp.paie.brut)}</div>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <button onClick={(e) => { e.stopPropagation(); onBulletin(emp); }} className="px-2.5 py-1.5 bg-senpaie-blue text-background rounded-lg text-[11px] font-bold cursor-pointer border-none" title="Bulletin de paie">📄</button>
                  {canWrite && <button onClick={(e) => { e.stopPropagation(); onEdit(emp); }} className="px-2.5 py-1.5 bg-transparent border border-senpaie-yellow text-senpaie-yellow rounded-lg text-[11px] font-bold cursor-pointer" title="Modifier">✏️</button>}
                  {canWrite && <button onClick={(e) => { e.stopPropagation(); onDelete(emp.matricule); }} className="px-2.5 py-1.5 bg-transparent border border-destructive text-destructive rounded-lg text-[11px] font-bold cursor-pointer" title="Archiver" aria-label="Archiver">📦</button>}
                </div>
                <span className="text-muted-foreground hidden sm:inline">{expanded === emp.matricule ? "▲" : "▼"}</span>
              </div>
            </div>

            {expanded === emp.matricule && (
              <div className="px-4 md:px-5 pb-4 border-t border-border">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 mt-3.5">
                  {([
                    ["Ancienneté", `${getAnciennete(emp.dateEntree)} ans`],
                    ["Salaire base", `${fmt(emp.salaireBase)} F`],
                    ["Sursalaire", `${fmt(emp.sursalaire)} F`],
                    ["Prime anc.", `${fmt(emp.paie.primeAnc)} F`],
                    ["IR", `${fmt(emp.paie.ir)} F`],
                    ["TRIMF", `${fmt(emp.paie.trimf)} F`],
                    ["IPRES RG sal.", `${fmt(emp.paie.ipresRG_s)} F`],
                    ["Charges pat.", `${fmt(emp.paie.chargesPat)} F`],
                    ...(emp.paie.totalHS > 0 ? [["Heures sup.", `${fmt(emp.paie.totalHS)} F`]] : []),
                    ...(emp.paie.totalAvances > 0 ? [["Avances", `${fmt(emp.paie.totalAvances)} F`]] : []),
                    ...(emp.convention ? [["Convention", emp.convention]] : []),
                    ...(emp.categorie ? [["Catégorie", emp.categorie]] : []),
                  ] as [string, string][]).map(([l, v]) => (
                    <div key={l} className="bg-background rounded-lg p-2.5">
                      <div className="text-muted-foreground text-[10px]">{l}</div>
                      <div className="text-foreground text-[13px] font-semibold mt-1">{v}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
      {prog.total > 0 && (
        <div className="flex flex-col items-center gap-2 mt-3 text-[11px] text-muted-foreground">
          <span>{prog.shown} sur {prog.total} employés</span>
          {prog.hasMore && (
            <>
              <div ref={prog.sentinelRef} className="h-1 w-full" />
              <button onClick={prog.loadMore} className="px-3 py-1.5 border border-border rounded-lg font-bold text-foreground bg-transparent cursor-pointer">Afficher plus</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ── Employee Form ─────────────────────────────────────────────────────────────
interface EmpFormProps {
  initial: Employee | null;
  onSave: (emp: Employee) => void;
  onClose: () => void;
  existingMats: string[];
  archivedMats?: string[];
  conventions: Convention[];
}

export function EmployeeForm({ initial, onSave, onClose, existingMats, archivedMats = [], conventions }: EmpFormProps) {
  const [form, setForm] = useState<Employee>({ ...EMPTY_EMPLOYEE, ...initial });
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

export default EmployeeList;
