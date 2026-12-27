import type { LigneDADS } from "@/lib/dads";
import type { Employee, PayrollResult } from "@/lib/payroll";
import { fmt, MOIS } from "@/lib/payroll";

export function IpresPreview({ rows, totaux, libelles }: { rows: { emp: Employee; p: PayrollResult }[]; totaux: { brut: number; ipresRG_s: number; ipresRG_p: number; ipresRC_s: number; ipresRC_p: number; css_af: number; css_at: number }; libelles: Record<"rgS" | "rgP" | "rcS" | "rcP" | "af" | "at", string> }) {
  return (
    <div className="bg-card border border-border rounded-lg overflow-x-auto">
      <table className="w-full text-[11px]">
        <thead>
          <tr className="bg-background text-muted-foreground">
            {["Matricule", "Nom", "Brut", libelles.rgS, libelles.rgP, libelles.rcS, libelles.rcP, libelles.af, libelles.at].map((h, i) => (
              <th key={h} className={`whitespace-nowrap py-2 px-2 ${i < 2 ? "text-left" : "text-right"} border-b border-border`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.emp.matricule} className="border-b border-border">
              <td className="whitespace-nowrap py-1.5 px-2">{r.emp.matricule}</td>
              <td className="whitespace-nowrap py-1.5 px-2">{r.emp.nom} {r.emp.prenom}</td>
              <td className="whitespace-nowrap py-1.5 px-2 text-right">{fmt(r.p.brut)}</td>
              <td className="whitespace-nowrap py-1.5 px-2 text-right">{fmt(r.p.ipresRG_s)}</td>
              <td className="whitespace-nowrap py-1.5 px-2 text-right">{fmt(r.p.ipresRG_p)}</td>
              <td className="whitespace-nowrap py-1.5 px-2 text-right">{fmt(r.p.ipresRC_s)}</td>
              <td className="whitespace-nowrap py-1.5 px-2 text-right">{fmt(r.p.ipresRC_p)}</td>
              <td className="whitespace-nowrap py-1.5 px-2 text-right">{fmt(r.p.css_af)}</td>
              <td className="whitespace-nowrap py-1.5 px-2 text-right">{fmt(r.p.css_at)}</td>
            </tr>
          ))}
          <tr className="bg-background font-bold text-primary">
            <td colSpan={2} className="py-2 px-2">TOTAUX</td>
            <td className="py-2 px-2 text-right">{fmt(totaux.brut)}</td>
            <td className="py-2 px-2 text-right">{fmt(totaux.ipresRG_s)}</td>
            <td className="py-2 px-2 text-right">{fmt(totaux.ipresRG_p)}</td>
            <td className="py-2 px-2 text-right">{fmt(totaux.ipresRC_s)}</td>
            <td className="py-2 px-2 text-right">{fmt(totaux.ipresRC_p)}</td>
            <td className="py-2 px-2 text-right">{fmt(totaux.css_af)}</td>
            <td className="py-2 px-2 text-right">{fmt(totaux.css_at)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export function LivrePreview({ rows, totaux }: { rows: { emp: Employee; p: PayrollResult }[]; totaux: { brut: number; net: number; ir: number; trimf: number; brs: number; ipresRG_s: number; ipresRC_s: number; ipm_s: number } }) {
  return (
    <div className="bg-card border border-border rounded-lg overflow-x-auto">
      <table className="w-full text-[11px]">
        <thead>
          <tr className="bg-background text-muted-foreground">
            {["Matricule", "Nom & Prénom", "Emploi", "Brut", "IR+TRIMF+BRS", "Cot. sal.", "Net payé"].map((h, i) => (
              <th key={h} className={`whitespace-nowrap py-2 px-2 ${i < 3 ? "text-left" : "text-right"} border-b border-border`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.emp.matricule} className="border-b border-border">
              <td className="whitespace-nowrap py-1.5 px-2">{r.emp.matricule}</td>
              <td className="whitespace-nowrap py-1.5 px-2">{r.emp.nom} {r.emp.prenom}</td>
              <td className="whitespace-nowrap py-1.5 px-2">{r.emp.fonction}</td>
              <td className="whitespace-nowrap py-1.5 px-2 text-right">{fmt(r.p.brut)}</td>
              <td className="whitespace-nowrap py-1.5 px-2 text-right">{fmt(r.p.ir + (r.p.regulIR || 0) + r.p.trimf + (r.p.brs || 0))}</td>
              <td className="whitespace-nowrap py-1.5 px-2 text-right">{fmt(r.p.ipresRG_s + r.p.ipresRC_s + r.p.ipm_s)}</td>
              <td className="whitespace-nowrap py-1.5 px-2 text-right font-bold">{fmt(r.p.net)}</td>
            </tr>
          ))}
          <tr className="bg-background font-bold text-primary">
            <td colSpan={3} className="py-2 px-2">TOTAUX ({rows.length} salariés)</td>
            <td className="py-2 px-2 text-right">{fmt(totaux.brut)}</td>
            <td className="py-2 px-2 text-right">{fmt(totaux.ir + totaux.trimf + totaux.brs)}</td>
            <td className="py-2 px-2 text-right">{fmt(totaux.ipresRG_s + totaux.ipresRC_s + totaux.ipm_s)}</td>
            <td className="py-2 px-2 text-right">{fmt(totaux.net)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export function DadsPreview({ rows, annee, moisClotures }: { rows: LigneDADS[]; annee: number; moisClotures: number[] }) {
  const tot = rows.reduce((s, r) => ({
    brut: s.brut + r.brutAnnuel,
    ir: s.ir + r.irAnnuel,
    ipres: s.ipres + r.ipresAnnuel,
    css: s.css + r.cssAnnuel,
    trimf: s.trimf + r.trimfAnnuel, brs: s.brs + r.brsAnnuel, cfce: s.cfce + r.cfceAnnuel,
  }), { brut: 0, ir: 0, ipres: 0, css: 0, trimf: 0, brs: 0, cfce: 0 });

  return (
    <div className="bg-card border border-border rounded-lg overflow-x-auto">
      <div className="px-4 py-3 border-b border-border text-muted-foreground text-[11px]">
        DADS — Déclaration Annuelle des Salaires <strong className="text-foreground">{annee}</strong> · cumul des bulletins clôturés
        <span className={`ml-2 font-bold ${moisClotures.length === 12 ? "text-primary" : "text-senpaie-yellow"}`}>
          {moisClotures.length}/12 mois clôturés{moisClotures.length ? ` (${moisClotures.map((m) => MOIS[m].slice(0, 3)).join(", ")})` : ""}
        </span>
        {moisClotures.length < 12 && <div className="mt-1">Seuls les mois clôturés sont déclarés. Clôturez chaque mois depuis la page Entreprise avant de déposer la DADS.</div>}
      </div>
      {rows.length === 0 && <div className="px-4 py-6 text-center text-muted-foreground text-[12px]">Aucun bulletin clôturé pour {annee}.</div>}
      <table className="w-full text-[11px]">
        <thead>
          <tr className="bg-background text-muted-foreground">
            {["Matricule", "Nom", "Mois", "Brut annuel", "IR annuel", "TRIMF", "BRS", "IPRES salarié", "CSS patronal", "CFCE"].map((h, i) => (
              <th key={h} className={`whitespace-nowrap py-2 px-2 ${i < 2 ? "text-left" : "text-right"} border-b border-border`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.emp.matricule} className="border-b border-border">
              <td className="whitespace-nowrap py-1.5 px-2">{r.emp.matricule}</td>
              <td className="whitespace-nowrap py-1.5 px-2">{r.emp.nom} {r.emp.prenom}</td>
              <td className="whitespace-nowrap py-1.5 px-2 text-right">{r.moisPayes.length}</td>
              <td className="whitespace-nowrap py-1.5 px-2 text-right">{fmt(r.brutAnnuel)}</td>
              <td className="whitespace-nowrap py-1.5 px-2 text-right">{fmt(r.irAnnuel)}</td>
              <td className="whitespace-nowrap py-1.5 px-2 text-right">{fmt(r.trimfAnnuel)}</td>
              <td className="whitespace-nowrap py-1.5 px-2 text-right">{fmt(r.brsAnnuel)}</td>
              <td className="whitespace-nowrap py-1.5 px-2 text-right">{fmt(r.ipresAnnuel)}</td>
              <td className="whitespace-nowrap py-1.5 px-2 text-right">{fmt(r.cssAnnuel)}</td>
              <td className="whitespace-nowrap py-1.5 px-2 text-right">{fmt(r.cfceAnnuel)}</td>
            </tr>
          ))}
          <tr className="bg-background font-bold text-primary">
            <td colSpan={3} className="py-2 px-2">TOTAUX</td>
            <td className="py-2 px-2 text-right">{fmt(tot.brut)}</td>
            <td className="py-2 px-2 text-right">{fmt(tot.ir)}</td>
            <td className="py-2 px-2 text-right">{fmt(tot.trimf)}</td>
            <td className="py-2 px-2 text-right">{fmt(tot.brs)}</td>
            <td className="py-2 px-2 text-right">{fmt(tot.ipres)}</td>
            <td className="py-2 px-2 text-right">{fmt(tot.css)}</td>
            <td className="py-2 px-2 text-right">{fmt(tot.cfce)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

