import { useCallback, useEffect, useMemo, useState } from "react";
import { Logo } from "@/components/senpaie/Logo";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { usePlatformAdmin } from "@/hooks/usePlatformAdmin";
import { DEFAULT_PARAMS } from "@/lib/constants";
import { CLES_TAUX_OFFICIELS, type CotisationParam, type PayrollParams } from "@/lib/payroll";
import { Field, inputClass } from "@/components/senpaie/Modal";
import { ConfirmationContext, useConfirmationMotDePasse, useDemanderMdp } from "@/components/senpaie/ConfirmerMotDePasse";
import { OngletConventions } from "@/components/senpaie/BackofficeConventions";

type Ligne = { actif: boolean; taux: number; tauxSalarial: number; tauxPatronal: number; plafond: number | null };
type Publie = Partial<Record<(typeof CLES_TAUX_OFFICIELS)[number], Partial<CotisationParam>>>;
type Onglet = "taux" | "conventions" | "entreprises" | "abonnements" | "annonces" | "utilisateurs" | "journal";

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
  // Toute écriture du Backoffice (taux, catalogue, plans, annonces, droits, entreprises) exige le mot de passe
  const { demander, dialogue } = useConfirmationMotDePasse(user, false);

  if (authLoading || loading) return <div className="p-8 text-muted-foreground text-sm">Chargement…</div>;
  if (!user) return <div className="p-8 text-sm">Connectez-vous pour accéder au backoffice. <Link className="text-primary underline" to="/auth">Connexion</Link></div>;
  if (!isAdmin) return <div className="p-8 text-sm text-destructive">Accès réservé aux administrateurs de la plateforme.</div>;

  const tabs: [Onglet, string][] = [["taux", "Taux légaux"], ["conventions", "Conventions"], ["entreprises", "Entreprises"], ["abonnements", "Abonnements"], ["annonces", "Annonces"], ["utilisateurs", "Utilisateurs"], ["journal", "Journal"]];
  return (
    <ConfirmationContext.Provider value={demander}>
    {dialogue}
    <div className="min-h-screen bg-background text-foreground p-6 max-w-5xl mx-auto font-mono text-[13px]">
      <div className="flex justify-between items-center mb-4">
        <div>
          <h1 className="sr-only">Backoffice G-SenPaie</h1>
          <Logo className="h-8" />
          <div className="text-[11px] font-bold tracking-widest text-muted-foreground mt-1">BACKOFFICE</div>
          <div className="text-muted-foreground text-[11px]">Connecté : {user.email} · administrateur plateforme</div>
        </div>
        <Link to="/" className="text-primary text-[12px] underline">← Retour à l'application</Link>
      </div>
      <div className="flex gap-1 mb-5 border-b border-border overflow-x-auto max-w-full">
        {tabs.map(([id, label]) => (
          <button key={id} onClick={() => setOnglet(id)}
            className={`px-4 py-2 text-[12px] font-bold whitespace-nowrap shrink-0 bg-transparent border-none cursor-pointer -mb-px ${onglet === id ? "text-primary border-b-2 border-primary" : "text-muted-foreground"}`}
            style={onglet === id ? { borderBottom: "2px solid hsl(var(--primary))" } : undefined}>{label}</button>
        ))}
      </div>
      {onglet === "taux" && <OngletTaux />}
      {onglet === "conventions" && <OngletConventions />}
      {onglet === "entreprises" && <OngletEntreprises />}
      {onglet === "abonnements" && <OngletAbonnements />}
      {onglet === "annonces" && <OngletAnnonces />}
      {onglet === "utilisateurs" && <OngletUtilisateurs monId={user.id} />}
      {onglet === "journal" && <OngletJournal />}
    </div>
    </ConfirmationContext.Provider>
  );
}

// ───────────────────────── Taux légaux ─────────────────────────
type Hist = { id: number; at: string; admin_email: string | null; params: Publie; reference: string; date_effet: string | null };

