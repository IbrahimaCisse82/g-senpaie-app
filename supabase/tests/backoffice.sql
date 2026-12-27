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

-- Backoffice v3 : suspension, abonnements, annonces
SELECT set_config('request.jwt.claim.sub','b2000000-0000-4000-8000-000000000002',false);
SET ROLE authenticated;
INSERT INTO public.entreprises (id, user_id, nom) VALUES ('b3000000-0000-4000-8000-000000000003','b2000000-0000-4000-8000-000000000002','Cliente SUSP');
INSERT INTO public.employees (id, entreprise_id, user_id, matricule, prenom, nom, salaire_base, date_entree)
  VALUES ('b4000000-0000-4000-8000-000000000004','b3000000-0000-4000-8000-000000000003','b2000000-0000-4000-8000-000000000002','S-001','A','B',300000,'2024-01-01');
DO $$ BEGIN
  BEGIN PERFORM public.backoffice_set_suspension('b3000000-0000-4000-8000-000000000003', true, 'x'); RAISE EXCEPTION 'BRECHE : client se suspend'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.backoffice_plan_save('pirate','x',1,1,true); RAISE EXCEPTION 'BRECHE : client crée un plan'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.backoffice_set_abonnement('b3000000-0000-4000-8000-000000000003','', 'actif', NULL, NULL, ''); RAISE EXCEPTION 'BRECHE : client modifie abonnement'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.backoffice_add_paiement('b3000000-0000-4000-8000-000000000003', 10, NULL, '', '', ''); RAISE EXCEPTION 'BRECHE : client enregistre paiement'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.backoffice_annonce_save(NULL,'x','x','info',NULL,NULL,true); RAISE EXCEPTION 'BRECHE : client publie annonce'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  IF (SELECT count(*) FROM public.plans) + (SELECT count(*) FROM public.abonnements) + (SELECT count(*) FROM public.paiements) <> 0 THEN RAISE EXCEPTION 'BRECHE : client lit plans/abonnements/paiements'; END IF;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
SET ROLE authenticated;
SELECT public.backoffice_set_suspension('b3000000-0000-4000-8000-000000000003', true, 'impayé');
SELECT public.backoffice_plan_save('pro','Pro',25000,50,true);
SELECT public.backoffice_set_abonnement('b3000000-0000-4000-8000-000000000003','pro','impaye',NULL,'2027-01-31','relance');
SELECT public.backoffice_add_paiement('b3000000-0000-4000-8000-000000000003', 25000, NULL, 'wave', 'REF1', '');
SELECT public.backoffice_annonce_save(NULL,'Nouveaux taux','Au 1er janvier','important',NULL,NULL,true);
SELECT public.backoffice_annonce_save(NULL,'Brouillon','x','info',NULL,NULL,false);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.backoffice_entreprises() WHERE id='b3000000-0000-4000-8000-000000000003' AND suspendue AND plan_id='pro' AND statut_abonnement='impaye' AND total_paye=25000) THEN RAISE EXCEPTION 'liste entreprises v3 incorrecte'; END IF;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','b2000000-0000-4000-8000-000000000002',false);
SET ROLE authenticated;
DO $$ BEGIN
  IF (SELECT count(*) FROM public.employees WHERE entreprise_id='b3000000-0000-4000-8000-000000000003') <> 0 THEN RAISE EXCEPTION 'BRECHE : entreprise suspendue lit ses salariés'; END IF;
  BEGIN INSERT INTO public.employees (entreprise_id, user_id, matricule, prenom, nom, salaire_base, date_entree) VALUES ('b3000000-0000-4000-8000-000000000003','b2000000-0000-4000-8000-000000000002','S-002','C','D',1,'2024-01-01'); RAISE EXCEPTION 'BRECHE : écriture malgré suspension'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN UPDATE public.entreprises SET suspendue = false WHERE id='b3000000-0000-4000-8000-000000000003'; RAISE EXCEPTION 'BRECHE : levée de suspension par le client'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  IF NOT (public.statut_suspension()->>'suspendue')::boolean THEN RAISE EXCEPTION 'statut_suspension incorrect'; END IF;
  IF (SELECT count(*) FROM public.entreprise_members WHERE entreprise_id='b3000000-0000-4000-8000-000000000003') < 1 THEN RAISE EXCEPTION 'appartenance illisible'; END IF;
  IF (SELECT count(*) FROM public.annonces) <> 1 THEN RAISE EXCEPTION 'annonces visibles incorrectes (attendu 1 active)'; END IF;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
