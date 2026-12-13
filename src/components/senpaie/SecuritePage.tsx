import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Field, inputClass } from "./Modal";
import { confirmer } from "@/lib/dialog";

interface Enrolement { factorId: string; qr: string; secret: string }

/** Activation et désactivation de la double authentification (application d'authentification, TOTP). */
export function SecuritePage() {
  const [factorId, setFactorId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [enrol, setEnrol] = useState<Enrolement | null>(null);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; texte: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const charger = useCallback(async () => {
    const { data } = await supabase.auth.mfa.listFactors();
    setFactorId(data?.totp?.[0]?.id ?? null);
    setLoading(false);
  }, []);
  useEffect(() => { void charger(); }, [charger]);

  const demarrer = async () => {
    setBusy(true); setMsg(null);
    // Un enrôlement abandonné (non vérifié) bloquerait un nouveau : on le retire d'abord.
    const { data: f } = await supabase.auth.mfa.listFactors();
    for (const x of (f?.all ?? []).filter((y) => y.factor_type === "totp" && y.status === "unverified")) await supabase.auth.mfa.unenroll({ factorId: x.id });
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "G-SenPaie" });
    setBusy(false);
    if (error || !data) { setMsg({ ok: false, texte: "Impossible de démarrer l'activation : " + (error?.message ?? "erreur inconnue") }); return; }
    setEnrol({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  };

  const activer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrol) return;
    setBusy(true); setMsg(null);
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: enrol.factorId, code: code.replace(/\s/g, "") });
    setBusy(false);
    if (error) { setMsg({ ok: false, texte: "Code incorrect. Vérifiez l'heure de votre téléphone et réessayez." }); return; }
    setEnrol(null); setCode("");
    setMsg({ ok: true, texte: "Double authentification activée. Le code sera demandé à chaque connexion." });
    await charger();
  };

  const desactiver = async () => {
    if (!factorId) return;
    if (!(await confirmer("Désactiver la double authentification ? Votre compte ne sera plus protégé que par le mot de passe.", { confirmer: "Désactiver" }))) return;
    setBusy(true);
    const { error } = await supabase.auth.mfa.unenroll({ factorId });
    setBusy(false);
    setMsg(error ? { ok: false, texte: "Désactivation impossible : " + error.message } : { ok: true, texte: "Double authentification désactivée." });
    await charger();
  };

  return (
    <div className="page-enter max-w-xl">
      <h1 className="text-foreground text-xl font-extrabold mb-1">Sécurité du compte</h1>
      <div className="text-muted-foreground text-[11px] mb-5">Les bulletins de paie contiennent des données sensibles : activez la double authentification.</div>
      {loading ? <div className="text-muted-foreground text-[12px]">Chargement…</div> : (
        <div className="bg-card border border-border rounded-lg p-5">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div>
              <div className="text-foreground font-bold text-[13px]">Double authentification (TOTP)</div>
              <div className="text-[12px] text-muted-foreground">{factorId ? "Activée" : "Désactivée"}</div>
            </div>
            {factorId
              ? <button disabled={busy} onClick={() => void desactiver()} className="px-3 py-2 bg-transparent border border-destructive text-destructive rounded-lg text-[12px] font-bold cursor-pointer">Désactiver</button>
              : !enrol && <button disabled={busy} onClick={() => void demarrer()} className="px-3 py-2 bg-primary text-primary-foreground rounded-lg text-[12px] font-bold border-none cursor-pointer">Activer</button>}
          </div>
          {enrol && (
            <form onSubmit={activer} className="border-t border-border pt-4">
              <p className="text-[12px] text-muted-foreground mb-3">1. Scannez ce QR code avec Google Authenticator, Microsoft Authenticator ou Authy. 2. Saisissez le code à 6 chiffres affiché.</p>
              <img src={enrol.qr} alt="QR code de double authentification" className="w-40 h-40 bg-white p-2 rounded-lg mb-2" />
              <div className="text-[11px] text-muted-foreground mb-3 break-all">Saisie manuelle : <code>{enrol.secret}</code></div>
              <Field label="Code à 6 chiffres">
                <input inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} className={inputClass} />
              </Field>
              <div className="flex gap-2">
                <button type="submit" disabled={busy || code.replace(/\s/g, "").length < 6} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-[12px] font-bold border-none cursor-pointer disabled:opacity-50">Vérifier et activer</button>
                <button type="button" onClick={() => { setEnrol(null); setCode(""); }} className="px-4 py-2 bg-transparent border border-border text-muted-foreground rounded-lg text-[12px] font-bold cursor-pointer">Annuler</button>
              </div>
            </form>
          )}
          {msg && <div role="status" className={`mt-3 text-[12px] ${msg.ok ? "text-primary" : "text-destructive"}`}>{msg.texte}</div>}
        </div>
      )}
    </div>
  );
}
