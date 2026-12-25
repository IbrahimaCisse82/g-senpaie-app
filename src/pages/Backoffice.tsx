import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { usePlatformAdmin } from "@/hooks/usePlatformAdmin";
import { DEFAULT_PARAMS } from "@/lib/constants";
import { CLES_TAUX_OFFICIELS, type CotisationParam, type PayrollParams } from "@/lib/payroll";
import { Field, inputClass } from "@/components/senpaie/Modal";

type Ligne = { actif: boolean; taux: number; tauxSalarial: number; tauxPatronal: number; plafond: number | null };
type Publie = Partial<Record<(typeof CLES_TAUX_OFFICIELS)[number], Partial<CotisationParam>>>;
type Onglet = "taux" | "entreprises" | "utilisateurs" | "journal";

const LIBELLES: Record<string, string> = Object.fromEntries(CLES_TAUX_OFFICIELS.map((k) => [k, (DEFAULT_PARAMS[k] as CotisationParam).label]));
const fdate = (d?: string | null) => (d ? new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "—");
const fjour = (d?: string | null) => (d ? new Date(d).toLocaleDateString("fr-FR") : "—");
const pc = (n?: number | null) => (n === undefined || n === null ? "—" : `${+(n * 100).toFixed(2)} %`);
const fp = (n?: number | null) => (n === undefined ? "—" : n === null ? "sans plafond" : `${n.toLocaleString("fr-FR")} F`);

/** Construit les paramètres à publier à partir des lignes cochées du formulaire. */
function construire(lignes: Record<string, Ligne>): Publie {
  const out: Publie = {};
  for (const k of CLES_TAUX_OFFICIELS) {
    const l = lignes[k];
    if (!l?.actif) continue;
    out[k] = k === "CSS_AT" ? { plafond: l.plafond } : { taux: l.taux, tauxSalarial: l.tauxSalarial, tauxPatronal: l.tauxPatronal, plafond: l.plafond };
  }
  return out;
}

/** Liste lisible des différences entre ce qui est publié et ce qui va l'être. */
function differences(avant: Publie, apres: Publie): string[] {
  const res: string[] = [];
  for (const k of CLES_TAUX_OFFICIELS) {
    const a = avant[k], b = apres[k];
    if (!a && !b) continue;
    if (!a && b) { res.push(`${LIBELLES[k]} : nouvelle publication (${b.taux !== undefined ? pc(b.taux) + " · " : ""}plafond ${fp(b.plafond)})`); continue; }
    if (a && !b) { res.push(`${LIBELLES[k]} : retiré (les entreprises reprennent leurs taux propres)`); continue; }
    for (const c of ["taux", "tauxSalarial", "tauxPatronal", "plafond"] as const) {
      if (a![c] !== b![c]) res.push(`${LIBELLES[k]} · ${c === "plafond" ? "plafond" : c === "taux" ? "taux total" : c === "tauxSalarial" ? "part salariale" : "part patronale"} : ${c === "plafond" ? fp(a![c]) : pc(a![c])} → ${c === "plafond" ? fp(b![c]) : pc(b![c])}`);
    }
  }
  return res;
}

function lignesDepuis(params: Publie | undefined): Record<string, Ligne> {
  const init: Record<string, Ligne> = {};
  for (const k of CLES_TAUX_OFFICIELS) {
    const defaut = DEFAULT_PARAMS[k] as CotisationParam;
    const o = params?.[k];
    init[k] = {
      actif: !!o,
      taux: o?.taux ?? defaut.taux,
      tauxSalarial: o?.tauxSalarial ?? defaut.tauxSalarial,
      tauxPatronal: o?.tauxPatronal ?? defaut.tauxPatronal,
      plafond: o && "plafond" in o ? (o.plafond ?? null) : defaut.plafond,
    };
  }
  return init;
}

