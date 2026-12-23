import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/** Vrai si le compte connecté est administrateur de la plateforme (table platform_admins, gérée par SQL). */
export function usePlatformAdmin(userId: string | undefined) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!userId) { setIsAdmin(false); setLoading(false); return; }
    let annule = false;
    supabase.rpc("is_platform_admin" as never).then(({ data, error }) => {
      if (annule) return;
      setIsAdmin(!error && data === true);
      setLoading(false);
    });
    return () => { annule = true; };
  }, [userId]);
  return { isAdmin, loading };
}
