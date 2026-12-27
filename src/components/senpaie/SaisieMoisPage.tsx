import { useMemo, useState } from "react";
import type { Employee, PayrollParams } from "@/lib/payroll";
import { calculerPaie, fmt, MOIS } from "@/lib/payroll";
import { Button } from "@/components/ui/button";

/** Variables du mois saisies pour tous les salariés dans un seul tableau. */
export const CHAMPS_SAISIE = [
  { cle: "hs115", titre: "HS 115 %", aide: "Heures supplémentaires majorées de 15 %" },
  { cle: "hs140", titre: "HS 140 %", aide: "Heures supplémentaires majorées de 40 %" },
  { cle: "hs160", titre: "HS 160 %", aide: "Heures supplémentaires majorées de 60 %" },
  { cle: "hs200", titre: "HS 200 %", aide: "Heures supplémentaires majorées de 100 %" },
  { cle: "heuresAbsence", titre: "Abs. (h)", aide: "Heures d'absence non rémunérées" },
  { cle: "heuresAbsMaladie", titre: "Maladie (h)", aide: "Heures d'absence pour maladie" },
  { cle: "nbPaniers", titre: "Paniers", aide: "Nombre de paniers du mois" },
] as const;
type Cle = (typeof CHAMPS_SAISIE)[number]["cle"];

export function SaisieMoisPage({ employees, params, canWrite, onSave, moisCourant }: {
  employees: Employee[]; params: PayrollParams; canWrite: boolean;
  onSave: (emp: Employee) => Promise<void>; moisCourant?: Date;
}) {
  const [saisies, setSaisies] = useState<Record<string, Partial<Record<Cle, string>>>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const d = moisCourant ?? new Date();

  const valeur = (e: Employee, c: Cle) => saisies[e.matricule]?.[c] ?? String((e as unknown as Record<string, number>)[c] ?? 0);
  const modifies = useMemo(() => employees.filter((e) => saisies[e.matricule] && Object.keys(saisies[e.matricule]).length > 0), [employees, saisies]);
  const avecSaisie = (e: Employee): Employee => {
    const s = saisies[e.matricule] || {};
    const out = { ...e } as unknown as Record<string, number>;
    for (const c of CHAMPS_SAISIE) if (s[c.cle] !== undefined) out[c.cle] = Math.max(0, Number(s[c.cle]) || 0);
    return out as unknown as Employee;
  };

  const change = (mat: string, c: Cle, v: string) => { setMessage(""); setSaisies((p) => ({ ...p, [mat]: { ...p[mat], [c]: v } })); };

  const enregistrer = async () => {
    setBusy(true); setMessage("");
    try {
      for (const e of modifies) await onSave(avecSaisie(e));
      setMessage(`✅ ${modifies.length} salarié${modifies.length > 1 ? "s" : ""} mis à jour`);
      setSaisies({});
    } catch { setMessage("❌ L'enregistrement a échoué, réessayez."); }
    setBusy(false);
  };

  return (
    <div>
      <h1 className="text-xl font-black mb-1">Saisie du mois</h1>
      <p className="text-muted-foreground text-xs mb-4 max-w-3xl">
        Renseignez en une seule fois les éléments variables de {MOIS[d.getMonth()]} {d.getFullYear()} pour tous les salariés. Le net se met à jour pendant la saisie ;
        ces valeurs sont remises à zéro à la clôture du mois.
      </p>
      {!canWrite && <div className="mb-3 text-xs text-muted-foreground">Lecture seule : seuls l'administrateur et la DRH peuvent modifier ces éléments.</div>}
      <div className="overflow-x-auto border border-border rounded-xl">
        <table className="w-full text-xs">
          <thead className="bg-secondary/60 text-muted-foreground">
            <tr>
              <th className="text-left px-3 py-2">Salarié</th>
              {CHAMPS_SAISIE.map((c) => <th key={c.cle} title={c.aide} className="px-2 py-2 text-center whitespace-nowrap">{c.titre}</th>)}
              <th className="px-3 py-2 text-right">Net à payer</th>
            </tr>
          </thead>
          <tbody>
            {employees.map((e) => {
              const net = calculerPaie(avecSaisie(e), params).net;
              return (
                <tr key={e.matricule} className="border-t border-border">
                  <td className="px-3 py-1.5 whitespace-nowrap"><div className="font-bold">{e.prenom} {e.nom}</div><div className="text-muted-foreground text-[10px]">{e.matricule}</div></td>
                  {CHAMPS_SAISIE.map((c) => (
                    <td key={c.cle} className="px-1 py-1 text-center">
                      <input type="number" min={0} inputMode="decimal" disabled={!canWrite} aria-label={`${c.titre} — ${e.prenom} ${e.nom}`}
                        value={valeur(e, c.cle)} onChange={(ev) => change(e.matricule, c.cle, ev.target.value)}
                        className="w-16 px-1.5 py-1 text-center rounded-md border border-border bg-background disabled:opacity-60" />
                    </td>
                  ))}
                  <td className="px-3 py-1.5 text-right font-bold text-primary whitespace-nowrap">{fmt(net)} F</td>
                </tr>
              );
            })}
            {employees.length === 0 && <tr><td colSpan={CHAMPS_SAISIE.length + 2} className="px-3 py-6 text-center text-muted-foreground">Aucun salarié. Ajoutez-en dans « Employés ».</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground leading-relaxed">
        <strong>HS</strong> = heures supplémentaires, en heures (HS 115 % : +15 %, HS 140 % : +40 %, HS 160 % : +60 %, HS 200 % : +100 %).
        <strong> Abs.</strong> = heures d'absence non payées · <strong>Paniers</strong> = nombre de paniers du mois.
      </p>
      <div className="mt-3 flex items-center gap-3">
        {canWrite && <Button onClick={enregistrer} disabled={busy || modifies.length === 0}>{busy ? "Enregistrement…" : `💾 Enregistrer${modifies.length ? ` (${modifies.length})` : ""}`}</Button>}
        {canWrite && modifies.length > 0 && <Button variant="outline" onClick={() => setSaisies({})} disabled={busy}>Annuler les changements</Button>}
        {message && <span className="text-xs">{message}</span>}
      </div>
    </div>
  );
}
