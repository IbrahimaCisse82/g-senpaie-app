import { createClient } from "@supabase/supabase-js";

interface UtilisateurMinimal { email?: string | null; app_metadata?: { provider?: string; providers?: string[] } | null }

/**
 * La confirmation par mot de passe s'applique aux comptes qui en ont un (connexion e-mail).
 * Les comptes sans mot de passe (connexion Google, etc.) n'ont rien à ressaisir.
 */
export function besoinConfirmation(user: UtilisateurMinimal | null | undefined, compteDemo = false): boolean {
  if (!user?.email || compteDemo) return false;
  const providers = user.app_metadata?.providers ?? (user.app_metadata?.provider ? [user.app_metadata.provider] : ["email"]);
  return providers.includes("email");
}

/**
 * Vérifie le mot de passe avec un client éphémère : la session en cours n'est ni remplacée ni dégradée
 * (important si la double authentification est active).
 */
export async function verifierMotDePasse(email: string, motDePasse: string): Promise<boolean> {
  if (!motDePasse) return false;
  const client = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined } },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password: motDePasse });
  if (error || !data.session) return false;
  await client.auth.signOut({ scope: "local" }).catch(() => undefined);
  return true;
}
