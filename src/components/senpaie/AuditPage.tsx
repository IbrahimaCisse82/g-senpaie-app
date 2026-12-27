import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Fragment } from "react";
import { AUDIT_ACTIONS, AUDIT_PAGE_SIZE, AUDIT_TABLES, actionLibelle, finDeJour, resumerChangements, tableLibelle, type AuditEntry } from "@/lib/audit";

const selectClass = "bg-secondary border border-border text-foreground rounded-lg px-3 py-2 text-[12px]";

/** Journal d'audit : lecture seule, pagination et filtres côté serveur (la table peut compter des centaines de milliers de lignes). */
export function AuditPage({ entrepriseId, userId }: { entrepriseId: string | null; userId: string }) {
  const [lignes, setLignes] = useState<AuditEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [table, setTable] = useState("");
  const [action, setAction] = useState("");
  const [du, setDu] = useState("");
  const [au, setAu] = useState("");
  const [masquerSysteme, setMasquerSysteme] = useState(true);
  const [ouvert, setOuvert] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [erreur, setErreur] = useState("");

  const charger = useCallback(async () => {
    if (!entrepriseId) return;
    setLoading(true);
    setErreur("");
    let q = supabase.from("audit_log").select("*", { count: "exact" }).eq("entreprise_id", entrepriseId);
    if (table) q = q.eq("table_name", table);
    if (action) q = q.eq("action", action);
    if (du) q = q.gte("created_at", new Date(du + "T00:00:00Z").toISOString());
    if (au) q = q.lt("created_at", finDeJour(au));
    // Les écritures automatiques (chargement initial des conventions, etc.) n'ont pas d'auteur : masquées par défaut, jamais effacées
    if (masquerSysteme) q = q.not("user_id", "is", null);
    const debut = page * AUDIT_PAGE_SIZE;
    const { data, count, error } = await q.order("created_at", { ascending: false }).order("id", { ascending: false }).range(debut, debut + AUDIT_PAGE_SIZE - 1);
    if (error) setErreur("Impossible de charger le journal (" + error.message + ")");
    else { setLignes((data ?? []) as unknown as AuditEntry[]); setTotal(count ?? 0); }
    setLoading(false);
  }, [entrepriseId, table, action, du, au, page, masquerSysteme]);

  useEffect(() => { void charger(); }, [charger]);

  const pages = Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE));
  const filtrer = (fn: () => void) => { fn(); setPage(0); setOuvert(null); };
  const auteur = (id: string | null) => (id === userId ? "Vous" : id ? id.slice(0, 8) : "Système");

  return (
    <div className="page-enter">
      <div className="mb-4">
        <h1 className="text-foreground text-xl font-extrabold mb-1">Journal d'audit</h1>
        <div className="text-muted-foreground text-[11px]">Trace immuable de toutes les créations, modifications, archivages et suppressions. Personne ne peut la modifier ni l'effacer.</div>
      </div>

      <div className="flex flex-wrap gap-2 mb-4 items-end">
        <label className="text-[11px] text-muted-foreground flex flex-col gap-1">Domaine
          <select aria-label="Domaine" className={selectClass} value={table} onChange={(e) => filtrer(() => setTable(e.target.value))}>
            <option value="">Tous</option>
            {Object.entries(AUDIT_TABLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="text-[11px] text-muted-foreground flex flex-col gap-1">Action
          <select aria-label="Action" className={selectClass} value={action} onChange={(e) => filtrer(() => setAction(e.target.value))}>
            <option value="">Toutes</option>
            {Object.entries(AUDIT_ACTIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="text-[11px] text-muted-foreground flex items-center gap-1.5 pb-2 cursor-pointer">
          <input type="checkbox" checked={masquerSysteme} onChange={(e) => filtrer(() => setMasquerSysteme(e.target.checked))} />
          Masquer les opérations automatiques du système
        </label>
        <label className="text-[11px] text-muted-foreground flex flex-col gap-1">Du
          <input type="date" aria-label="Du" className={selectClass} value={du} onChange={(e) => filtrer(() => setDu(e.target.value))} />
        </label>
        <label className="text-[11px] text-muted-foreground flex flex-col gap-1">Au
          <input type="date" aria-label="Au" className={selectClass} value={au} onChange={(e) => filtrer(() => setAu(e.target.value))} />
        </label>
      </div>

      {erreur && <div role="alert" className="text-destructive text-[12px] mb-3">{erreur}</div>}

      <div className="bg-card border border-border rounded-lg overflow-x-auto">
        <table className="w-full text-[12px]" data-testid="table-audit">
          <thead>
            <tr className="text-left text-muted-foreground border-b border-border">
              <th className="p-3">Date</th><th className="p-3">Auteur</th><th className="p-3">Action</th><th className="p-3">Domaine</th><th className="p-3">Détail</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={5} className="p-4 text-muted-foreground">Chargement…</td></tr>}
            {!loading && lignes.length === 0 && <tr><td colSpan={5} className="p-4 text-muted-foreground">Aucune entrée pour ces critères.</td></tr>}
            {!loading && lignes.map((l) => {
              const changes = resumerChangements(l);
              const ouv = ouvert === l.id;
              return (
                <Fragment key={l.id}>
                  <tr className="border-b border-border/50">
                    <td className="p-3 whitespace-nowrap">{new Date(l.created_at).toLocaleString("fr-FR")}</td>
                    <td className="p-3">{auteur(l.user_id)}</td>
                    <td className="p-3 font-bold">{actionLibelle(l.action)}</td>
                    <td className="p-3">{tableLibelle(l.table_name)}</td>
                    <td className="p-3">
                      <button onClick={() => setOuvert(ouv ? null : l.id)} aria-expanded={ouv} className="text-primary bg-transparent border-none cursor-pointer text-[12px] underline">
                        {changes.length} champ{changes.length > 1 ? "s" : ""} {ouv ? "▲" : "▼"}
                      </button>
                    </td>
                  </tr>
                  {ouv && (
                    <tr className="border-b border-border/50 bg-secondary/40">
                      <td colSpan={5} className="p-3">
                        <table className="w-full text-[11px]">
                          <thead><tr className="text-muted-foreground text-left"><th className="py-1 pr-3">Champ</th><th className="py-1 pr-3">Avant</th><th className="py-1">Après</th></tr></thead>
                          <tbody>
                            {changes.map((c) => (
                              <tr key={c.champ}><td className="py-1 pr-3 font-mono">{c.champ}</td><td className="py-1 pr-3 break-all">{c.avant}</td><td className="py-1 break-all">{c.apres}</td></tr>
                            ))}
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between mt-3 text-[12px] text-muted-foreground">
        <span>{total} entrée{total > 1 ? "s" : ""} · page {page + 1} / {pages}</span>
        <div className="flex gap-2">
          <button disabled={page === 0} onClick={() => { setPage((p) => p - 1); setOuvert(null); }} className="px-3 py-1.5 border border-border rounded-lg bg-transparent text-foreground disabled:opacity-40 cursor-pointer">← Précédent</button>
          <button disabled={page + 1 >= pages} onClick={() => { setPage((p) => p + 1); setOuvert(null); }} className="px-3 py-1.5 border border-border rounded-lg bg-transparent text-foreground disabled:opacity-40 cursor-pointer">Suivant →</button>
        </div>
      </div>
    </div>
  );
}