/** Backoffice plateforme : taux légaux, entreprises, utilisateurs, journal. Réservé aux administrateurs de la plateforme. */
export default function Backoffice() {
  const { user, loading: authLoading } = useAuth();
  const { isAdmin, loading } = usePlatformAdmin(user?.id);
  const [onglet, setOnglet] = useState<Onglet>("taux");

  if (authLoading || loading) return <div className="p-8 text-muted-foreground text-sm">Chargement…</div>;
  if (!user) return <div className="p-8 text-sm">Connectez-vous pour accéder au backoffice. <Link className="text-primary underline" to="/auth">Connexion</Link></div>;
  if (!isAdmin) return <div className="p-8 text-sm text-destructive">Accès réservé aux administrateurs de la plateforme.</div>;

  const tabs: [Onglet, string][] = [["taux", "Taux légaux"], ["entreprises", "Entreprises"], ["utilisateurs", "Utilisateurs"], ["journal", "Journal"]];
  return (
    <div className="min-h-screen bg-background text-foreground p-6 max-w-5xl mx-auto font-mono text-[13px]">
      <div className="flex justify-between items-center mb-4">
        <div>
          <h1 className="text-xl font-extrabold">Backoffice G-SenPaie</h1>
          <div className="text-muted-foreground text-[11px]">Connecté : {user.email} · administrateur plateforme</div>
        </div>
        <Link to="/" className="text-primary text-[12px] underline">← Retour à l'application</Link>
      </div>
      <div className="flex gap-1 mb-5 border-b border-border">
        {tabs.map(([id, label]) => (
          <button key={id} onClick={() => setOnglet(id)}
            className={`px-4 py-2 text-[12px] font-bold bg-transparent border-none cursor-pointer -mb-px ${onglet === id ? "text-primary border-b-2 border-primary" : "text-muted-foreground"}`}
            style={onglet === id ? { borderBottom: "2px solid hsl(var(--primary))" } : undefined}>{label}</button>
        ))}
      </div>
      {onglet === "taux" && <OngletTaux />}
      {onglet === "entreprises" && <OngletEntreprises />}
      {onglet === "utilisateurs" && <OngletUtilisateurs monId={user.id} />}
      {onglet === "journal" && <OngletJournal />}
    </div>
  );
}

// ───────────────────────── Taux légaux ─────────────────────────
type Hist = { id: number; at: string; admin_email: string | null; params: Publie; reference: string; date_effet: string | null };