function OngletTaux() {
  const demanderMdp = useDemanderMdp();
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

  const publier = () => demanderMdp("publier les taux officiels", async () => {
    const { error } = await supabase.from("taux_officiels" as never).upsert([{ id: 1, params: nouveau, reference, date_effet: dateEffet || null }] as never);
    setAConfirmer(null);
    setMessage(error ? `Erreur : ${error.message}` : "Taux officiels publiés. Les entreprises qui les suivent les appliquent immédiatement.");
    if (!error) void charger();
  });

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
type Ent = {
  id: string; nom: string; created_at: string; proprietaire: string | null; nb_salaries: number; nb_membres: number; nb_bulletins: number;
  derniere_activite: string | null; suit_taux_officiels: boolean; suspendue: boolean; suspendue_motif: string | null;
  plan_id: string | null; statut_abonnement: string | null; essai_fin: string | null; echeance: string | null; notes: string | null; total_paye: number;
};
type Plan = { id: string; nom: string; prix_mensuel: number | null; max_salaries: number | null; actif: boolean };
type Paiement = { id: number; montant: number; date_paiement: string; mode: string; reference: string; note: string; saisi_par: string | null };
const STATUTS: Record<string, string> = { essai: "Essai", actif: "Actif", impaye: "Impayé", resilie: "Résilié" };
const fmtF = (n: number | null | undefined) => (n === null || n === undefined ? "—" : `${n.toLocaleString("fr-FR")} F`);
const aujourdhui = () => new Date().toISOString().slice(0, 10);

function useEntreprises() {
  const [rows, setRows] = useState<Ent[] | null>(null);
  const [erreur, setErreur] = useState("");
  const recharger = useCallback(async () => {
    const { data, error } = await supabase.rpc("backoffice_entreprises" as never);
    if (error) setErreur(error.message); else setRows((data as unknown as Ent[]) ?? []);
  }, []);
  useEffect(() => { void recharger(); }, [recharger]);
  return { rows, erreur, recharger };
}

function usePlans() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const recharger = useCallback(async () => {
    const { data } = await supabase.from("plans" as never).select("*").order("created_at");
    setPlans((data as unknown as Plan[]) ?? []);
  }, []);
  useEffect(() => { void recharger(); }, [recharger]);
  return { plans, recharger };
}

