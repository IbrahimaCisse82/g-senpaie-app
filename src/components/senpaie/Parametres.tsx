import { useEffect, useState } from "react";
import type { PayrollParams } from "@/lib/payroll";
import { CSS_AT_CLASSES } from "@/lib/payroll";
import { Field, inputClass } from "./Modal";
import { BulletinTemplateSelector } from "./BulletinTemplateSelector";
import { MODES_TRANSPORT, PANIER_DEFAUT, primeTransport, joursOuvresDuMois, fmt as fmtF, type ModeTransport } from "@/lib/payroll";

interface ParametresProps {
  params: PayrollParams;
  onSave: (p: PayrollParams, suivreOfficiels: boolean) => void;
  suivreOfficiels?: boolean;
  officielsDisponibles?: boolean;
  onReset: () => void;
  bulletinTemplateId: string;
  onBulletinTemplateChange: (id: string) => void;
}

export function Parametres({ params, onSave, suivreOfficiels = false, officielsDisponibles = false, onReset, bulletinTemplateId, onBulletinTemplateChange }: ParametresProps) {
  const [suivre, setSuivre] = useState(suivreOfficiels);
  useEffect(() => { setSuivre(suivreOfficiels); }, [suivreOfficiels]);
  const [local, setLocal] = useState<PayrollParams>(() => JSON.parse(JSON.stringify(params)));
  // Après une réinitialisation (ou un rechargement des paramètres), le formulaire reprend les valeurs enregistrées
  useEffect(() => { setLocal(JSON.parse(JSON.stringify(params))); }, [params]);
  const setP = (key: keyof PayrollParams, field: string, value: string) => {
    setLocal((prev) => ({
      ...prev,
      [key]: { ...(prev[key] as Record<string, unknown>), [field]: isNaN(+value) ? value : +value },
    }));
  };

  const setPlafond = (key: keyof PayrollParams, actif: boolean) => {
    setLocal((prev) => ({
      ...prev,
      [key]: { ...(prev[key] as Record<string, unknown>), plafond: actif ? 63000 : null },
    }));
  };

  const KEYS = ["CFCE", "BRS", "IPRES_RG", "IPRES_RCC", "CSS_AF", "CSS_AT", "IPM"] as const;

  return (
    <div>
      <div className="flex flex-wrap gap-3 justify-between items-center mb-6">
        <div>
          <h1 className="text-foreground text-xl font-extrabold mb-1">Paramètres</h1>
          <div className="text-muted-foreground text-[11px]">Taux des cotisations, transport, panier · puis modèle de bulletin en bas de page</div>
        </div>
        <div className="flex gap-2.5">
          <button onClick={onReset} className="px-4 py-2 bg-transparent border border-muted-foreground text-muted-foreground rounded-lg font-bold text-[13px] cursor-pointer">↺ Réinitialiser</button>
          <button onClick={() => onSave(local, suivre)} className="px-5 py-2.5 bg-primary text-primary-foreground rounded-lg font-bold text-[13px] cursor-pointer border-none">💾 Enregistrer</button>
        </div>
      </div>

      <div className="bg-card rounded-lg mb-5 p-4 border border-border">
        <label className="flex items-start gap-2.5 cursor-pointer">
          <input type="checkbox" checked={suivre} disabled={!officielsDisponibles && !suivre} onChange={(e) => setSuivre(e.target.checked)} className="mt-0.5" />
          <span>
            <span className="text-foreground text-[13px] font-bold">Suivre les taux officiels de la plateforme</span>
            <span className="block text-muted-foreground text-[11px] mt-0.5">
              {officielsDisponibles
                ? "Les taux et plafonds légaux sont mis à jour automatiquement par la plateforme dès la publication des arrêtés. Le taux accidents du travail reste celui de votre classe de risque."
                : "Aucun taux officiel n'est encore publié par la plateforme : vos propres taux restent appliqués."}
            </span>
          </span>
        </label>
      </div>

      <div className="bg-card rounded-lg mb-5 overflow-hidden border border-border">
        <div className="px-5 py-3.5 border-b border-border bg-background flex justify-between items-center">
          <div>
            <div className="text-primary font-bold text-[13px]">🏛️ Cotisations Sociales</div>
            <div className="text-muted-foreground text-[11px] mt-0.5">Modifier les taux et plafonds appliqués au calcul de la paie</div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-xs">
            <thead>
              <tr className="bg-background">
                {["Libellé", "Taux total", "dont salarié", "dont patronal", "Plafond (FCFA)"].map((h) => (
                  <th key={h} className={`py-2.5 px-4 text-muted-foreground font-semibold border-b border-border whitespace-nowrap ${h === "Libellé" ? "text-left" : "text-center"}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {KEYS.map((key, i) => {
                const p = local[key];
                return (
                  <tr key={key} className={`border-b border-border ${i % 2 === 0 ? "bg-card" : "bg-senpaie-alt-row"}`}>
                    <td className="py-2.5 px-4 text-foreground font-semibold">
                      {p.label}
                      {key === "CSS_AT" && (
                        <select
                          value={CSS_AT_CLASSES.find((c) => Math.abs(c.taux - p.taux) < 1e-9)?.taux ?? ""}
                          onChange={(e) => e.target.value && setP(key, "taux", e.target.value)}
                          className={`${inputClass} mt-1.5 py-1 px-2 text-[11px] font-normal w-full max-w-[230px]`}
                        >
                          <option value="">Taux personnalisé</option>
                          {CSS_AT_CLASSES.map((c) => <option key={c.taux} value={c.taux}>{c.label}</option>)}
                        </select>
                      )}
                      {key === "IPM" && p.taux === 0 && (
                        <div className="text-muted-foreground text-[10px] font-normal mt-1">Taux 0 = entreprise sans IPM</div>
                      )}
                    </td>
                    <td className="py-2 px-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <input type="number" disabled={suivre && key !== "CSS_AT" && officielsDisponibles} step="0.001" min="0" max="1" value={p.taux} onChange={(e) => setP(key, "taux", e.target.value)}
                          className={`${inputClass} w-28 shrink-0 text-center py-1.5 px-2`} />
                        <span className="text-primary text-[11px] min-w-[36px]">= {(p.taux * 100).toFixed(1)}%</span>
                      </div>
                    </td>
                    <td className="py-2 px-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <input type="number" disabled={suivre && officielsDisponibles} step="0.1" min="0" max="1" value={p.tauxSalarial} onChange={(e) => setP(key, "tauxSalarial", e.target.value)}
                          className={`${inputClass} w-20 shrink-0 text-center py-1.5 px-2`} />
                        <span className="text-muted-foreground text-[10px]">({(p.tauxSalarial * 100).toFixed(0)}%)</span>
                      </div>
                    </td>
                    <td className="py-2 px-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <input type="number" disabled={suivre && officielsDisponibles} step="0.1" min="0" max="1" value={p.tauxPatronal} onChange={(e) => setP(key, "tauxPatronal", e.target.value)}
                          className={`${inputClass} w-20 shrink-0 text-center py-1.5 px-2`} />
                        <span className="text-muted-foreground text-[10px]">({(p.tauxPatronal * 100).toFixed(0)}%)</span>
                      </div>
                    </td>
                    <td className="py-2 px-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <label className="flex items-center gap-1 text-[10px] text-muted-foreground cursor-pointer whitespace-nowrap">
                          <input type="checkbox" disabled={suivre && officielsDisponibles} checked={p.plafond !== null} onChange={(e) => setPlafond(key, e.target.checked)} />
                          Plafonné
                        </label>
                        {p.plafond !== null ? (
                          <input type="number" disabled={suivre && officielsDisponibles} step="1000" min="0" value={p.plafond ?? ""} onChange={(e) => setP(key, "plafond", e.target.value)}
                            className={`${inputClass} w-[120px] text-center py-1.5 px-2`} />
                        ) : (
                          <span className="text-senpaie-dim text-[11px] w-[120px]">Sans plafond</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Transport */}
      <div className="bg-card rounded-lg p-6 border border-border">
        <div className="text-primary text-xs font-bold mb-3.5 pb-2 border-b border-border">🚌 Indemnité de Transport</div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Montant mensuel (FCFA)">
            <input type="number" step="500" min="0" value={local.transport.valeur}
              onChange={(e) => setLocal((prev) => ({ ...prev, transport: { ...prev.transport, valeur: +e.target.value } }))}
              className={`${inputClass} max-w-[200px]`} />
          </Field>
          <Field label="En cas d'absence">
            <select value={local.transport.mode || "entiere"}
              onChange={(e) => setLocal((prev) => ({ ...prev, transport: { ...prev.transport, mode: e.target.value as ModeTransport } }))}
              className={inputClass}>
              {MODES_TRANSPORT.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          </Field>
        </div>
        <div className="text-muted-foreground text-[11px] mt-1">
          Les heures d'absence et de maladie sont converties en jours (8 h = 1 jour). Exemple pour 2 jours d'absence et 26 000 F :
          entière 26 000 F · par jour {fmtF(primeTransport(26000, "jour_calendaire", 2, new Date()))} F · par jour ouvré ({joursOuvresDuMois(new Date())} j ce mois) {fmtF(primeTransport(26000, "jour_ouvre", 2, new Date()))} F.
        </div>
      </div>

      {/* Panier */}
      <div className="bg-card rounded-lg p-6 border border-border mt-4">
        <div className="text-primary text-xs font-bold mb-3.5 pb-2 border-b border-border">🍽️ Prime de Panier</div>
        <Field label="Montant par panier (FCFA)">
          <input type="number" step="50" min="0" value={local.panier?.valeur ?? PANIER_DEFAUT}
            onChange={(e) => setLocal((prev) => ({ ...prev, panier: { label: "Prime de panier", ...(prev.panier || {}), valeur: +e.target.value } }))}
            className={`${inputClass} max-w-[200px]`} />
        </Field>
        <div className="text-muted-foreground text-[11px] mt-1">
          Multiplié par le nombre de paniers saisi sur la fiche de chaque salarié. Pour information, 3 heures de SMIG horaire
          représentent environ 1 112 F (modèle SENEXCELPAIE).
        </div>
      </div>

      {/* Apparence des bulletins : après les taux, qui sont le réglage le plus important */}
      <div className="mt-8">
        <BulletinTemplateSelector selectedId={bulletinTemplateId} onSelect={onBulletinTemplateChange} />
      </div>
    </div>
  );
}

export default Parametres;
