import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { fmt, calculerPaie, type Employee, type Entreprise, type PayrollParams, type PayrollResult } from "@/lib/payroll";
import { completerPaie } from "@/lib/dads";
import { ligneDepuisPaie, normaliserLigne, trierLignes, MOIS_FR, type LigneLivre } from "@/lib/livrePaie";

const BulletinModal = lazy(() => import("@/components/senpaie/BulletinModal").then((m) => ({ default: m.BulletinModal })));

interface Props {
  entrepriseId: string | null; entrepriseNom: string; employees: Employee[]; canImport: boolean;
  params: PayrollParams; entreprise: Entreprise; templateId: string;
}
type Row = { mois: number; annee: number; matricule: string; data: Json; origine: string; statut_envoi: string | null };
const STATUT_ENVOI: Record<string, string> = { envoye: "✅ Envoyé", en_attente: "⏳ À envoyer", echec: "❌ Échec", sans_email: "— sans e-mail", archive: "" };

const cle = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim();

export default function HistoriquePage({ entrepriseId, entrepriseNom, employees, canImport, params, entreprise, templateId }: Props) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [salarie, setSalarie] = useState("tous");
  const [annee, setAnnee] = useState<number | null>(null);
  const [ouvert, setOuvert] = useState<Row | null>(null);
  const [envoiEn, setEnvoiEn] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    if (!entrepriseId) return;
    setLoading(true);
    const all: Row[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from("bulletins_mois").select("mois, annee, matricule, data, origine, statut_envoi")
        .eq("entreprise_id", entrepriseId).order("annee").order("mois").range(from, from + 999);
      if (error || !data) break;
      all.push(...(data as Row[]));
      if (data.length < 1000) break;
    }
    setRows(all);
    setLoading(false);
  }, [entrepriseId]);
  useEffect(() => { load(); }, [load]);

  // Bulletins importés : repris tels quels. Mois clôturés : convertis depuis le calcul figé à la clôture.
  const lignesRows = useMemo<{ l: LigneLivre; r: Row }[]>(() => {
    const matPaie = new Map<string, string>();
    rows.filter((r) => r.origine === "import").forEach((r) => matPaie.set(r.matricule, String((r.data as Record<string, unknown>).matricule ?? r.matricule)));
    const paires = rows.map((r) => {
      if (r.origine === "import") return { l: normaliserLigne(r.data as Record<string, unknown>), r };
      const e = employees.find((x) => x.matricule === r.matricule);
      return { l: ligneDepuisPaie(r.data as unknown as PayrollResult, { annee: r.annee, mois: r.mois + 1, matricule: matPaie.get(r.matricule) ?? r.matricule, prenom: e?.prenom ?? "", nom: e?.nom ?? r.matricule }), r };
    });
    // Même ordre que trierLignes, en gardant le lien avec la ligne de base
    const ordre = new Map(trierLignes(paires.map((x) => x.l)).map((l, i) => [l, i]));
    return paires.sort((a, b) => (ordre.get(a.l) ?? 0) - (ordre.get(b.l) ?? 0));
  }, [rows, employees]);
  const lignes = useMemo(() => lignesRows.map((x) => x.l), [lignesRows]);
  const rowDe = useMemo(() => new Map(lignesRows.map((x) => [x.l, x.r])), [lignesRows]);

  const annees = useMemo(() => [...new Set(lignes.map((l) => l.annee))].sort((a, b) => b - a), [lignes]);
  const anneeChoisie = annee ?? annees[0] ?? new Date().getFullYear();
  const salaries = useMemo(() => [...new Map(lignes.map((l) => [l.matricule, `${l.prenom} ${l.nom}`])).entries()], [lignes]);
  const visibles = lignes.filter((l) => l.annee === anneeChoisie && (salarie === "tous" || l.matricule === salarie));

  const importer = async (file: File) => {
    if (!entrepriseId) return;
    setBusy(true); setMsg("");
    try {
      const { lireLivreDePaie } = await import("@/lib/livrePaieImport");
      const lus = await lireLivreDePaie(await file.arrayBuffer());
      const parNom = new Map(employees.map((e) => [cle(`${e.prenom} ${e.nom}`), e]));
      const inconnus = new Set<string>();
      const payload = lus.flatMap((l) => {
        const e = parNom.get(cle(`${l.prenom} ${l.nom}`)) ?? employees.find((x) => x.matricule === l.matricule);
        if (!e) { inconnus.add(`${l.prenom} ${l.nom}`); return []; }
        return [{ entreprise_id: entrepriseId, mois: l.mois - 1, annee: l.annee, matricule: e.matricule, nom_complet: `${e.prenom} ${e.nom}`, email: null, brut: l.brut, net: l.net, data: l as unknown as NonNullable<Json>, statut_envoi: "archive", origine: "import" }];
      });
      for (let i = 0; i < payload.length; i += 200) {
        const { error } = await supabase.from("bulletins_mois").upsert(payload.slice(i, i + 200), { onConflict: "entreprise_id,mois,annee,matricule", ignoreDuplicates: true });
        if (error) throw new Error(error.message);
      }
      setMsg(`${payload.length} bulletins lus et enregistrés (les mois déjà présents sont conservés).${inconnus.size ? ` Salariés introuvables, ignorés : ${[...inconnus].join(", ")}.` : ""}`);
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Import impossible.");
    }
    setBusy(false);
  };

  const telecharger = async (type: "complet" | "sage") => {
    setBusy(true);
    const m = await import("@/lib/livrePaieExport");
    if (type === "complet") await m.exporterClasseurComplet(lignes, entrepriseNom, anneeChoisie);
    else await m.exporterJournalSageAnnee(lignes, entrepriseNom, anneeChoisie);
    setBusy(false);
  };

  const envoyer = async (r: Row) => {
    if (!entrepriseId) return;
    const e = employees.find((x) => x.matricule === r.matricule);
    if (!e?.email?.trim()) { setMsg(`⚠️ ${e ? `${e.prenom} ${e.nom}` : r.matricule} n'a pas d'adresse e-mail sur sa fiche.`); return; }
    const k = `${r.matricule}-${r.annee}-${r.mois}`;
    setEnvoiEn(k); setMsg("");
    const { data, error } = await supabase.functions.invoke("envoyer-bulletins", { body: { entrepriseId, mois: r.mois, annee: r.annee, matricule: r.matricule, renvoyer: true } });
    if (error) setMsg("❌ Envoi impossible : la fonction d'envoi ne répond pas.");
    else if (data?.code === "non_configure") setMsg("⚠️ " + data.message);
    else if (data?.error) setMsg("❌ " + data.error);
    else setMsg(data?.envoyes ? `✅ Avis envoyé à ${e.email}.` : "❌ L'envoi a échoué (voir le statut du bulletin).");
    await load();
    setEnvoiEn(null);
  };

  const total = (f: (l: LigneLivre) => number) => visibles.reduce((a, l) => a + f(l), 0);

  return (
    <div className="page-enter space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Historique des bulletins</h2>
          <p className="text-[12px] text-muted-foreground">Chaque bulletin garde les montants de son époque, même après une hausse de barème.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canImport && <>
            <input ref={fileRef} type="file" accept=".xlsx,.xls" className="hidden" aria-label="Fichier du livre de paie"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) importer(f); e.target.value = ""; }} />
            <Button variant="outline" disabled={busy} onClick={() => fileRef.current?.click()}>Importer un livre de paie (Excel)</Button>
          </>}
          <Button disabled={busy || !lignes.length} onClick={() => telecharger("complet")}>Classeur SYSCOHADA complet</Button>
          <Button variant="secondary" disabled={busy || !visibles.length} onClick={() => telecharger("sage")}>Journal Sage {anneeChoisie}</Button>
        </div>
      </div>
      {msg && <p role="status" className="text-[12px] border border-border rounded-lg p-2">{msg}</p>}
      <div className="flex flex-wrap gap-2 text-[12px]">
        <select aria-label="Année" className="bg-background border border-border rounded-lg p-2" value={anneeChoisie} onChange={(e) => setAnnee(Number(e.target.value))}>
          {annees.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <select aria-label="Salarié" className="bg-background border border-border rounded-lg p-2" value={salarie} onChange={(e) => setSalarie(e.target.value)}>
          <option value="tous">Tous les salariés</option>
          {salaries.map(([m, n]) => <option key={m} value={m}>{n} ({m})</option>)}
        </select>
        <span className="self-center text-muted-foreground">{lignes.length} bulletins enregistrés, {annees.length ? `${annees[annees.length - 1]} à ${annees[0]}` : "aucun"}</span>
      </div>
      {loading ? <p className="text-[12px] text-muted-foreground">Chargement…</p> : !visibles.length ? (
        <p className="text-[12px] text-muted-foreground">Aucun bulletin pour cette sélection. Importez votre livre de paie ou clôturez un mois.</p>
      ) : (
        <div className="overflow-x-auto page-section">
          <table className="w-full text-[12px] font-mono">
            <thead><tr className="text-left text-muted-foreground border-b border-border">
              {["Mois", "Salarié", "Base", "Sursalaire", "Prime anc.", "Brut", "IPRES sal.", "TRIMF", "Transport", "Net à payer", "Charges pat.", "Origine", "Envoi", "Actions"].map((h) => <th key={h} className="p-2 whitespace-nowrap">{h}</th>)}
            </tr></thead>
            <tbody>
              {visibles.map((l) => (
                <tr key={`${l.matricule}-${l.annee}-${l.mois}`} className="border-b border-border/50">
                  <td className="p-2 capitalize">{MOIS_FR[l.mois - 1]}</td>
                  <td className="p-2 whitespace-nowrap">{l.prenom} {l.nom}</td>
                  <td className="p-2 text-right">{fmt(l.base)}</td><td className="p-2 text-right">{fmt(l.sursalaire)}</td>
                  <td className="p-2 text-right">{fmt(l.prime)}</td><td className="p-2 text-right font-bold">{fmt(l.brut)}</td>
                  <td className="p-2 text-right">{fmt(l.ipresRgSal)}</td><td className="p-2 text-right">{fmt(l.trimf)}</td>
                  <td className="p-2 text-right">{fmt(l.transport)}</td><td className="p-2 text-right font-bold text-primary">{fmt(l.net)}</td>
                  <td className="p-2 text-right">{fmt(l.chargesPat)}</td>
                  <td className="p-2">{l.source === "G-SENPAIE" ? "Clôture" : "Historique"}</td>
                  {(() => {
                    const r = rowDe.get(l);
                    const figee = !!r && r.origine !== "import";
                    const k = r ? `${r.matricule}-${r.annee}-${r.mois}` : "";
                    return <>
                      <td className="p-2 whitespace-nowrap">{figee ? (STATUT_ENVOI[r!.statut_envoi ?? ""] ?? "") : ""}</td>
                      <td className="p-2 whitespace-nowrap">
                        {figee ? <div className="flex gap-1">
                          <Button size="sm" variant="outline" onClick={() => setOuvert(r!)} title="Afficher le bulletin, le télécharger en PDF ou CSV">👁 Voir / PDF</Button>
                          {canImport && <Button size="sm" variant="outline" disabled={envoiEn === k} onClick={() => envoyer(r!)} title="Envoyer l'avis de disponibilité par e-mail au salarié">{envoiEn === k ? "Envoi…" : "✉ Envoyer"}</Button>}
                        </div> : <span className="text-muted-foreground" title="Bulletin importé : seules les lignes du livre de paie sont conservées">—</span>}
                      </td>
                    </>;
                  })()}
                </tr>
              ))}
              <tr className="font-bold"><td className="p-2" colSpan={2}>Total {anneeChoisie}</td>
                <td className="p-2 text-right">{fmt(total((l) => l.base))}</td><td className="p-2 text-right">{fmt(total((l) => l.sursalaire))}</td>
                <td className="p-2 text-right">{fmt(total((l) => l.prime))}</td><td className="p-2 text-right">{fmt(total((l) => l.brut))}</td>
                <td className="p-2 text-right">{fmt(total((l) => l.ipresRgSal))}</td><td className="p-2 text-right">{fmt(total((l) => l.trimf))}</td>
                <td className="p-2 text-right">{fmt(total((l) => l.transport))}</td><td className="p-2 text-right">{fmt(total((l) => l.net))}</td>
                <td className="p-2 text-right">{fmt(total((l) => l.chargesPat))}</td><td /><td /><td />
              </tr>
            </tbody>
          </table>
        </div>
      )}
      {ouvert && (() => {
        const emp = employees.find((x) => x.matricule === ouvert.matricule);
        if (!emp) return null;
        return (
          <Suspense fallback={null}>
            <BulletinModal emp={emp} params={params} entreprise={entreprise} templateId={templateId}
              fige={{ mois: ouvert.mois, annee: ouvert.annee, paie: completerPaie(ouvert.data as unknown as Partial<PayrollResult>, calculerPaie({ ...emp, salaireBase: 0, sursalaire: 0 }, params, new Date(ouvert.annee, ouvert.mois + 1, 0))) }}
              onClose={() => setOuvert(null)} />
          </Suspense>
        );
      })()}
    </div>
  );
}
