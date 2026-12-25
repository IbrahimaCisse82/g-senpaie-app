import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type Annonce = { id: string; titre: string; message: string; niveau: "info" | "important" };
const CLE = "gsenpaie_annonces_lues";

function lues(): string[] {
  try { return JSON.parse(localStorage.getItem(CLE) || "[]"); } catch { return []; }
}

/** Annonces de la plateforme (nouveaux taux, maintenance…), masquables une fois lues. */
export function AnnoncesBanner() {
  const [liste, setListe] = useState<Annonce[]>([]);
  useEffect(() => {
    supabase.from("annonces" as never).select("id, titre, message, niveau").order("created_at", { ascending: false }).limit(5).then(({ data }) => {
      const deja = lues();
      setListe(((data as unknown as Annonce[]) ?? []).filter((a) => !deja.includes(a.id)));
    });
  }, []);
  const fermer = (id: string) => {
    try { localStorage.setItem(CLE, JSON.stringify([...lues(), id])); } catch { /* stockage indisponible : on masque seulement pour cette session */ }
    setListe((l) => l.filter((a) => a.id !== id));
  };
  if (liste.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[9000] flex flex-col gap-2 max-w-sm">
      {liste.map((a) => (
        <div key={a.id} className={`bg-card border rounded-lg p-3 shadow-lg text-[12px] ${a.niveau === "important" ? "border-destructive" : "border-primary"}`}>
          <div className="flex justify-between gap-3">
            <div className="font-bold">{a.niveau === "important" ? "⚠️ " : "📣 "}{a.titre}</div>
            <button onClick={() => fermer(a.id)} aria-label="Masquer" className="bg-transparent border-none cursor-pointer text-muted-foreground">✕</button>
          </div>
          {a.message && <div className="text-muted-foreground mt-1 whitespace-pre-line">{a.message}</div>}
        </div>
      ))}
    </div>
  );
}