function OngletTaux() {
  const [lignes, setLignes] = useState<Record<string, Ligne>>({});
  const [publie, setPublie] = useState<Publie>({});
  const [reference, setReference] = useState("");
  const [dateEffet, setDateEffet] = useState("");
  const [apercu, setApercu] = useState<{ entreprises: number; suivent_taux_officiels: number } | null>(null);
  const [historique, setHistorique] = useState<Hist[]>([]);
  const [message, setMessage] = useState("");
  const [aConfirmer, setAConfirmer] = useState<string[] | null>(null);

  const charger = useCallback(async () => {
    const { data } = await supabase.from("taux_officiels" as never).select("params, reference, date_effet").maybeSingle();
    const d = data as { params?: Publie; reference?: string; date_effet?: string | null } | null;
    setPublie(d?.params ?? {});
    setLignes(lignesDepuis(d?.params));
    setReference(d?.reference ?? "");
    setDateEffet(d?.date_effet ?? "");
    const { data: ap } = await supabase.rpc("backoffice_apercu" as never);
    if (ap) setApercu(ap as unknown as { entreprises: number; suivent_taux_officiels: number });
    const { data: h } = await supabase.from("taux_officiels_historique" as never).select("*").order("at", { ascending: false }).limit(20);
    setHistorique((h as unknown as Hist[]) ?? []);
  }, []);
  useEffect(() => { void charger(); }, [charger]);

  const maj = (k: string, champ: keyof Ligne, v: string | boolean) =>
    setLignes((prev) => ({ ...prev, [k]: { ...prev[k], [champ]: typeof v === "boolean" ? v : v === "" && champ === "plafond" ? null : +v } }));

  const nouveau = useMemo(() => construire(lignes), [lignes]);

  const demander = () => {
    setMessage("");
    const diff = differences(publie, nouveau);
    if (!reference.trim()) { setMessage("Indiquez le texte de référence (arrêté ou décret) avant de publier."); return; }
    if (diff.length === 0 && reference === "") { setMessage("Aucun changement à publier."); return; }
    setAConfirmer(diff.length ? diff : ["Aucun taux modifié : seules la référence ou la date d'effet changent."]);
  };

  const publier = async () => {
    const { error } = await supabase.from("taux_officiels" as never).upsert([{ id: 1, params: nouveau, reference, date_effet: dateEffet || null }] as never);
    setAConfirmer(null);
    setMessage(error ? `Erreur : ${error.message}` : "Taux officiels publiés. Les entreprises qui les suivent les appliquent immédiatement.");
    if (!error) void charger();
  };

  const restaurer = (h: Hist) => {
    setLignes(lignesDepuis(h.params));
    setReference(`Retour à la version du ${fdate(h.at)} (${h.reference || "sans référence"})`);
    setDateEffet(h.date_effet ?? "");
    setMessage("Version chargée dans le formulaire : vérifiez puis cliquez sur « Publier » pour l'appliquer.");
  };

  return (
    <div>
      {apercu && (
        <div className="grid grid-cols-2 gap-3 mb-5">
          <div className="bg-card border border-border rounded-lg p-4"><div className="text-muted-foreground text-[11px]">Entreprises</div><div className="text-2xl font-black">{apercu.entreprises}</div></div>
          <div className="bg-card border border-border rounded-lg p-4"><div className="text-muted-foreground text-[11px]">Suivent les taux officiels</div><div className="text-2xl font-black">{apercu.suivent_taux_officiels}</div></div>
        </div>
      )}
      <div className="bg-card border border-border rounded-lg p-5 mb-5 grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label="Texte de référence (obligatoire : arrêté, décret, date de parution)">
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
      <div className="text-muted-foreground text-[11px] mb-4">Seules les lignes cochées sont publiées. Les parts salariale et patronale s'expriment en proportion du taux total (0,4 = 40 %).</div>

      {aConfirmer ? (
        <div className="bg-card border border-primary rounded-lg p-4 mb-4">
          <div className="font-bold mb-2">Confirmer la publication ? Elle touche immédiatement {apercu?.suivent_taux_officiels ?? 0} entreprise(s) qui suivent les taux officiels.</div>
          <ul className="list-disc pl-5 text-[12px] space-y-1 mb-3">{aConfirmer.map((d) => <li key={d}>{d}</li>)}</ul>
          <div className="flex gap-2">
            <button onClick={publier} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg font-bold text-[12px] border-none cursor-pointer">✅ Confirmer et publier</button>
            <button onClick={() => setAConfirmer(null)} className="px-4 py-2 bg-transparent border border-border rounded-lg text-[12px] cursor-pointer">Annuler</button>
          </div>
        </div>
      ) : (
        <button onClick={demander} className="px-5 py-2.5 bg-primary text-primary-foreground rounded-lg font-bold text-[13px] border-none cursor-pointer">💾 Publier les taux officiels</button>
      )}
      {message && <div className="mt-3 text-primary text-[12px]">{message}</div>}

      <h2 className="text-[13px] font-bold mt-8 mb-2">Historique des publications</h2>
      <div className="bg-card border border-border rounded-lg overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead><tr className="bg-background text-muted-foreground">{["Date", "Par", "Référence", "Effet", "Lignes publiées", ""].map((h) => <th key={h} className="py-2 px-3 text-left font-semibold border-b border-border">{h}</th>)}</tr></thead>
          <tbody>
            {historique.length === 0 && <tr><td colSpan={6} className="py-4 px-3 text-muted-foreground">Aucune publication pour l'instant.</td></tr>}
            {historique.map((h) => (
              <tr key={h.id} className="border-b border-border">
                <td className="py-2 px-3 whitespace-nowrap">{fdate(h.at)}</td>
                <td className="py-2 px-3">{h.admin_email ?? "—"}</td>
                <td className="py-2 px-3">{h.reference || "—"}</td>
                <td className="py-2 px-3 whitespace-nowrap">{fjour(h.date_effet)}</td>
                <td className="py-2 px-3">{Object.keys(h.params).map((k) => LIBELLES[k] ?? k).join(", ") || "aucune"}</td>
                <td className="py-2 px-3"><button onClick={() => restaurer(h)} className="text-primary underline bg-transparent border-none cursor-pointer text-[11px]">Recharger</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ───────────────────────── Entreprises ─────────────────────────
type Ent = { id: string; nom: string; created_at: string; proprietaire: string | null; nb_salaries: number; nb_membres: number; nb_bulletins: number; derniere_activite: string | null; suit_taux_officiels: boolean };

function OngletEntreprises() {
  const [rows, setRows] = useState<Ent[] | null>(null);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Ent | null>(null);
  const [erreur, setErreur] = useState("");
  useEffect(() => {
    supabase.rpc("backoffice_entreprises" as never).then(({ data, error }) => {
      if (error) setErreur(error.message); else setRows((data as unknown as Ent[]) ?? []);
    });
  }, []);
  const filtrees = (rows ?? []).filter((e) => `${e.nom} ${e.proprietaire ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  const totalSal = (rows ?? []).reduce((s, e) => s + Number(e.nb_salaries), 0);
  const actives30 = (rows ?? []).filter((e) => e.derniere_activite && Date.now() - new Date(e.derniere_activite).getTime() < 30 * 86400000).length;

  return (
    <div>
      {erreur && <div className="text-destructive text-[12px] mb-3">{erreur}</div>}
      <div className="grid grid-cols-3 gap-3 mb-4">
        {[["Entreprises", rows?.length ?? "…"], ["Actives (30 j)", rows ? actives30 : "…"], ["Salariés gérés", rows ? totalSal : "…"]].map(([l, v]) => (
          <div key={String(l)} className="bg-card border border-border rounded-lg p-4"><div className="text-muted-foreground text-[11px]">{l}</div><div className="text-2xl font-black">{v}</div></div>
        ))}
      </div>
      <input className={`${inputClass} mb-3 max-w-sm`} placeholder="Rechercher une entreprise ou un propriétaire…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="bg-card border border-border rounded-lg overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead><tr className="bg-background text-muted-foreground">{["Entreprise", "Propriétaire", "Inscrite le", "Salariés", "Bulletins", "Dernière activité"].map((h) => <th key={h} className="py-2 px-3 text-left font-semibold border-b border-border">{h}</th>)}</tr></thead>
          <tbody>
            {filtrees.map((e) => (
              <tr key={e.id} onClick={() => setSel(e)} className="border-b border-border cursor-pointer hover:bg-accent/40">
                <td className="py-2 px-3 font-semibold">{e.nom || "(sans nom)"}</td>
                <td className="py-2 px-3">{e.proprietaire ?? "—"}</td>
                <td className="py-2 px-3 whitespace-nowrap">{fjour(e.created_at)}</td>
                <td className="py-2 px-3">{e.nb_salaries}</td>
                <td className="py-2 px-3">{e.nb_bulletins}</td>
                <td className="py-2 px-3 whitespace-nowrap">{fdate(e.derniere_activite)}</td>
              </tr>
            ))}
            {rows && filtrees.length === 0 && <tr><td colSpan={6} className="py-4 px-3 text-muted-foreground">Aucune entreprise.</td></tr>}
          </tbody>
        </table>
      </div>
      {sel && (
        <div className="bg-card border border-primary rounded-lg p-5 mt-4">
          <div className="flex justify-between"><div className="font-bold text-[14px]">{sel.nom || "(sans nom)"}</div><button onClick={() => setSel(null)} className="bg-transparent border-none cursor-pointer text-muted-foreground">✕</button></div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-[12px] mt-3">
            <dt className="text-muted-foreground">Identifiant</dt><dd className="break-all">{sel.id}</dd>
            <dt className="text-muted-foreground">Propriétaire</dt><dd>{sel.proprietaire ?? "—"}</dd>
            <dt className="text-muted-foreground">Inscrite le</dt><dd>{fdate(sel.created_at)}</dd>
            <dt className="text-muted-foreground">Membres de l'équipe</dt><dd>{sel.nb_membres}</dd>
            <dt className="text-muted-foreground">Salariés</dt><dd>{sel.nb_salaries}</dd>
            <dt className="text-muted-foreground">Bulletins générés</dt><dd>{sel.nb_bulletins}</dd>
            <dt className="text-muted-foreground">Dernière activité</dt><dd>{fdate(sel.derniere_activite)}</dd>
            <dt className="text-muted-foreground">Suit les taux officiels</dt><dd>{sel.suit_taux_officiels ? "Oui" : "Non (taux propres)"}</dd>
          </dl>
          <div className="text-muted-foreground text-[11px] mt-3">Vue en lecture seule : aucune donnée de paie du client n'est affichée ici.</div>
        </div>
      )}
    </div>
  );
}

// ───────────────────────── Utilisateurs ─────────────────────────
type Util = { id: string; email: string; created_at: string; derniere_connexion: string | null; nb_entreprises: number; admin_plateforme: boolean };

function OngletUtilisateurs({ monId }: { monId: string }) {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Util[]>([]);
  const [message, setMessage] = useState("");
  const [aConfirmer, setAConfirmer] = useState<{ email: string; actif: boolean } | null>(null);
  const rechercher = useCallback(async (terme: string) => {
    const { data, error } = await supabase.rpc("backoffice_utilisateurs" as never, { _q: terme } as never);
    if (error) setMessage(error.message); else setRows((data as unknown as Util[]) ?? []);
  }, []);
  useEffect(() => { void rechercher(""); }, [rechercher]);

  const appliquer = async () => {
    if (!aConfirmer) return;
    const { error } = await supabase.rpc("backoffice_set_admin" as never, { _email: aConfirmer.email, _actif: aConfirmer.actif } as never);
    setMessage(error ? `Erreur : ${error.message}` : aConfirmer.actif ? `${aConfirmer.email} est maintenant administrateur plateforme.` : `${aConfirmer.email} n'est plus administrateur plateforme.`);
    setAConfirmer(null);
    void rechercher(q);
  };

  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); void rechercher(q); }} className="flex gap-2 mb-3 max-w-lg">
        <input className={inputClass} placeholder="Rechercher par e-mail…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="px-4 bg-primary text-primary-foreground rounded-lg font-bold text-[12px] border-none cursor-pointer">Chercher</button>
      </form>
      {message && <div className="text-primary text-[12px] mb-3">{message}</div>}
      {aConfirmer && (
        <div className="bg-card border border-primary rounded-lg p-4 mb-3 text-[12px]">
          <div className="font-bold mb-2">{aConfirmer.actif ? "Donner" : "Retirer"} l'accès administrateur plateforme à {aConfirmer.email} ?</div>
          {aConfirmer.actif && <div className="text-muted-foreground mb-2">Cet accès permet de publier les taux légaux de toutes les entreprises et de voir la liste des clients.</div>}
          <div className="flex gap-2">
            <button onClick={appliquer} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg font-bold border-none cursor-pointer">Confirmer</button>
            <button onClick={() => setAConfirmer(null)} className="px-4 py-2 bg-transparent border border-border rounded-lg cursor-pointer">Annuler</button>
          </div>
        </div>
      )}
      <div className="bg-card border border-border rounded-lg overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead><tr className="bg-background text-muted-foreground">{["E-mail", "Inscrit le", "Dernière connexion", "Entreprises", "Plateforme", ""].map((h) => <th key={h} className="py-2 px-3 text-left font-semibold border-b border-border">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id} className="border-b border-border">
                <td className="py-2 px-3 font-semibold">{u.email}</td>
                <td className="py-2 px-3 whitespace-nowrap">{fjour(u.created_at)}</td>
                <td className="py-2 px-3 whitespace-nowrap">{fdate(u.derniere_connexion)}</td>
                <td className="py-2 px-3">{u.nb_entreprises}</td>
                <td className="py-2 px-3">{u.admin_plateforme ? "Administrateur" : "—"}</td>
                <td className="py-2 px-3">
                  {u.id !== monId && <button onClick={() => setAConfirmer({ email: u.email, actif: !u.admin_plateforme })} className="text-primary underline bg-transparent border-none cursor-pointer text-[11px]">{u.admin_plateforme ? "Retirer l'accès" : "Rendre admin"}</button>}
                </td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={6} className="py-4 px-3 text-muted-foreground">Aucun utilisateur.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ───────────────────────── Journal ─────────────────────────
type Ev = { id: number; at: string; admin_email: string | null; action: string; cible: string | null; details: Record<string, unknown> };
const ACTIONS: Record<string, string> = { taux_publies: "Taux publiés", admin_ajoute: "Administrateur ajouté", admin_retire: "Administrateur retiré" };

function OngletJournal() {
  const [rows, setRows] = useState<Ev[]>([]);
  useEffect(() => {
    supabase.from("backoffice_audit" as never).select("*").order("at", { ascending: false }).limit(200).then(({ data }) => setRows((data as unknown as Ev[]) ?? []));
  }, []);
  return (
    <div className="bg-card border border-border rounded-lg overflow-x-auto">
      <table className="w-full border-collapse text-xs">
        <thead><tr className="bg-background text-muted-foreground">{["Date", "Administrateur", "Action", "Cible", "Détail"].map((h) => <th key={h} className="py-2 px-3 text-left font-semibold border-b border-border">{h}</th>)}</tr></thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={5} className="py-4 px-3 text-muted-foreground">Aucune action enregistrée.</td></tr>}
          {rows.map((e) => (
            <tr key={e.id} className="border-b border-border">
              <td className="py-2 px-3 whitespace-nowrap">{fdate(e.at)}</td>
              <td className="py-2 px-3">{e.admin_email ?? "—"}</td>
              <td className="py-2 px-3 font-semibold">{ACTIONS[e.action] ?? e.action}</td>
              <td className="py-2 px-3">{e.cible ?? "—"}</td>
              <td className="py-2 px-3 text-muted-foreground">{e.details && Object.keys(e.details).length ? JSON.stringify(e.details) : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
