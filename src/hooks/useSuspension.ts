import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/** État de suspension de l'entreprise du compte connecté (géré par la plateforme). */
export function useSuspension(userId: string | undefined) {
  const [suspension, setSuspension] = useState<{ suspendue: boolean; motif?: string } | null>(null);
  useEffect(() => {
    if (!userId) { setSuspension(null); return; }
    let annule = false;
    supabase.rpc("statut_suspension" as never).then(({ data, error }) => {
      if (!annule && !error && data) setSuspension(data as unknown as { suspendue: boolean; motif?: string });
    });
    return () => { annule = true; };
  }, [userId]);
  return { suspension };
}
