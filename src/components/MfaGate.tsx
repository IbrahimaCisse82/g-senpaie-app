import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

/**
 * Si le compte a activé la double authentification (TOTP) mais que la session n'a pas encore passé le second facteur,
 * on demande le code à 6 chiffres avant d'afficher l'application.
 */
export function MfaGate({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth();
  const [etat, setEtat] = useState<"verif" | "code" | "ok">("verif");
  const [factorId, setFactorId] = useState("");
  const [code, setCode] = useState("");
  const [erreur, setErreur] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let annule = false;
    (async () => {
      if (!user) { setEtat("ok"); return; }
      try {
        const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
          const { data: f } = await supabase.auth.mfa.listFactors();
          const totp = f?.totp?.[0];
          if (totp && !annule) { setFactorId(totp.id); setEtat("code"); return; }
        }
      } catch { /* pas de MFA disponible : on laisse passer, l'accès reste protégé par le mot de passe */ }
      if (!annule) setEtat("ok");
    })();
    return () => { annule = true; };
  }, [user]);

  const valider = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErreur("");
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.replace(/\s/g, "") });
    setBusy(false);
    if (error) { setErreur("Code incorrect ou expiré. Réessayez avec le code actuel de votre application."); setCode(""); return; }
    setEtat("ok");
  };

  if (etat === "verif") return <div className="min-h-screen bg-background" aria-busy="true" />;
  if (etat === "ok") return <>{children}</>;
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <form onSubmit={valider} className="bg-card border border-border rounded-xl p-6 w-full max-w-sm">
        <h1 className="text-foreground text-lg font-extrabold mb-1">Vérification en deux étapes</h1>
        <p className="text-muted-foreground text-[12px] mb-4">Saisissez le code à 6 chiffres affiché par votre application d'authentification.</p>
        <input autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={7} aria-label="Code à 6 chiffres" value={code}
          onChange={(e) => setCode(e.target.value)} className="w-full bg-secondary border border-border rounded-lg px-3 py-2.5 text-foreground text-center tracking-[0.4em] text-lg" />
        {erreur && <div role="alert" className="text-destructive text-[12px] mt-2">{erreur}</div>}
        <button type="submit" disabled={busy || code.replace(/\s/g, "").length < 6} className="w-full mt-4 py-2.5 bg-primary text-primary-foreground rounded-lg font-bold text-[13px] border-none cursor-pointer disabled:opacity-50">Valider</button>
        <button type="button" onClick={() => void signOut()} className="w-full mt-2 py-2 bg-transparent text-muted-foreground text-[12px] border-none cursor-pointer underline">Se déconnecter</button>
      </form>
    </div>
  );
}
