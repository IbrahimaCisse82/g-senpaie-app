import { useEffect, useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import type { TabId } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { etapesOnboarding, etapeCourante, type EtapeId } from "@/lib/onboarding";

interface Props {
  /** Identifiant de l'entreprise : la progression est mémorisée par entreprise */
  entrepriseId: string | null | undefined;
  entrepriseComplete: boolean;
  conventionChoisie?: boolean;
  nbSalaries: number;
  nbSansContrat: number;
  nbMoisClotures: number;
  hasDemo: boolean;
  demoBusy?: boolean;
  onGoTo: (tab: TabId) => void;
  onLoadDemo: () => void;
  onRemoveDemo: () => void;
}

const cle = (id: string | null | undefined) => `senpaie_premiers_pas_${id || "local"}`;
interface Etat { vues: Partial<Record<EtapeId, boolean>>; reduit: boolean }
function lire(id: string | null | undefined): Etat {
  try { const v = JSON.parse(localStorage.getItem(cle(id)) || "null"); if (v && typeof v === "object") return { vues: v.vues || {}, reduit: !!v.reduit }; } catch { /* stockage indisponible */ }
  return { vues: {}, reduit: false };
}
function ecrire(id: string | null | undefined, e: Etat) { try { localStorage.setItem(cle(id), JSON.stringify(e)); } catch { /* sans effet */ } }

export function OnboardingChecklist({ entrepriseId, entrepriseComplete, conventionChoisie, nbSalaries, nbSansContrat, nbMoisClotures, hasDemo, demoBusy = false, onGoTo, onLoadDemo, onRemoveDemo }: Props) {
  const [etat, setEtat] = useState<Etat>(() => lire(entrepriseId));
  useEffect(() => { setEtat(lire(entrepriseId)); }, [entrepriseId]);
  const maj = (e: Etat) => { setEtat(e); ecrire(entrepriseId, e); };

  const etapes = useMemo(
    () => etapesOnboarding({ entrepriseComplete, conventionChoisie, nbSalaries, nbSansContrat, nbMoisClotures, vues: etat.vues }),
    [entrepriseComplete, conventionChoisie, nbSalaries, nbSansContrat, nbMoisClotures, etat.vues],
  );
  const courante = etapeCourante(etapes);
  const faites = etapes.filter((s) => s.done).length;
  const pct = Math.round((faites / etapes.length) * 100);

  if (!courante) return null; // parcours terminé

  const ouvrir = (id: EtapeId, tab: TabId) => {
    maj({ ...etat, vues: { ...etat.vues, [id]: true } });
    onGoTo(tab);
  };

  if (etat.reduit) {
    return (
      <button onClick={() => maj({ ...etat, reduit: false })} className="w-full mb-4 flex items-center justify-between gap-3 bg-card border border-primary/30 rounded-lg px-4 py-2.5 cursor-pointer hover:border-primary/60 transition-colors text-left">
        <span className="text-xs font-bold text-foreground">🚀 Premiers pas · {faites}/{etapes.length} · prochaine étape : {courante.titre}</span>
        <span className="text-primary text-[11px] font-bold shrink-0">Reprendre →</span>
      </button>
    );
  }

  return (
    <div className="bg-card border border-border rounded-xl p-4 md:p-5 mb-4 animate-fade-in" role="region" aria-label="Premiers pas">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <div className="text-foreground text-sm font-extrabold">
            {faites === 0 ? "👋 Bienvenue dans G-SENPAIE" : "🚀 Premiers pas"}
          </div>
          <div className="text-muted-foreground text-[11px] mt-0.5">
            {faites === 0 ? "7 étapes pour votre première paie, dans l'ordre. Comptez une dizaine de minutes." : `Étape ${faites + 1} sur ${etapes.length} — vous avancez bien.`}
          </div>
        </div>
        <button onClick={() => maj({ ...etat, reduit: true })} className="text-muted-foreground bg-transparent border-none cursor-pointer text-[11px] hover:text-foreground transition-colors shrink-0" title="Réduire le guide">
          Réduire ▴
        </button>
      </div>

      <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden mb-4" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progression">
        <div className="h-full bg-primary transition-all duration-700 ease-out" style={{ width: `${Math.max(pct, 4)}%` }} />
      </div>

      {/* Prochaine étape, mise en avant */}
      <div className="rounded-xl border-2 border-primary/50 bg-primary/5 p-4 mb-3">
        <div className="text-primary text-[10px] font-black uppercase tracking-wider mb-1">À faire maintenant</div>
        <div className="flex items-start gap-3">
          <div className="text-2xl leading-none mt-0.5" aria-hidden="true">{courante.icon}</div>
          <div className="min-w-0 flex-1">
            <div className="text-foreground text-sm font-extrabold">{courante.titre}</div>
            <p className="text-muted-foreground text-[11px] mt-1 leading-relaxed">{courante.pourquoi}</p>
            <ul className="mt-2 space-y-0.5">
              {courante.actions.map((a) => (
                <li key={a} className="text-[11px] text-foreground/80 flex gap-1.5"><span className="text-primary" aria-hidden="true">→</span>{a}</li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" onClick={() => ouvrir(courante.id, courante.tab)} className="h-9 px-4 text-xs font-bold">
            {courante.cta}<ChevronRight aria-hidden="true" />
          </Button>
          {courante.manuelle && (
            <button onClick={() => maj({ ...etat, vues: { ...etat.vues, [courante.id]: true } })} className="text-muted-foreground bg-transparent border-none cursor-pointer text-[11px] hover:text-foreground underline underline-offset-2">
              C'est déjà fait
            </button>
          )}
        </div>
      </div>

      {/* Vue d'ensemble */}
      <ol className="grid sm:grid-cols-2 gap-x-4 gap-y-1">
        {etapes.map((s, i) => {
          const active = s.id === courante.id;
          return (
            <li key={s.id}>
              <button onClick={() => ouvrir(s.id, s.tab)} className={`w-full flex items-center gap-2.5 py-1.5 px-2 rounded-md bg-transparent border-none cursor-pointer text-left transition-colors hover:bg-secondary/50 ${active ? "bg-secondary/40" : ""}`}>
                <span className={`w-5 h-5 shrink-0 rounded-full flex items-center justify-center text-[10px] font-black ${s.done ? "bg-primary/20 text-primary" : active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{s.done ? "✓" : i + 1}</span>
                <span className={`text-[11px] font-bold truncate ${s.done ? "text-muted-foreground line-through" : active ? "text-foreground" : "text-muted-foreground"}`}>{s.titre}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="mt-4 pt-3 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="text-muted-foreground text-[11px]">
          {hasDemo ? "🧪 Mode démo actif — données d'exemple visibles dans toute l'application." : "Envie d'explorer d'abord ? Chargez un jeu de données d'exemple."}
        </div>
        <button disabled={demoBusy} onClick={hasDemo ? onRemoveDemo : onLoadDemo}
          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border-none cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${hasDemo ? "bg-destructive/15 text-destructive hover:bg-destructive/25" : "bg-senpaie-blue/15 text-senpaie-blue hover:bg-senpaie-blue/25"}`}>
          {demoBusy ? "…" : hasDemo ? "🗑 Supprimer les données de démo" : "🧪 Charger des données de démo"}
        </button>
      </div>
    </div>
  );
}

export default OnboardingChecklist;
