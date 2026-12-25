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

-- Backoffice v2
SELECT set_config('request.jwt.claim.sub','b2000000-0000-4000-8000-000000000002',false);
SET ROLE authenticated;
DO $$ BEGIN
  BEGIN PERFORM * FROM public.backoffice_entreprises(); RAISE EXCEPTION 'BRECHE : liste entreprises ouverte au client'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM * FROM public.backoffice_utilisateurs(''); RAISE EXCEPTION 'BRECHE : liste utilisateurs ouverte'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.backoffice_set_admin('client@t', true); RAISE EXCEPTION 'BRECHE : auto-promotion par fonction'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.backoffice_log('x','x','{}'); RAISE EXCEPTION 'BRECHE : écriture directe du journal'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  IF (SELECT count(*) FROM public.backoffice_audit) <> 0 THEN RAISE EXCEPTION 'BRECHE : client lit le journal'; END IF;
  IF (SELECT count(*) FROM public.taux_officiels_historique) <> 0 THEN RAISE EXCEPTION 'BRECHE : client lit l historique'; END IF;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
SET ROLE authenticated;
DO $$ BEGIN
  UPDATE public.taux_officiels SET reference='v2';
  IF (SELECT count(*) FROM public.taux_officiels_historique) < 1 THEN RAISE EXCEPTION 'historique non alimenté'; END IF;
  IF (SELECT count(*) FROM public.backoffice_audit WHERE action='taux_publies') < 1 THEN RAISE EXCEPTION 'journal non alimenté'; END IF;
  PERFORM * FROM public.backoffice_entreprises();
  IF NOT EXISTS (SELECT 1 FROM public.backoffice_utilisateurs('client')) THEN RAISE EXCEPTION 'recherche utilisateur vide'; END IF;
  PERFORM public.backoffice_set_admin('client@t', true);
  IF NOT (SELECT admin_plateforme FROM public.backoffice_utilisateurs('client@t')) THEN RAISE EXCEPTION 'ajout admin KO'; END IF;
  BEGIN PERFORM public.backoffice_set_admin('plat@t', false); RAISE EXCEPTION 'retrait de soi autorisé'; EXCEPTION WHEN raise_exception THEN IF SQLERRM LIKE 'retrait%' THEN RAISE; END IF; END;
  PERFORM public.backoffice_set_admin('client@t', false);
  IF (SELECT admin_plateforme FROM public.backoffice_utilisateurs('client@t')) THEN RAISE EXCEPTION 'retrait admin KO'; END IF;
  BEGIN PERFORM public.backoffice_set_admin('plat@t', false); RAISE EXCEPTION 'dernier admin retirable'; EXCEPTION WHEN raise_exception THEN IF SQLERRM LIKE 'dernier%' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
\echo backoffice v2 OK
