-- Durcissement des droits SQL (test d'étanchéité) : RLS ne protège ni TRUNCATE ni les rôles trop généreux.
-- 1. anon (visiteur non connecté) n'a besoin d'aucun accès direct aux tables : tout passe par l'authentification.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
-- 2. authenticated : jamais TRUNCATE (contourne la RLS), TRIGGER ni REFERENCES.
REVOKE TRUNCATE, TRIGGER, REFERENCES ON ALL TABLES IN SCHEMA public FROM authenticated;
-- 3. Journaux en lecture seule pour les clients : l'écriture passe uniquement par les triggers/RPC SECURITY DEFINER.
REVOKE INSERT, UPDATE, DELETE ON public.audit_log FROM authenticated;
REVOKE ALL ON public.ai_usage FROM authenticated;
-- 4. Les objets créés plus tard héritent de ces restrictions.
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE TRUNCATE, TRIGGER, REFERENCES ON TABLES FROM authenticated;
-- 5. Fonctions SECURITY DEFINER : inutilisables par un visiteur anonyme.
DO $$
DECLARE f regprocedure;
BEGIN
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
           WHERE n.nspname = 'public' AND p.prosecdef
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', f);
  END LOOP;
END $$;
-- Les fonctions de trigger n'ont pas à être appelables directement.
DO $$
DECLARE f regprocedure;
BEGIN
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
           WHERE n.nspname = 'public' AND p.prorettype = 'trigger'::regtype
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
  END LOOP;
END $$;
-- 6. Bucket des logos : images uniquement (pas de SVG, vecteur de script), 2 Mo max.
UPDATE storage.buckets SET file_size_limit = 2097152,
  allowed_mime_types = ARRAY['image/png','image/jpeg','image/webp']
WHERE id = 'logos';
