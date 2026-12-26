import { Button } from "@/components/ui/button";
import type { TabId } from "@/lib/constants";
import { prochaineAction } from "@/lib/prochaineAction";

interface Props {
  moisLabel: string; annee: number; nbSalaries: number; nbSansContrat: number; moisCloture: boolean;
  onGoTo: (tab: TabId) => void; onCloturer: () => void;
}

export function PaieDuMoisCard({ onGoTo, onCloturer, ...p }: Props) {
  const a = prochaineAction(p);
  const ton = a.etat === "contrats" ? "border-senpaie-yellow/60 bg-senpaie-yellow/5" : a.etat === "cloture" ? "border-primary/50 bg-primary/5" : "border-border bg-card";
  return (
    <div className={`rounded-xl border p-4 mb-4 animate-fade-in ${ton}`} role="region" aria-label="Paie du mois">
      <div className="text-foreground text-sm font-extrabold">{a.titre}</div>
      <p className="text-muted-foreground text-[11px] mt-1 mb-3">{a.texte}</p>
      <div className="flex flex-wrap gap-2">
        {a.boutons.map((b) => (
          <Button key={b.id + b.label} type="button" size="sm" variant={b.primaire ? "default" : "outline"} className="h-9 px-4 text-xs font-bold"
            onClick={() => (b.id === "cloturer" ? onCloturer() : onGoTo(b.id))}>{b.label}</Button>
        ))}
      </div>
    </div>
  );
}
export default PaieDuMoisCard;
