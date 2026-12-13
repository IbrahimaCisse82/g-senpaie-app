import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Échappe une chaîne pour insertion dans du HTML (contenu ou attribut entre guillemets) */
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** N'accepte que les URL d'image sûres (http(s), blob, data:image) ; sinon chaîne vide */
export function safeImageUrl(url: string | undefined | null): string {
  const u = (url || "").trim();
  return /^(https?:|blob:|data:image\/(png|jpe?g|gif|webp|svg\+xml);)/i.test(u) ? escapeHtml(u) : "";
}

/** Copie d'un objet dont toutes les propriétés texte sont échappées pour le HTML (nombres inchangés) */
export function escapeStrings<T extends object>(obj: T): T {
  const out = { ...obj } as Record<string, unknown>;
  for (const [k, v] of Object.entries(out)) if (typeof v === "string") out[k] = escapeHtml(v);
  return out as T;
}

/**
 * Cellule CSV sûre : guillemets doublés et neutralisation des formules (= + - @ tabulation).
 * Les nombres négatifs (« -1 250,5 ») restent lisibles ; tout autre texte commençant par un de ces
 * caractères reçoit une apostrophe pour qu'Excel ne l'exécute pas.
 */
export function csvCell(value: unknown): string {
  let t = String(value ?? "");
  if (/^[=+@\t\r]/.test(t) || (/^-/.test(t) && !/^-[\d\s.,\u00a0\u202f]+$/.test(t))) t = "'" + t;
  return `"${t.replace(/"/g, '""')}"`;
}

/** Date AAAA-MM-JJ → JJ/MM/AAAA pour les documents imprimés (vide → « — ») */
export const dateFr = (d?: string | null) => (d && /^\d{4}-\d{2}-\d{2}/.test(d) ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : d || "—");
