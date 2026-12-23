-- Backoffice : seul un administrateur plateforme écrit les taux officiels ; personne ne se promeut lui-même.
\set ON_ERROR_STOP on
INSERT INTO auth.users (id, email) VALUES ('b1000000-0000-4000-8000-000000000001','plat@t'),('b2000000-0000-4000-8000-000000000002','client@t');
INSERT INTO public.platform_admins (user_id) VALUES ('b1000000-0000-4000-8000-000000000001');
SELECT set_config('request.jwt.claim.sub','b2000000-0000-4000-8000-000000000002',false);
SET ROLE authenticated;
DO $$ BEGIN
  IF public.is_platform_admin() THEN RAISE EXCEPTION 'BRECHE : un client est admin plateforme'; END IF;
  BEGIN INSERT INTO public.platform_admins (user_id) VALUES ('b2000000-0000-4000-8000-000000000002'); RAISE EXCEPTION 'BRECHE : auto-promotion'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN INSERT INTO public.taux_officiels (id, params) VALUES (1,'{}'); RAISE EXCEPTION 'BRECHE : client écrit les taux'; EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
  BEGIN PERFORM public.backoffice_apercu(); RAISE EXCEPTION 'BRECHE : aperçu ouvert au client'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
SET ROLE authenticated;
DO $$ BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'admin plateforme non reconnu'; END IF;
  INSERT INTO public.taux_officiels (id, params, reference) VALUES (1,'{"CSS_AF":{"taux":0.07}}','test');
  UPDATE public.taux_officiels SET reference='maj';
  IF (SELECT updated_by FROM public.taux_officiels) IS DISTINCT FROM 'b1000000-0000-4000-8000-000000000001'::uuid THEN RAISE EXCEPTION 'updated_by non posé'; END IF;
  PERFORM public.backoffice_apercu();
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','b2000000-0000-4000-8000-000000000002',false);
SET ROLE authenticated;
DO $$ BEGIN
  IF (SELECT count(*) FROM public.taux_officiels) <> 1 THEN RAISE EXCEPTION 'client ne lit pas les taux officiels'; END IF;
  UPDATE public.taux_officiels SET reference='pirate';
  IF (SELECT reference FROM public.taux_officiels) <> 'maj' THEN RAISE EXCEPTION 'BRECHE : client modifie les taux'; END IF;
END $$;
RESET ROLE;
SET ROLE anon;
DO $$ BEGIN
  BEGIN PERFORM 1 FROM public.taux_officiels; RAISE EXCEPTION 'BRECHE : anon lit les taux'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
\echo backoffice OK
