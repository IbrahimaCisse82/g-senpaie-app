import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { usePlatformAdmin } from "@/hooks/usePlatformAdmin";
import { DEFAULT_PARAMS } from "@/lib/constants";
import { CLES_TAUX_OFFICIELS, type CotisationParam, type PayrollParams } from "@/lib/payroll";
import { Field, inputClass } from "@/components/senpaie/Modal";

type Ligne = { actif: boolean; taux: number; tauxSalarial: number; tauxPatronal: number; plafond: number | null };

const LIBELLES: Record<string, string> = Object.fromEntries(CLES_TAUX_OFFICIELS.map((k) => [k, (DEFAULT_PARAMS[k] as CotisationParam).label]));

/** Backoffice plateforme : taux légaux centralisés, réservé aux administrateurs de la plateforme. */
export default function Backoffice() {
  const { user, loading: authLoading } = useAuth();
  const { isAdmin, loading } = usePlatformAdmin(user?.id);
  const [lignes, setLignes] = useState<Record<string, Ligne>>({});
  const [reference, setReference] = useState("");
  const [dateEffet, setDateEffet] = useState("");
  const [apercu, setApercu] = useState<{ entreprises: number; suivent_taux_officiels: number } | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!isAdmin) return;
    (async () => {
      const { data } = await supabase.from("taux_officiels" as never).select("params, reference, date_effet").maybeSingle();
      const d = data as { params?: Partial<PayrollParams>; reference?: string; date_effet?: string | null } | null;
      const init: Record<string, Ligne> = {};
      for (const k of CLES_TAUX_OFFICIELS) {
        const defaut = DEFAULT_PARAMS[k] as CotisationParam;
        const o = d?.params?.[k] as Partial<CotisationParam> | undefined;
        init[k] = {
          actif: !!o,
          taux: o?.taux ?? defaut.taux,
          tauxSalarial: o?.tauxSalarial ?? defaut.tauxSalarial,
          tauxPatronal: o?.tauxPatronal ?? defaut.tauxPatronal,
          plafond: o && "plafond" in o ? (o.plafond ?? null) : defaut.plafond,
        };
      }
      setLignes(init);
      setReference(d?.reference ?? "");
      setDateEffet(d?.date_effet ?? "");
      const { data: ap } = await supabase.rpc("backoffice_apercu" as never);
      if (ap) setApercu(ap as unknown as { entreprises: number; suivent_taux_officiels: number });
    })();
  }, [isAdmin]);

  const maj = (k: string, champ: keyof Ligne, v: string | boolean) =>
    setLignes((prev) => ({ ...prev, [k]: { ...prev[k], [champ]: typeof v === "boolean" ? v : v === "" && champ === "plafond" ? null : +v } }));

  const enregistrer = async () => {
    const params: Record<string, unknown> = {};
    for (const k of CLES_TAUX_OFFICIELS) {
      const l = lignes[k];
      if (!l?.actif) continue;
      params[k] = k === "CSS_AT"
        ? { plafond: l.plafond }
        : { taux: l.taux, tauxSalarial: l.tauxSalarial, tauxPatronal: l.tauxPatronal, plafond: l.plafond };
    }
    const { error } = await supabase.from("taux_officiels" as never).upsert([{ id: 1, params, reference, date_effet: dateEffet || null }] as never);
    setMessage(error ? `Erreur : ${error.message}` : "Taux officiels enregistrés. Les entreprises qui les suivent les appliquent immédiatement.");
  };

  if (authLoading || loading) return <div className="p-8 text-muted-foreground text-sm">Chargement…</div>;
  if (!user) return <div className="p-8 text-sm">Connectez-vous pour accéder au backoffice. <Link className="text-primary underline" to="/auth">Connexion</Link></div>;
  if (!isAdmin) return <div className="p-8 text-sm text-destructive">Accès réservé aux administrateurs de la plateforme.</div>;

  return (
    <div className="min-h-screen bg-background text-foreground p-6 max-w-5xl mx-auto font-mono text-[13px]">
      <div className="flex justify-between items-center mb-5">
        <div>
          <h1 className="text-xl font-extrabold">Backoffice G-SenPaie</h1>
          <div className="text-muted-foreground text-[11px]">Taux légaux centralisés · réservé à la plateforme</div>
        </div>
        <Link to="/" className="text-primary text-[12px] underline">← Retour à l'application</Link>
      </div>

      {apercu && (
        <div className="grid grid-cols-2 gap-3 mb-5">
          <div className="bg-card border border-border rounded-lg p-4"><div className="text-muted-foreground text-[11px]">Entreprises</div><div className="text-2xl font-black">{apercu.entreprises}</div></div>
          <div className="bg-card border border-border rounded-lg p-4"><div className="text-muted-foreground text-[11px]">Suivent les taux officiels</div><div className="text-2xl font-black">{apercu.suivent_taux_officiels}</div></div>
        </div>
      )}

      <div className="bg-card border border-border rounded-lg p-5 mb-5 grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label="Texte de référence (arrêté, décret, date de parution)">
          <input className={inputClass} value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Ex. Arrêté n° … du …" />
        </Field>
        <Field label="Date d'effet">
          <input type="date" className={inputClass} value={dateEffet} onChange={(e) => setDateEffet(e.target.value)} />
        </Field>
      </div>

      <div className="bg-card border border-border rounded-lg overflow-x-auto mb-4">
        <table className="w-full border-collapse text-xs">
          <thead><tr className="bg-background text-muted-foreground">
            {["Publier", "Cotisation", "Taux total", "dont salarié", "dont patronal", "Plafond (FCFA)"].map((h) => <th key={h} className="py-2.5 px-3 text-left font-semibold border-b border-border">{h}</th>)}
          </tr></thead>
          <tbody>
            {CLES_TAUX_OFFICIELS.map((k) => {
              const l = lignes[k]; if (!l) return null;
              const at = k === "CSS_AT";
              return (
                <tr key={k} className="border-b border-border">
                  <td className="py-2 px-3"><input type="checkbox" checked={l.actif} onChange={(e) => maj(k, "actif", e.target.checked)} /></td>
                  <td className="py-2 px-3 font-semibold">{LIBELLES[k]}{at && <div className="text-muted-foreground text-[10px] font-normal">Seul le plafond est piloté ; le taux dépend de la classe de risque de chaque entreprise.</div>}</td>
                  <td className="py-2 px-3"><input disabled={!l.actif || at} type="number" step="0.001" min="0" max="1" className={`${inputClass} w-24 py-1.5`} value={l.taux} onChange={(e) => maj(k, "taux", e.target.value)} /></td>
                  <td className="py-2 px-3"><input disabled={!l.actif || at} type="number" step="0.1" min="0" max="1" className={`${inputClass} w-20 py-1.5`} value={l.tauxSalarial} onChange={(e) => maj(k, "tauxSalarial", e.target.value)} /></td>
                  <td className="py-2 px-3"><input disabled={!l.actif || at} type="number" step="0.1" min="0" max="1" className={`${inputClass} w-20 py-1.5`} value={l.tauxPatronal} onChange={(e) => maj(k, "tauxPatronal", e.target.value)} /></td>
                  <td className="py-2 px-3"><input disabled={!l.actif} type="number" step="1000" min="0" className={`${inputClass} w-32 py-1.5`} placeholder="Sans plafond" value={l.plafond ?? ""} onChange={(e) => maj(k, "plafond", e.target.value)} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="text-muted-foreground text-[11px] mb-4">Seules les lignes cochées sont publiées ; les autres restent aux taux propres de chaque entreprise. Le taux salarial et patronal s'expriment en part du taux total (ex. 0,4 = 40 %).</div>
      <button onClick={enregistrer} className="px-5 py-2.5 bg-primary text-primary-foreground rounded-lg font-bold text-[13px] border-none cursor-pointer">💾 Publier les taux officiels</button>
      {message && <div className="mt-3 text-primary text-[12px]">{message}</div>}
    </div>
  );
}
