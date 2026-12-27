import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { Modal, Field, inputClass } from "./Modal";
import { PasswordInput } from "./PasswordInput";
import { besoinConfirmation, verifierMotDePasse } from "@/lib/confirmationMotDePasse";

/** Exécute l'action après ressaisie du mot de passe ; résout avec son résultat, ou `undefined` si l'utilisateur annule. */
export type Demander = <T>(libelle: string, action: () => T | Promise<T>) => Promise<T | undefined>;

/** Contexte partagé (Backoffice) : les composants appellent `useDemanderMdp()` pour valider une écriture. */
export const ConfirmationContext = createContext<Demander>(async (_libelle, action) => action());
export const useDemanderMdp = (): Demander => useContext(ConfirmationContext);

const MAX_ESSAIS = 5;
const BLOCAGE_MS = 30_000;

/**
 * Toute modification de paramètres passe par `demander(action)` : l'action ne s'exécute qu'après
 * ressaisie du mot de passe du compte. Retourne aussi le dialogue à afficher.
 */
export function useConfirmationMotDePasse(user: { email?: string | null; app_metadata?: { provider?: string; providers?: string[] } | null } | null | undefined, compteDemo: boolean): {
  demander: Demander;
  dialogue: ReactNode;
} {
  const [attente, setAttente] = useState<{ libelle: string; action: () => unknown; fin: (v: unknown) => void } | null>(null);
  const [mdp, setMdp] = useState("");
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const essais = useRef({ n: 0, jusqua: 0 });

  const demander: Demander = useCallback(<T,>(libelle: string, action: () => T | Promise<T>) => {
    if (!besoinConfirmation(user, compteDemo)) return Promise.resolve(action());
    return new Promise<T | undefined>((resolve) => {
      setMdp(""); setErreur("");
      setAttente({ libelle, action, fin: resolve as (v: unknown) => void });
    });
  }, [user, compteDemo]);

  const fermer = () => { attente?.fin(undefined); setAttente(null); setMdp(""); setErreur(""); };

  const valider = async () => {
    if (!attente || !user?.email) return;
    const maintenant = Date.now();
    if (essais.current.jusqua > maintenant) { setErreur(`Trop d'essais : patientez ${Math.ceil((essais.current.jusqua - maintenant) / 1000)} s.`); return; }
    setEnCours(true); setErreur("");
    const ok = await verifierMotDePasse(user.email, mdp).catch(() => false);
    setEnCours(false);
    if (!ok) {
      essais.current.n += 1;
      if (essais.current.n >= MAX_ESSAIS) { essais.current = { n: 0, jusqua: Date.now() + BLOCAGE_MS }; setErreur("Trop d'essais : patientez 30 s."); }
      else setErreur("Mot de passe incorrect.");
      setMdp("");
      return;
    }
    essais.current = { n: 0, jusqua: 0 };
    const { action, fin } = attente;
    setAttente(null); setMdp(""); setErreur("");
    try { fin(await action()); } catch (e) { fin(undefined); throw e; }
  };

  const dialogue = attente ? (
    <Modal title="🔐 Confirmer avec votre mot de passe" onClose={fermer} width={440}>
      <form onSubmit={(e) => { e.preventDefault(); void valider(); }}>
        <p className="text-muted-foreground text-xs mb-4">Pour votre sécurité, saisissez le mot de passe de <b className="text-foreground">{user?.email}</b> afin de valider : <b className="text-foreground">{attente.libelle}</b>.</p>
        <Field label="Mot de passe">
          <PasswordInput value={mdp} onChange={(e) => setMdp(e.target.value)} className={inputClass} autoComplete="current-password" autoFocus placeholder="Votre mot de passe" />
        </Field>
        {erreur && <div role="alert" className="text-destructive text-xs mb-3">{erreur}</div>}
        <div className="flex justify-end gap-2 mt-2">
          <button type="button" onClick={fermer} className="px-4 py-2 bg-transparent border border-border text-muted-foreground rounded-lg text-[13px] font-bold cursor-pointer">Annuler</button>
          <button type="submit" disabled={enCours || !mdp} className="px-5 py-2 bg-primary text-primary-foreground rounded-lg text-[13px] font-bold cursor-pointer border-none disabled:opacity-50">{enCours ? "Vérification…" : "Valider"}</button>
        </div>
      </form>
    </Modal>
  ) : null;

  return { demander, dialogue };
}
