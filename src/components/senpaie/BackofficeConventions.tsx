import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_CONVENTIONS } from "@/lib/constants";
import type { Convention, ConventionCategory } from "@/lib/payroll";
import { planSynchronisation, validerCatalogue, lignesModele, conventionsDepuisLignes, fusionnerImport } from "@/lib/conventionsOfficielles";
import { lireFeuille, telechargerXlsx } from "@/lib/xlsxIO";
import { inputClass } from "@/components/senpaie/Modal";
import { useDemanderMdp } from "@/components/senpaie/ConfirmerMotDePasse";

const uid = () => Math.random().toString(36).slice(2, 10);
const avecIds = (cs: Convention[]): Convention[] => cs.map((c) => ({ ...c, id: c.id || uid(), categories: c.categories.map((k) => ({ ...k, id: k.id || uid() })) }));
const STATUTS = ["employés", "ouvriers", "agents de maîtrise", "cadres", "cadres supérieurs", "personnel navigant"];
const fdate = (d?: string | null) => (d ? new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "—");

/** Backoffice : catalogue officiel des conventions collectives. Publié ici, suivi par les entreprises qui le choisissent. */
export function OngletConventions() {
  const demanderMdp = useDemanderMdp();
  const [brouillon, setBrouillon] = useState<Convention[]>([]);
  const [publie, setPublie] = useState<Convention[]>([]);
  const [reference, setReference] = useState("");
  const [dateEffet, setDateEffet] = useState("");
  const [majLe, setMajLe] = useState<string | null>(null);
  const [sel, setSel] = useState(0);
  const [recherche, setRecherche] = useState("");
  const [apercu, setApercu] = useState<{ entreprises: number; suivent_conventions_officielles: number } | null>(null);
  const [message, setMessage] = useState("");
  const [aConfirmer, setAConfirmer] = useState<string[] | null>(null);
  const [nomNouveau, setNomNouveau] = useState("");
  const [supprConv, setSupprConv] = useState(false);

  const charger = useCallback(async () => {
    const { data } = await supabase.from("conventions_officielles" as never).select("data, reference, date_effet, updated_at").maybeSingle();
    const d = data as { data?: Convention[]; reference?: string; date_effet?: string | null; updated_at?: string } | null;
    const liste = avecIds(Array.isArray(d?.data) ? d!.data! : []);
    setPublie(liste);
    setBrouillon(JSON.parse(JSON.stringify(liste)));
    setReference(d?.reference ?? "");
    setDateEffet(d?.date_effet ?? "");
    setMajLe(d?.updated_at ?? null);
    const { data: ap } = await supabase.rpc("backoffice_apercu_conventions" as never);
    if (ap) setApercu(ap as unknown as { entreprises: number; suivent_conventions_officielles: number });
  }, []);
  useEffect(() => { void charger(); }, [charger]);

  const importer = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setMessage("");
    try {
      const lignes = await lireFeuille(f);
      if (!lignes.length) { setMessage("Le fichier est vide. Utilisez le modèle à télécharger."); return; }
      const res = conventionsDepuisLignes(lignes);
      if (res.erreurs.length) { setMessage(`Import refusé, ${res.erreurs.length} erreur(s) dans le fichier : ${res.erreurs.slice(0, 4).join(" · ")}${res.erreurs.length > 4 ? " …" : ""}`); return; }
      if (!res.conventions.length) { setMessage("Aucune convention reconnue : vérifiez les en-têtes de colonnes (voir le modèle)."); return; }
      setBrouillon((b) => avecIds(fusionnerImport(b, res.conventions)));
      setSel(0);
      setMessage(`Import réussi : ${res.conventions.length} convention(s), ${res.nbCategories} catégorie(s) ajoutées au brouillon. Vérifiez-les, saisissez la référence puis publiez.`);
    } catch (err) { setMessage((err as Error).message || "Fichier illisible."); }
  };

  const cc = brouillon[sel];
  const majConv = (patch: Partial<Convention>) => setBrouillon((b) => b.map((c, i) => (i === sel ? { ...c, ...patch } : c)));
  const majCat = (id: string, patch: Partial<ConventionCategory>) => majConv({ categories: cc.categories.map((k) => (k.id === id ? { ...k, ...patch } : k)) });

  const plan = useMemo(() => planSynchronisation(publie, brouillon), [publie, brouillon]);
  const supprimees = useMemo(() => {
    const nouv = new Set(brouillon.map((c) => c.nom.toUpperCase().replace(/[\s_]+/g, " ").trim()));
    return publie.filter((c) => !nouv.has(c.nom.toUpperCase().replace(/[\s_]+/g, " ").trim())).map((c) => c.nom);
  }, [publie, brouillon]);
  const modifie = JSON.stringify(brouillon.map(({ id: _i, categories, ...r }) => ({ ...r, categories: categories.map(({ id: _k, ...k }) => k) }))) !==
    JSON.stringify(publie.map(({ id: _i, categories, ...r }) => ({ ...r, categories: categories.map(({ id: _k, ...k }) => k) })));

  const demander = () => {
    setMessage("");
    const erreurs = validerCatalogue(brouillon);
    if (erreurs.length) { setMessage("À corriger avant de publier : " + erreurs.slice(0, 3).join(" · ")); return; }
    if (!reference.trim()) { setMessage("Indiquez le texte de référence (barème, arrêté ou avenant) avant de publier."); return; }
    if (!modifie && reference === "") { setMessage("Aucun changement à publier."); return; }
    const lignes: string[] = [];
    if (plan.conventionsAjouter.length) lignes.push(`${plan.conventionsAjouter.length} convention(s) ajoutée(s) : ${plan.conventionsAjouter.map((c) => c.nom.replace(/_/g, " ")).join(", ")}`);
    if (plan.categoriesAjouter.length) lignes.push(`${plan.categoriesAjouter.length} catégorie(s) ajoutée(s)`);
    if (plan.categoriesMaj.length) lignes.push(`${plan.categoriesMaj.length} catégorie(s) modifiée(s) (minimum, libellé ou statut)`);
    if (plan.conventionsMaj.length) lignes.push(`${plan.conventionsMaj.length} convention(s) dont les informations générales changent`);
    if (supprimees.length) lignes.push(`${supprimees.length} convention(s) retirée(s) du catalogue (${supprimees.join(", ")}) : les entreprises la gardent, rien n'est supprimé chez elles`);
    setAConfirmer(lignes.length ? lignes : ["Aucune convention modifiée : seules la référence ou la date d'effet changent."]);
  };

  const publier = () => demanderMdp("publier le catalogue des conventions", async () => {
    const propre = brouillon.map((c) => ({ ...c, nom: c.nom.trim(), categories: c.categories.map((k) => ({ ...k, salaireMinima: +k.salaireMinima })) }));
    const { error } = await supabase.from("conventions_officielles" as never).upsert([{ id: 1, data: propre, reference, date_effet: dateEffet || null }] as never);
    setAConfirmer(null);
    setMessage(error ? `Erreur : ${error.message}` : "Catalogue publié. Les entreprises qui le suivent l'appliquent à leur prochaine ouverture des conventions.");
    if (!error) void charger();
  });

  const filtrees = brouillon.map((c, i) => ({ c, i })).filter(({ c }) => `${c.nom} ${c.secteur}`.toLowerCase().includes(recherche.toLowerCase()));

  return (
    <div>
      <div className="grid grid-cols-3 gap-3 mb-5">
        <div className="bg-card border border-border rounded-lg p-4"><div className="text-muted-foreground text-[11px]">Conventions au catalogue</div><div className="text-2xl font-black">{publie.length}</div></div>
        <div className="bg-card border border-border rounded-lg p-4"><div className="text-muted-foreground text-[11px]">Entreprises qui le suivent</div><div className="text-2xl font-black">{apercu ? `${apercu.suivent_conventions_officielles} / ${apercu.entreprises}` : "—"}</div></div>
        <div className="bg-card border border-border rounded-lg p-4"><div className="text-muted-foreground text-[11px]">Dernière publication</div><div className="text-sm font-bold mt-1">{fdate(majLe)}</div></div>
      </div>

      <div className="bg-card border border-border rounded-lg p-4 mb-5 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[220px]">
          <div className="text-[13px] font-bold">📥 Importer un barème</div>
          <div className="text-muted-foreground text-[11px]">Fichier Excel (.xlsx) ou CSV, une ligne par catégorie. Les conventions déjà présentes voient leurs catégories remplacées par celles du fichier ; rien n'est publié avant votre confirmation.</div>
        </div>
        <button onClick={() => void telechargerXlsx("modele-bareme-conventions.xlsx", "Barème", lignesModele(brouillon), 16)} className="px-4 py-2 bg-transparent border border-primary text-primary rounded-lg text-[12px] font-bold cursor-pointer">⬇ Télécharger le modèle</button>
        <label className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-[12px] font-bold cursor-pointer">
          ⬆ Importer un fichier
          <input type="file" accept=".xlsx,.csv" className="hidden" onChange={importer} />
        </label>
      </div>
      {message && brouillon.length === 0 && <div className="mb-4 text-[12px]">{message}</div>}

      {publie.length === 0 && brouillon.length === 0 && (
        <div className="bg-card border border-border rounded-lg p-5 mb-5 text-[12px]">
          <div className="font-bold mb-1">Aucun catalogue publié pour l'instant.</div>
          <div className="text-muted-foreground mb-3">Pré-remplissez-le avec les {DEFAULT_CONVENTIONS.length} barèmes de l'application (barèmes du Ministère du Travail au 1er juillet 2023), vérifiez-les, puis publiez.</div>
          <button onClick={() => { setBrouillon(avecIds(JSON.parse(JSON.stringify(DEFAULT_CONVENTIONS)))); setSel(0); }} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg font-bold text-[12px] border-none cursor-pointer">Pré-remplir avec les barèmes 2023</button>
        </div>
      )}

      {brouillon.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-4 mb-5">
          <div className="bg-card border border-border rounded-lg overflow-hidden">
            <div className="p-2 border-b border-border"><input className={inputClass} placeholder="Chercher une convention" value={recherche} onChange={(e) => setRecherche(e.target.value)} /></div>
            <div className="max-h-[420px] overflow-y-auto">
              {filtrees.map(({ c, i }) => (
                <div key={c.id} onClick={() => { setSel(i); setSupprConv(false); }} className={`px-3 py-2 cursor-pointer border-b border-border ${i === sel ? "bg-primary/10 border-l-[3px] border-l-primary" : "hover:bg-secondary"}`}>
                  <div className="font-bold text-[12px]">{c.nom.replace(/_/g, " ")}</div>
                  <div className="text-muted-foreground text-[10px]">{c.categories.length} catégorie{c.categories.length > 1 ? "s" : ""}</div>
                </div>
              ))}
            </div>
            <div className="p-2 border-t border-border flex gap-1">
              <input className={inputClass} placeholder="Nouvelle convention" value={nomNouveau} onChange={(e) => setNomNouveau(e.target.value)} />
              <button onClick={() => { if (!nomNouveau.trim()) return; setBrouillon((b) => [...b, { id: uid(), nom: nomNouveau.trim().toUpperCase(), secteur: "", dateSignature: "", description: "", categories: [] }]); setSel(brouillon.length); setNomNouveau(""); }}
                className="px-3 bg-primary text-primary-foreground rounded-lg font-bold border-none cursor-pointer">+</button>
            </div>
          </div>

          {cc && (
            <div className="bg-card border border-border rounded-lg p-4 min-w-0">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                <label className="text-[10px] text-muted-foreground">NOM<input className={inputClass} value={cc.nom} onChange={(e) => majConv({ nom: e.target.value })} /></label>
                <label className="text-[10px] text-muted-foreground">SECTEUR<input className={inputClass} value={cc.secteur} onChange={(e) => majConv({ secteur: e.target.value })} /></label>
                <label className="text-[10px] text-muted-foreground">DATE DE SIGNATURE<input type="date" className={inputClass} value={cc.dateSignature || ""} onChange={(e) => majConv({ dateSignature: e.target.value })} /></label>
                <label className="text-[10px] text-muted-foreground">DESCRIPTION<input className={inputClass} value={cc.description} onChange={(e) => majConv({ description: e.target.value })} /></label>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[12px] min-w-[560px]">
                  <thead><tr className="text-left text-muted-foreground text-[10px]"><th className="p-1">CODE</th><th className="p-1">LIBELLÉ</th><th className="p-1">STATUT</th><th className="p-1">MINIMUM (FCFA)</th><th /></tr></thead>
                  <tbody>
                    {cc.categories.map((k) => (
                      <tr key={k.id} className="border-t border-border">
                        <td className="p-1"><input className={inputClass} value={k.code} onChange={(e) => majCat(k.id, { code: e.target.value })} /></td>
                        <td className="p-1"><input className={inputClass} value={k.libelle} onChange={(e) => majCat(k.id, { libelle: e.target.value })} /></td>
                        <td className="p-1"><input className={inputClass} list="statuts-cc" value={k.statut} onChange={(e) => majCat(k.id, { statut: e.target.value })} /></td>
                        <td className="p-1"><input type="number" min={0} className={inputClass} value={k.salaireMinima} onChange={(e) => majCat(k.id, { salaireMinima: +e.target.value })} /></td>
                        <td className="p-1"><button title="Retirer cette catégorie" onClick={() => majConv({ categories: cc.categories.filter((x) => x.id !== k.id) })} className="bg-transparent border-none text-destructive cursor-pointer">🗑</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <datalist id="statuts-cc">{STATUTS.map((s) => <option key={s} value={s} />)}</datalist>
              </div>
              <div className="flex flex-wrap gap-3 mt-3 items-center">
                <button onClick={() => majConv({ categories: [...cc.categories, { id: uid(), code: "", libelle: "", statut: "employés", salaireMinima: 0 }] })} className="px-3 py-1.5 bg-transparent border border-primary text-primary rounded-lg text-[11px] font-bold cursor-pointer">+ Catégorie</button>
                {!supprConv
                  ? <button onClick={() => setSupprConv(true)} className="px-3 py-1.5 bg-transparent border border-destructive text-destructive rounded-lg text-[11px] font-bold cursor-pointer">Retirer cette convention du catalogue</button>
                  : <span className="text-[11px]">Retirer « {cc.nom} » du catalogue ? Les entreprises la conservent.{" "}
                      <button onClick={() => { setBrouillon((b) => b.filter((_, i) => i !== sel)); setSel(0); setSupprConv(false); }} className="text-destructive font-bold bg-transparent border-none cursor-pointer underline">Oui, retirer</button>{" "}
                      <button onClick={() => setSupprConv(false)} className="bg-transparent border-none cursor-pointer underline">Annuler</button></span>}
              </div>
            </div>
          )}
        </div>
      )}

      {brouillon.length > 0 && (
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px] gap-3 mb-3">
            <label className="text-[10px] text-muted-foreground">TEXTE DE RÉFÉRENCE (OBLIGATOIRE : BARÈME, ARRÊTÉ, AVENANT, DATE)<input className={inputClass} placeholder="Ex. Barèmes du Ministère du Travail au 1er juillet 2023" value={reference} onChange={(e) => setReference(e.target.value)} /></label>
            <label className="text-[10px] text-muted-foreground">DATE D'EFFET<input type="date" className={inputClass} value={dateEffet} onChange={(e) => setDateEffet(e.target.value)} /></label>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button onClick={demander} disabled={!modifie && reference === ""} className="px-5 py-2.5 bg-primary text-primary-foreground rounded-lg font-bold text-[13px] border-none cursor-pointer disabled:opacity-50">📘 Publier le catalogue</button>
            {modifie && <button onClick={() => { setBrouillon(JSON.parse(JSON.stringify(publie))); setMessage("Modifications annulées."); }} className="px-4 py-2 bg-transparent border border-border text-muted-foreground rounded-lg text-[12px] cursor-pointer">Annuler les modifications</button>}
            {modifie && <span className="text-[11px] text-yellow-500">Modifications non publiées</span>}
          </div>
          {message && <div className="mt-3 text-[12px]">{message}</div>}
        </div>
      )}

      {aConfirmer && (
        <div className="mt-4 bg-card border border-primary rounded-lg p-4 text-[12px]">
          <div className="font-bold mb-2">Confirmer la publication ? Elle touche les {apercu?.suivent_conventions_officielles ?? 0} entreprise(s) qui suivent le catalogue.</div>
          <ul className="list-disc pl-5 mb-3 space-y-1">{aConfirmer.map((l) => <li key={l}>{l}</li>)}</ul>
          <button onClick={publier} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg font-bold border-none cursor-pointer mr-2">Oui, publier</button>
          <button onClick={() => setAConfirmer(null)} className="px-4 py-2 bg-transparent border border-border rounded-lg cursor-pointer">Annuler</button>
        </div>
      )}
    </div>
  );
}
