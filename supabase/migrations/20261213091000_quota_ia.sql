-- Quota quotidien de l'assistant IA par utilisateur : évite qu'un compte (ou un script) épuise les crédits IA.
CREATE TABLE IF NOT EXISTS public.ai_usage (
  user_id uuid NOT NULL,
  jour    date NOT NULL DEFAULT current_date,
  n       integer NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, jour)
);
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;  -- aucune politique : accessible uniquement via la fonction ci-dessous
REVOKE ALL ON public.ai_usage FROM PUBLIC, anon, authenticated;

-- Incrémente le compteur du jour et renvoie false quand la limite est atteinte.
CREATE OR REPLACE FUNCTION public.consommer_quota_ia(p_max integer DEFAULT 100)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_n integer;
BEGIN
  IF auth.uid() IS NULL THEN RETURN false; END IF;
  INSERT INTO public.ai_usage (user_id, jour, n) VALUES (auth.uid(), current_date, 1)
  ON CONFLICT (user_id, jour) DO UPDATE SET n = public.ai_usage.n + 1
  RETURNING n INTO v_n;
  RETURN v_n <= p_max;
END; $$;
REVOKE ALL ON FUNCTION public.consommer_quota_ia(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consommer_quota_ia(integer) TO authenticated;