SET ROLE authenticated;
SELECT public.backoffice_set_suspension('b3000000-0000-4000-8000-000000000003', false, '');
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','b2000000-0000-4000-8000-000000000002',false);
SET ROLE authenticated;
DO $$ BEGIN
  IF (SELECT count(*) FROM public.employees WHERE entreprise_id='b3000000-0000-4000-8000-000000000003') <> 1 THEN RAISE EXCEPTION 'accès non rétabli après réactivation'; END IF;
END $$;
RESET ROLE;
-- Balayage : toute table portant entreprise_id (hors exceptions) doit avoir la politique de suspension
DO $$ DECLARE t record;
BEGIN
  FOR t IN SELECT c.table_name FROM information_schema.columns c JOIN information_schema.tables x ON x.table_schema=c.table_schema AND x.table_name=c.table_name AND x.table_type='BASE TABLE'
           WHERE c.table_schema='public' AND c.column_name='entreprise_id' AND c.table_name NOT IN ('entreprise_members','abonnements','paiements')
  LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename=t.table_name AND policyname='Entreprise suspendue : accès coupé' AND permissive='RESTRICTIVE') THEN
      RAISE EXCEPTION 'Table % sans politique de suspension (ajoutez-la dans une migration)', t.table_name;
    END IF;
  END LOOP;
END $$;
\echo backoffice v3 OK

-- Promotion jusqu'au 31/03/2027 : toute nouvelle entreprise reçoit l'abonnement « promo »
SELECT set_config('request.jwt.claim.sub','b2000000-0000-4000-8000-000000000002',false);
SET ROLE authenticated;
INSERT INTO public.entreprises (id, user_id, nom) VALUES ('b5000000-0000-4000-8000-000000000005','b2000000-0000-4000-8000-000000000002','Cliente PROMO');
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
SET ROLE authenticated;
DO $$ BEGIN
  IF current_date <= DATE '2027-03-31' AND NOT EXISTS (SELECT 1 FROM public.backoffice_entreprises() WHERE id='b5000000-0000-4000-8000-000000000005' AND plan_id='promo' AND statut_abonnement='essai' AND essai_fin = DATE '2027-03-31') THEN
    RAISE EXCEPTION 'promotion non appliquée à la nouvelle entreprise';
  END IF;
  IF EXISTS (SELECT 1 FROM public.annonces WHERE titre='Promotion de lancement' AND active) THEN RAISE EXCEPTION 'annonce promo publiée sans décision'; END IF;
END $$;
RESET ROLE;
\echo promo OK

-- Grille tarifaire
DO $$ BEGIN
  IF (SELECT count(*) FROM public.plans WHERE id IN ('decouverte','essentiel','pro','business','cabinet') AND actif) <> 5 THEN RAISE EXCEPTION 'grille tarifaire incomplète'; END IF;
  IF (SELECT prix_mensuel FROM public.plans WHERE id='business') <> 110000 THEN RAISE EXCEPTION 'prix du plan business incorrect'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.plans WHERE id='promo' AND actif) THEN RAISE EXCEPTION 'plan promo supprimé'; END IF;
END $$;
\echo plans OK

-- Conventions officielles : écrites par la plateforme seulement, lisibles par les clients
SELECT set_config('request.jwt.claim.sub','b2000000-0000-4000-8000-000000000002',false);
SET ROLE authenticated;
DO $$ BEGIN
  BEGIN INSERT INTO public.conventions_officielles (id, data) VALUES (1,'[]'); RAISE EXCEPTION 'BRECHE : client écrit les conventions officielles'; EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
  BEGIN PERFORM public.backoffice_apercu_conventions(); RAISE EXCEPTION 'BRECHE : aperçu conventions ouvert au client'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
SET ROLE authenticated;
DO $$ BEGIN
  INSERT INTO public.conventions_officielles (id, data, reference) VALUES (1,'[{"nom":"TEST","categories":[]}]','arrêté test');
  PERFORM public.backoffice_apercu_conventions();
END $$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','b2000000-0000-4000-8000-000000000002',false);
SET ROLE authenticated;
DO $$ BEGIN
  IF (SELECT count(*) FROM public.conventions_officielles) <> 1 THEN RAISE EXCEPTION 'client ne lit pas les conventions officielles'; END IF;
  UPDATE public.conventions_officielles SET reference='pirate';
  IF (SELECT reference FROM public.conventions_officielles) <> 'arrêté test' THEN RAISE EXCEPTION 'BRECHE : client modifie les conventions officielles'; END IF;
END $$;
RESET ROLE;
\echo conventions officielles OK