function OngletEntreprises() {
  const { rows, erreur, recharger } = useEntreprises();
  const [q, setQ] = useState("");
  const [selId, setSelId] = useState<string | null>(null);
  const sel = (rows ?? []).find((e) => e.id === selId) ?? null;
  const filtrees = (rows ?? []).filter((e) => `${e.nom} ${e.proprietaire ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  const totalSal = (rows ?? []).reduce((s, e) => s + Number(e.nb_salaries), 0);
  const actives30 = (rows ?? []).filter((e) => e.derniere_activite && Date.now() - new Date(e.derniere_activite).getTime() < 30 * 86400000).length;
  const suspendues = (rows ?? []).filter((e) => e.suspendue).length;

  return (
    <div>
      {erreur && <div className="text-destructive text-[12px] mb-3">{erreur}</div>}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        {[["Entreprises", rows?.length ?? "…"], ["Actives (30 j)", rows ? actives30 : "…"], ["Salariés gérés", rows ? totalSal : "…"], ["Suspendues", rows ? suspendues : "…"]].map(([l, v]) => (
          <div key={String(l)} className="bg-card border border-border rounded-lg p-4"><div className="text-muted-foreground text-[11px]">{l}</div><div className="text-2xl font-black">{v}</div></div>
        ))}
      </div>
      <input className={`${inputClass} mb-3 max-w-sm`} placeholder="Rechercher une entreprise ou un propriétaire…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="bg-card border border-border rounded-lg overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead><tr className="bg-background text-muted-foreground">{["Entreprise", "Propriétaire", "Inscrite le", "Salariés", "Bulletins", "Abonnement", "Dernière activité"].map((h) => <th key={h} className="py-2 px-3 text-left font-semibold border-b border-border">{h}</th>)}</tr></thead>
          <tbody>
            {filtrees.map((e) => (
              <tr key={e.id} onClick={() => setSelId(e.id)} className="border-b border-border cursor-pointer hover:bg-accent/40">
                <td className="py-2 px-3 font-semibold">{e.nom || "(sans nom)"}{e.suspendue && <span className="ml-2 text-destructive text-[10px]">SUSPENDUE</span>}</td>
                <td className="py-2 px-3">{e.proprietaire ?? "—"}</td>
                <td className="py-2 px-3 whitespace-nowrap">{fjour(e.created_at)}</td>
                <td className="py-2 px-3">{e.nb_salaries}</td>
                <td className="py-2 px-3">{e.nb_bulletins}</td>
                <td className="py-2 px-3">{e.statut_abonnement ? STATUTS[e.statut_abonnement] : "—"}</td>
                <td className="py-2 px-3 whitespace-nowrap">{fdate(e.derniere_activite)}</td>
              </tr>
            ))}
            {rows && filtrees.length === 0 && <tr><td colSpan={7} className="py-4 px-3 text-muted-foreground">Aucune entreprise.</td></tr>}
          </tbody>
        </table>
      </div>
      {sel && <FicheEntreprise key={sel.id} ent={sel} onClose={() => setSelId(null)} onChange={recharger} />}
    </div>
  );
}

function FicheEntreprise({ ent, onClose, onChange }: { ent: Ent; onClose: () => void; onChange: () => Promise<void> }) {
  const demanderMdp = useDemanderMdp();
  const { plans } = usePlans();
  const [paiements, setPaiements] = useState<Paiement[]>([]);
  const [message, setMessage] = useState("");
  const [motif, setMotif] = useState("");
  const [confirmSusp, setConfirmSusp] = useState(false);
  const [ab, setAb] = useState({ plan: ent.plan_id ?? "", statut: ent.statut_abonnement ?? "essai", essai_fin: ent.essai_fin ?? "", echeance: ent.echeance ?? "", notes: ent.notes ?? "" });
  const [pay, setPay] = useState({ montant: "", date: aujourdhui(), mode: "virement", reference: "", note: "" });

  const chargerPaiements = useCallback(async () => {
    const { data } = await supabase.from("paiements" as never).select("*").eq("entreprise_id" as never, ent.id as never).order("date_paiement", { ascending: false }).limit(50);
    setPaiements((data as unknown as Paiement[]) ?? []);
  }, [ent.id]);
  useEffect(() => { void chargerPaiements(); }, [chargerPaiements]);

  const LIBELLES_RPC: Record<string, string> = { backoffice_set_abonnement: "modifier l'abonnement de l'entreprise", backoffice_add_paiement: "enregistrer un paiement", backoffice_set_suspension: "suspendre ou réactiver l'entreprise" };
  const rpc = async (fn: string, args: Record<string, unknown>, ok: string) => {
    const reussi = await demanderMdp(LIBELLES_RPC[fn] ?? "modifier l'entreprise", async () => {
      const { error } = await supabase.rpc(fn as never, args as never);
      setMessage(error ? `Erreur : ${error.message}` : ok);
      if (!error) { await onChange(); await chargerPaiements(); }
      return !error;
    });
    return reussi ?? false;
  };

  const suspendre = async (suspendue: boolean) => {
    if (await rpc("backoffice_set_suspension", { _entreprise: ent.id, _suspendue: suspendue, _motif: motif }, suspendue ? "Entreprise suspendue : ses utilisateurs n'accèdent plus aux données." : "Entreprise réactivée.")) setConfirmSusp(false);
  };

  return (
    <div className="bg-card border border-primary rounded-lg p-5 mt-4">
      <div className="flex justify-between"><div className="font-bold text-[14px]">{ent.nom || "(sans nom)"}{ent.suspendue && <span className="ml-2 text-destructive text-[11px]">SUSPENDUE</span>}</div><button onClick={onClose} className="bg-transparent border-none cursor-pointer text-muted-foreground">✕</button></div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-[12px] mt-3">
        <dt className="text-muted-foreground">Identifiant</dt><dd className="break-all">{ent.id}</dd>
        <dt className="text-muted-foreground">Propriétaire</dt><dd>{ent.proprietaire ?? "—"}</dd>
        <dt className="text-muted-foreground">Inscrite le</dt><dd>{fdate(ent.created_at)}</dd>
        <dt className="text-muted-foreground">Membres de l'équipe</dt><dd>{ent.nb_membres}</dd>
        <dt className="text-muted-foreground">Salariés</dt><dd>{ent.nb_salaries}</dd>
        <dt className="text-muted-foreground">Bulletins générés</dt><dd>{ent.nb_bulletins}</dd>
        <dt className="text-muted-foreground">Dernière activité</dt><dd>{fdate(ent.derniere_activite)}</dd>
        <dt className="text-muted-foreground">Suit les taux officiels</dt><dd>{ent.suit_taux_officiels ? "Oui" : "Non (taux propres)"}</dd>
        <dt className="text-muted-foreground">Total encaissé</dt><dd>{fmtF(ent.total_paye)}</dd>
      </dl>
      <div className="text-muted-foreground text-[11px] mt-2">Vue en lecture seule : aucune donnée de paie du client n'est affichée ici.</div>
      {message && <div className="text-primary text-[12px] mt-3">{message}</div>}

      <h3 className="text-[12px] font-bold mt-5 mb-2">Abonnement</h3>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Field label="Plan"><select className={inputClass} value={ab.plan} onChange={(e) => setAb({ ...ab, plan: e.target.value })}><option value="">— aucun —</option>{plans.map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}</select></Field>
        <Field label="Statut"><select className={inputClass} value={ab.statut} onChange={(e) => setAb({ ...ab, statut: e.target.value })}>{Object.entries(STATUTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Fin d'essai"><input type="date" className={inputClass} value={ab.essai_fin} onChange={(e) => setAb({ ...ab, essai_fin: e.target.value })} /></Field>
        <Field label="Prochaine échéance"><input type="date" className={inputClass} value={ab.echeance} onChange={(e) => setAb({ ...ab, echeance: e.target.value })} /></Field>
        <Field label="Notes"><input className={inputClass} value={ab.notes} onChange={(e) => setAb({ ...ab, notes: e.target.value })} /></Field>
      </div>
      <button onClick={() => rpc("backoffice_set_abonnement", { _entreprise: ent.id, _plan: ab.plan, _statut: ab.statut, _essai_fin: ab.essai_fin || null, _echeance: ab.echeance || null, _notes: ab.notes }, "Abonnement enregistré.")}
        className="mt-3 px-4 py-2 bg-primary text-primary-foreground rounded-lg font-bold text-[12px] border-none cursor-pointer">Enregistrer l'abonnement</button>

      <h3 className="text-[12px] font-bold mt-5 mb-2">Paiements</h3>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 items-end">
        <Field label="Montant (FCFA)"><input type="number" min="1" className={inputClass} value={pay.montant} onChange={(e) => setPay({ ...pay, montant: e.target.value })} /></Field>
        <Field label="Date"><input type="date" className={inputClass} value={pay.date} onChange={(e) => setPay({ ...pay, date: e.target.value })} /></Field>
        <Field label="Mode"><select className={inputClass} value={pay.mode} onChange={(e) => setPay({ ...pay, mode: e.target.value })}>{["virement", "wave", "orange_money", "especes", "cheque"].map((m) => <option key={m} value={m}>{m.replace("_", " ")}</option>)}</select></Field>
        <Field label="Référence"><input className={inputClass} value={pay.reference} onChange={(e) => setPay({ ...pay, reference: e.target.value })} /></Field>
        <button disabled={!(+pay.montant > 0)} onClick={async () => { if (await rpc("backoffice_add_paiement", { _entreprise: ent.id, _montant: Math.round(+pay.montant), _date: pay.date, _mode: pay.mode, _reference: pay.reference, _note: pay.note }, "Paiement enregistré.")) setPay({ ...pay, montant: "", reference: "" }); }}
          className="px-4 py-2.5 bg-primary text-primary-foreground rounded-lg font-bold text-[12px] border-none cursor-pointer disabled:opacity-40">Ajouter</button>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full border-collapse text-xs"><tbody>
          {paiements.length === 0 && <tr><td className="py-2 text-muted-foreground">Aucun paiement enregistré.</td></tr>}
          {paiements.map((p) => <tr key={p.id} className="border-b border-border"><td className="py-1.5 pr-3">{fjour(p.date_paiement)}</td><td className="pr-3 font-semibold">{fmtF(p.montant)}</td><td className="pr-3">{p.mode.replace("_", " ")}</td><td className="pr-3">{p.reference}</td><td className="text-muted-foreground">{p.saisi_par}</td></tr>)}
        </tbody></table>
      </div>

      <h3 className="text-[12px] font-bold mt-5 mb-2">Suspension</h3>
      {ent.suspendue ? (
        <div className="text-[12px]">
          <div className="mb-2">Suspendue{ent.suspendue_motif ? ` — motif : ${ent.suspendue_motif}` : ""}.</div>
          <button onClick={() => suspendre(false)} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg font-bold border-none cursor-pointer">Réactiver l'entreprise</button>
        </div>
      ) : confirmSusp ? (
        <div className="border border-destructive rounded-lg p-3 text-[12px]">
          <div className="font-bold mb-2">Suspendre « {ent.nom} » ? Tous ses utilisateurs perdent immédiatement l'accès (les données sont conservées).</div>
          <input className={`${inputClass} mb-2`} placeholder="Motif affiché au client (ex. facture impayée)" value={motif} onChange={(e) => setMotif(e.target.value)} />
          <div className="flex gap-2">
            <button onClick={() => suspendre(true)} className="px-4 py-2 bg-destructive text-destructive-foreground rounded-lg font-bold border-none cursor-pointer">Confirmer la suspension</button>
            <button onClick={() => setConfirmSusp(false)} className="px-4 py-2 bg-transparent border border-border rounded-lg cursor-pointer">Annuler</button>
          </div>
        </div>
      ) : (
        <button onClick={() => setConfirmSusp(true)} className="px-4 py-2 bg-transparent border border-destructive text-destructive rounded-lg font-bold text-[12px] cursor-pointer">Suspendre cette entreprise…</button>
      )}
    </div>
  );
}

// ───────────────────────── Abonnements ─────────────────────────
function OngletAbonnements() {
  const { rows } = useEntreprises();
  const { plans, recharger } = usePlans();
  const [f, setF] = useState({ id: "", nom: "", prix: "", max: "", actif: true });
  const [message, setMessage] = useState("");
  const demanderMdp = useDemanderMdp();
  const enregistrer = () => demanderMdp("enregistrer le plan d'abonnement", async () => {
    const { error } = await supabase.rpc("backoffice_plan_save" as never, { _id: f.id, _nom: f.nom, _prix: f.prix === "" ? null : Math.round(+f.prix), _max_salaries: f.max === "" ? null : Math.round(+f.max), _actif: f.actif } as never);
    setMessage(error ? `Erreur : ${error.message}` : "Plan enregistré.");
    if (!error) { setF({ id: "", nom: "", prix: "", max: "", actif: true }); void recharger(); }
  });
  const today = aujourdhui();
  const parStatut = (s: string) => (rows ?? []).filter((e) => e.statut_abonnement === s).length;
  const arelancer = (rows ?? []).filter((e) => e.statut_abonnement === "impaye" || (e.statut_abonnement === "actif" && e.echeance && e.echeance < today) || (e.statut_abonnement === "essai" && e.essai_fin && e.essai_fin < today));
  const planNom = (id: string | null) => plans.find((p) => p.id === id)?.nom ?? "—";
  return (
    <div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        {Object.entries(STATUTS).map(([k, v]) => <div key={k} className="bg-card border border-border rounded-lg p-4"><div className="text-muted-foreground text-[11px]">{v}</div><div className="text-2xl font-black">{parStatut(k)}</div></div>)}
      </div>

      <h2 className="text-[13px] font-bold mb-2">À relancer ({arelancer.length})</h2>
      <div className="bg-card border border-border rounded-lg overflow-x-auto mb-6">
        <table className="w-full border-collapse text-xs"><tbody>
          {arelancer.length === 0 && <tr><td className="py-3 px-3 text-muted-foreground">Rien à relancer.</td></tr>}
          {arelancer.map((e) => <tr key={e.id} className="border-b border-border"><td className="py-2 px-3 font-semibold">{e.nom}</td><td className="px-3">{e.proprietaire}</td><td className="px-3">{STATUTS[e.statut_abonnement ?? ""]}</td><td className="px-3">{e.statut_abonnement === "essai" ? `essai fini le ${fjour(e.essai_fin)}` : `échéance ${fjour(e.echeance)}`}</td></tr>)}
        </tbody></table>
      </div>

      <h2 className="text-[13px] font-bold mb-2">Plans</h2>
      <div className="text-muted-foreground text-[11px] mb-2">Les prix et limites sont vos décisions : saisissez-les ici. Ils sont informatifs (aucun blocage automatique selon le plan).</div>
      <div className="bg-card border border-border rounded-lg overflow-x-auto mb-3">
        <table className="w-full border-collapse text-xs">
          <thead><tr className="bg-background text-muted-foreground">{["Code", "Nom", "Prix mensuel", "Salariés max", "Actif", ""].map((h) => <th key={h} className="py-2 px-3 text-left font-semibold border-b border-border">{h}</th>)}</tr></thead>
          <tbody>
            {plans.length === 0 && <tr><td colSpan={6} className="py-3 px-3 text-muted-foreground">Aucun plan. Créez-en un ci-dessous.</td></tr>}
            {plans.map((p) => <tr key={p.id} className="border-b border-border"><td className="py-2 px-3">{p.id}</td><td className="px-3 font-semibold">{p.nom}</td><td className="px-3">{fmtF(p.prix_mensuel)}</td><td className="px-3">{p.max_salaries ?? "illimité"}</td><td className="px-3">{p.actif ? "Oui" : "Non"}</td>
              <td className="px-3"><button onClick={() => setF({ id: p.id, nom: p.nom, prix: p.prix_mensuel?.toString() ?? "", max: p.max_salaries?.toString() ?? "", actif: p.actif })} className="text-primary underline bg-transparent border-none cursor-pointer text-[11px]">Modifier</button></td></tr>)}
          </tbody>
        </table>
      </div>
      <div className="bg-card border border-border rounded-lg p-4 grid grid-cols-2 md:grid-cols-5 gap-3 items-end">
        <Field label="Code (a-z, 0-9)"><input className={inputClass} value={f.id} onChange={(e) => setF({ ...f, id: e.target.value })} placeholder="standard" /></Field>
        <Field label="Nom"><input className={inputClass} value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} /></Field>
        <Field label="Prix mensuel (FCFA)"><input type="number" min="0" className={inputClass} value={f.prix} onChange={(e) => setF({ ...f, prix: e.target.value })} /></Field>
        <Field label="Salariés max"><input type="number" min="1" className={inputClass} value={f.max} onChange={(e) => setF({ ...f, max: e.target.value })} placeholder="illimité" /></Field>
        <label className="flex items-center gap-2 pb-2.5 text-[12px]"><input type="checkbox" checked={f.actif} onChange={(e) => setF({ ...f, actif: e.target.checked })} />Actif</label>
      </div>
      <button disabled={!f.id || !f.nom} onClick={enregistrer} className="mt-3 px-5 py-2.5 bg-primary text-primary-foreground rounded-lg font-bold text-[12px] border-none cursor-pointer disabled:opacity-40">Enregistrer le plan</button>
      {message && <div className="text-primary text-[12px] mt-2">{message}</div>}

      <h2 className="text-[13px] font-bold mt-6 mb-2">Tous les abonnements</h2>
      <div className="bg-card border border-border rounded-lg overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead><tr className="bg-background text-muted-foreground">{["Entreprise", "Plan", "Statut", "Échéance", "Encaissé"].map((h) => <th key={h} className="py-2 px-3 text-left font-semibold border-b border-border">{h}</th>)}</tr></thead>
          <tbody>{(rows ?? []).map((e) => <tr key={e.id} className="border-b border-border"><td className="py-2 px-3 font-semibold">{e.nom}</td><td className="px-3">{planNom(e.plan_id)}</td><td className="px-3">{e.statut_abonnement ? STATUTS[e.statut_abonnement] : "—"}</td><td className="px-3">{fjour(e.echeance)}</td><td className="px-3">{fmtF(e.total_paye)}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

// ───────────────────────── Annonces ─────────────────────────
type Ann = { id: string; titre: string; message: string; niveau: "info" | "important"; debut: string; fin: string | null; active: boolean };

function OngletAnnonces() {
  const [liste, setListe] = useState<Ann[]>([]);
  const vide = { id: "", titre: "", message: "", niveau: "info", debut: aujourdhui(), fin: "", active: true };
  const [f, setF] = useState(vide);
  const [message, setMessage] = useState("");
  const charger = useCallback(async () => {
    const { data } = await supabase.from("annonces" as never).select("*").order("created_at", { ascending: false }).limit(50);
    setListe((data as unknown as Ann[]) ?? []);
  }, []);
  useEffect(() => { void charger(); }, [charger]);
  const demanderMdp = useDemanderMdp();
  const enregistrer = (a: typeof vide) => demanderMdp("enregistrer l'annonce", async () => {
    const { error } = await supabase.rpc("backoffice_annonce_save" as never, { _id: a.id || null, _titre: a.titre, _message: a.message, _niveau: a.niveau, _debut: a.debut || null, _fin: a.fin || null, _active: a.active } as never);
    setMessage(error ? `Erreur : ${error.message}` : "Annonce enregistrée.");
    if (!error) { setF(vide); void charger(); }
  });
  return (
    <div>
      <div className="bg-card border border-border rounded-lg p-4 grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
        <Field label="Titre"><input className={inputClass} value={f.titre} onChange={(e) => setF({ ...f, titre: e.target.value })} placeholder="Nouveaux taux au 1er janvier" /></Field>
        <Field label="Niveau"><select className={inputClass} value={f.niveau} onChange={(e) => setF({ ...f, niveau: e.target.value })}><option value="info">Information</option><option value="important">Important</option></select></Field>
        <div className="md:col-span-2"><Field label="Message"><textarea className={`${inputClass} min-h-[70px]`} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></Field></div>
        <Field label="Début"><input type="date" className={inputClass} value={f.debut} onChange={(e) => setF({ ...f, debut: e.target.value })} /></Field>
        <Field label="Fin (facultatif)"><input type="date" className={inputClass} value={f.fin} onChange={(e) => setF({ ...f, fin: e.target.value })} /></Field>
        <label className="flex items-center gap-2 text-[12px]"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />Active (visible par tous les clients)</label>
      </div>
      <button disabled={!f.titre.trim()} onClick={() => enregistrer(f)} className="px-5 py-2.5 bg-primary text-primary-foreground rounded-lg font-bold text-[12px] border-none cursor-pointer disabled:opacity-40">{f.id ? "Mettre à jour l'annonce" : "Publier l'annonce"}</button>
      {f.id && <button onClick={() => setF(vide)} className="ml-2 px-4 py-2.5 bg-transparent border border-border rounded-lg text-[12px] cursor-pointer">Annuler la modification</button>}
      {message && <div className="text-primary text-[12px] mt-2">{message}</div>}
      <div className="bg-card border border-border rounded-lg overflow-x-auto mt-5">
        <table className="w-full border-collapse text-xs">
          <thead><tr className="bg-background text-muted-foreground">{["Titre", "Niveau", "Période", "État", ""].map((h) => <th key={h} className="py-2 px-3 text-left font-semibold border-b border-border">{h}</th>)}</tr></thead>
          <tbody>
            {liste.length === 0 && <tr><td colSpan={5} className="py-3 px-3 text-muted-foreground">Aucune annonce.</td></tr>}
            {liste.map((a) => <tr key={a.id} className="border-b border-border"><td className="py-2 px-3 font-semibold">{a.titre}</td><td className="px-3">{a.niveau === "important" ? "Important" : "Info"}</td><td className="px-3 whitespace-nowrap">{fjour(a.debut)} → {a.fin ? fjour(a.fin) : "sans fin"}</td><td className="px-3">{a.active ? "Active" : "Désactivée"}</td>
              <td className="px-3 whitespace-nowrap">
                <button onClick={() => setF({ id: a.id, titre: a.titre, message: a.message, niveau: a.niveau, debut: a.debut, fin: a.fin ?? "", active: a.active })} className="text-primary underline bg-transparent border-none cursor-pointer text-[11px] mr-3">Modifier</button>
                <button onClick={() => enregistrer({ id: a.id, titre: a.titre, message: a.message, niveau: a.niveau, debut: a.debut, fin: a.fin ?? "", active: !a.active })} className="text-primary underline bg-transparent border-none cursor-pointer text-[11px]">{a.active ? "Désactiver" : "Réactiver"}</button>
              </td></tr>)}
          </tbody>
        </table>
      </div>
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

  const demanderMdp = useDemanderMdp();
  const appliquer = async () => {
    if (!aConfirmer) return;
    const cible = aConfirmer;
    await demanderMdp(cible.actif ? "donner les droits d'administrateur plateforme" : "retirer les droits d'administrateur plateforme", async () => {
      const { error } = await supabase.rpc("backoffice_set_admin" as never, { _email: cible.email, _actif: cible.actif } as never);
      setMessage(error ? `Erreur : ${error.message}` : cible.actif ? `${cible.email} est maintenant administrateur plateforme.` : `${cible.email} n'est plus administrateur plateforme.`);
      setAConfirmer(null);
      void rechercher(q);
    });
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
const ACTIONS: Record<string, string> = { taux_publies: "Taux publiés", admin_ajoute: "Administrateur ajouté", admin_retire: "Administrateur retiré", entreprise_suspendue: "Entreprise suspendue", entreprise_reactivee: "Entreprise réactivée", plan_enregistre: "Plan enregistré", abonnement_modifie: "Abonnement modifié", paiement_enregistre: "Paiement enregistré", annonce_enregistree: "Annonce enregistrée" };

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
