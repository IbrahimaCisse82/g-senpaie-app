import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/senpaie/Logo";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import authBg from "@/assets/auth-bg.jpg";
import { traduireErreurAuth } from "@/lib/authErreurs";
import { connexionDemo, DEMO_DISPONIBLE } from "@/lib/demo";
import { PasswordInput } from "@/components/senpaie/PasswordInput";

export default function Auth() {
  const { user, loading, signIn, signUp } = useAuth();
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);

  const handleDemo = async () => {
    setError(""); setSuccess(""); setDemoBusy(true);
    const { error } = await connexionDemo();
    if (error) setError(error);
    setDemoBusy(false);
  };

  // Lien « Voir la démo » de la page d'accueil : /auth?demo=1 ouvre directement la démonstration
  const [searchParams] = useSearchParams();
  const demoLancee = useRef(false);
  useEffect(() => {
    if (searchParams.get("demo") === "1" && !user && !loading && !demoLancee.current) { demoLancee.current = true; handleDemo(); }
  }, [searchParams, user, loading]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="text-primary text-lg font-bold animate-pulse">Chargement…</div>
    </div>
  );

  if (user) {
    // Invitation ouverte avant la connexion ou l'inscription : on la reprend pour rattacher le compte à l'entreprise.
    let invitation: string | null = null;
    try { invitation = localStorage.getItem("pending_invitation"); } catch { /* stockage indisponible */ }
    return <Navigate to={invitation ? `/invitation?token=${encodeURIComponent(invitation)}` : "/"} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);

    if (mode === "forgot") {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) setError(traduireErreurAuth(error.message));
      else setSuccess("✅ Un email de réinitialisation a été envoyé. Vérifiez votre boîte de réception.");
      setSubmitting(false);
      return;
    }

    if (mode === "login") {
      const { error } = await signIn(email, password);
      if (error) setError(traduireErreurAuth(error));
    } else {
      if (!fullName.trim()) { setError("Le nom est requis"); setSubmitting(false); return; }
      const { error } = await signUp(email, password, fullName);
      if (error) setError(traduireErreurAuth(error));
      else setSuccess("✅ Compte créé ! Vérifiez votre email pour confirmer votre inscription.");
    }
    setSubmitting(false);
  };

  const switchMode = (newMode: "login" | "signup" | "forgot") => {
    setMode(newMode);
    setError("");
    setSuccess("");
  };

  return (
    <div className="min-h-screen flex font-mono">
      {/* Left: image */}
      <div className="hidden lg:block lg:w-1/2 relative overflow-hidden">
        <img src={authBg} alt="G-SENPAIE" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-black/40 to-transparent" />
        <div className="relative z-10 flex flex-col justify-end h-full p-12">
          <Logo className="h-12 mb-3 text-white self-start" />
          <div className="text-white/70 text-sm max-w-md">
            La solution complète de gestion de la paie conforme à la législation sénégalaise. Simplifiez vos bulletins, cotisations et déclarations.
          </div>
          <div className="text-white/40 text-xs mt-4">Par Grow Hub SARL · Dakar, Sénégal</div>
        </div>
      </div>

      {/* Right: form */}
      <div className="flex-1 bg-background flex items-center justify-center px-4">
        <div className="w-full max-w-[400px]">
          <div className="text-center mb-8 lg:hidden">
            <Logo className="h-10 mx-auto mb-2" />
            <div className="text-muted-foreground text-[11px] tracking-wider">GESTION DE LA PAIE · SÉNÉGAL</div>
          </div>

          <div className="bg-card border border-border rounded-xl p-6">
            <h2 className="text-foreground text-lg font-bold mb-5">
              {mode === "login" ? "Connexion" : mode === "signup" ? "Créer un compte" : "Mot de passe oublié"}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "signup" && (
                <div>
                  <label className="text-muted-foreground text-[11px] font-semibold block mb-1.5">Nom complet</label>
                  <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Prénom Nom"
                    className="w-full bg-background border border-border rounded-lg px-3.5 py-2.5 text-foreground text-[13px] outline-none focus:border-primary transition-colors" />
                </div>
              )}

              <div>
                <label className="text-muted-foreground text-[11px] font-semibold block mb-1.5">Email</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="votre@email.com" required
                  className="w-full bg-background border border-border rounded-lg px-3.5 py-2.5 text-foreground text-[13px] outline-none focus:border-primary transition-colors" />
              </div>

              {mode !== "forgot" && (
                <div>
                  <label className="text-muted-foreground text-[11px] font-semibold block mb-1.5">Mot de passe</label>
                  <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required minLength={6} autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    className="w-full bg-background border border-border rounded-lg px-3.5 py-2.5 text-foreground text-[13px] outline-none focus:border-primary transition-colors" />
                </div>
              )}

              {error && <div className="text-destructive text-[12px] bg-destructive/10 rounded-lg px-3 py-2">⚠ {error}</div>}
              {success && <div className="text-primary text-[12px] bg-primary/10 rounded-lg px-3 py-2">{success}</div>}

              <button type="submit" disabled={submitting}
                className="w-full py-2.5 bg-primary text-primary-foreground rounded-lg font-bold text-[13px] cursor-pointer border-none disabled:opacity-50">
                {submitting ? "…" : mode === "login" ? "Se connecter" : mode === "signup" ? "Créer le compte" : "Envoyer le lien"}
              </button>
            </form>

            {mode !== "forgot" && DEMO_DISPONIBLE && (
              <>
                <div className="flex items-center gap-3 my-4">
                  <div className="flex-1 h-px bg-border" />
                  <span className="text-muted-foreground text-[10px] uppercase tracking-wider">ou</span>
                  <div className="flex-1 h-px bg-border" />
                </div>
                <button
                  type="button"
                  onClick={handleDemo}
                  disabled={demoBusy}
                  className="w-full mt-2 py-2.5 bg-primary/10 border border-primary text-primary rounded-lg font-bold text-[13px] cursor-pointer hover:bg-primary/20 transition-colors disabled:opacity-50"
                >
                  {demoBusy ? "Ouverture de la démo…" : "🧪 Tester la démo (sans inscription)"}
                </button>
                <div className="text-muted-foreground text-[10px] text-center mt-1.5">Compte partagé avec des données fictives. N'y saisissez aucune donnée réelle.</div>
              </>
            )}

            {mode === "login" && (
              <div className="text-center mt-3">
                <button onClick={() => switchMode("forgot")}
                  className="text-muted-foreground text-[11px] bg-transparent border-none cursor-pointer hover:text-primary hover:underline">
                  Mot de passe oublié ?
                </button>
              </div>
            )}

            <div className="text-center mt-4">
              {mode === "forgot" ? (
                <button onClick={() => switchMode("login")}
                  className="text-primary text-[12px] bg-transparent border-none cursor-pointer hover:underline">
                  ← Retour à la connexion
                </button>
              ) : (
                <button onClick={() => switchMode(mode === "login" ? "signup" : "login")}
                  className="text-primary text-[12px] bg-transparent border-none cursor-pointer hover:underline">
                  {mode === "login" ? "Pas de compte ? Inscrivez-vous" : "Déjà un compte ? Connectez-vous"}
                </button>
              )}
            </div>
          </div>

          <div className="text-center mt-6 space-x-4 text-[10px] text-muted-foreground">
            <Link to="/cgu" className="hover:text-primary transition-colors">CGU</Link>
            <span>·</span>
            <Link to="/confidentialite" className="hover:text-primary transition-colors">Confidentialité</Link>
            <span>·</span>
            <Link to="/protection-donnees" className="hover:text-primary transition-colors">Protection des données</Link>
          </div>
          <div className="text-center mt-2 text-[9px] text-muted-foreground">
            © {new Date().getFullYear()} Grow Hub SARL · Dakar, Sénégal
          </div>
        </div>
      </div>
    </div>
  );
}
