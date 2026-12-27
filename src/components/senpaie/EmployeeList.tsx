import { useState, useMemo, useRef } from "react";
import type { Employee, PayrollResult, Convention } from "@/lib/payroll";
import { fmt, getAnciennete } from "@/lib/payroll";
import { Modal, Field, inputClass } from "./Modal";
import { EMPTY_EMPLOYEE } from "@/lib/constants";
import { parseEmployeeFile, downloadImportTemplate, exportEmployeesXlsx, type ImportRowError } from "@/lib/employeeImport";
import { useProgressiveList } from "@/hooks/useProgressiveList";
import { construireVirements, virementsCsv, ribValide } from "@/lib/virements";
import { MOIS } from "@/lib/payroll";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { avertir } from "@/lib/dialog";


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
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button disabled={importing} className="px-3 py-2.5 bg-secondary border border-border text-foreground rounded-lg font-bold text-[12px] cursor-pointer whitespace-nowrap disabled:opacity-50">
                {importing ? "Import…" : "⇅ Importer / Exporter ▾"}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[230px]">
              <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">Exporter</DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => void exportEmployeesXlsx(employees)}>⬇ Liste des salariés (Excel)</DropdownMenuItem>
              {canWrite && <DropdownMenuItem onSelect={() => void exporterVirements()}>🏦 Fichier de virements (banque)</DropdownMenuItem>}
              {canWrite && onImport && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">Importer</DropdownMenuLabel>
                  <DropdownMenuItem onSelect={() => void downloadImportTemplate()}>📄 Télécharger le modèle Excel</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => fileRef.current?.click()}>⬆ Importer un fichier Excel</DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          {canWrite && onImport && (
            <input ref={fileRef} type="file" accept=".xlsx,.csv" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleFile(f); }} />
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
                  <button onClick={(e) => { e.stopPropagation(); onBulletin(emp); }} className="px-2.5 py-1.5 bg-senpaie-blue text-background rounded-lg text-[11px] font-bold cursor-pointer border-none" title="Bulletin de paie">📄 Bulletin</button>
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

export { EmployeeForm } from "./EmployeeForm";

export default EmployeeList;
