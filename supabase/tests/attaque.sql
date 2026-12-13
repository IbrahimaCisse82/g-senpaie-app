-- Batterie d'attaques (red team) : chaque tentative DOIT échouer ou ne rien toucher. Toute brèche lève une exception.
\set ON_ERROR_STOP on
INSERT INTO auth.users (id, email) VALUES
  ('d1000000-0000-4000-8000-000000000001','adm1@t'),('d2000000-0000-4000-8000-000000000002','adm2@t'),
  ('d3000000-0000-4000-8000-000000000003','emp1@t'),('d4000000-0000-4000-8000-000000000004','cpt1@t'),
  ('d5000000-0000-4000-8000-000000000005','mgr1@t'),('d6000000-0000-4000-8000-000000000006','out@t');
CREATE FUNCTION pg_temp.as_user(u text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN PERFORM set_config('request.jwt.claim.sub', u, false); EXECUTE 'SET ROLE authenticated'; END $$;
CREATE FUNCTION pg_temp.as_anon() RETURNS void LANGUAGE plpgsql AS $$
BEGIN PERFORM set_config('request.jwt.claim.sub', '', false); EXECUTE 'SET ROLE anon'; END $$;

-- Deux entreprises T1 / T2, chacune avec un salarié, un bulletin, un congé, un contrat, une avance
SELECT pg_temp.as_user('d1000000-0000-4000-8000-000000000001');
INSERT INTO public.entreprises (id,user_id,nom) VALUES ('e1000000-0000-4000-8000-000000000001','d1000000-0000-4000-8000-000000000001','T1');
RESET ROLE;
SELECT pg_temp.as_user('d2000000-0000-4000-8000-000000000002');
INSERT INTO public.entreprises (id,user_id,nom) VALUES ('e2000000-0000-4000-8000-000000000002','d2000000-0000-4000-8000-000000000002','T2');
RESET ROLE;
-- Rôles internes de T1 posés par l'admin T1 (légitimement)
SELECT pg_temp.as_user('d1000000-0000-4000-8000-000000000001');
INSERT INTO public.entreprise_members (entreprise_id,user_id,role) VALUES
 ('e1000000-0000-4000-8000-000000000001','d3000000-0000-4000-8000-000000000003','employe'),
 ('e1000000-0000-4000-8000-000000000001','d4000000-0000-4000-8000-000000000004','comptable'),
 ('e1000000-0000-4000-8000-000000000001','d5000000-0000-4000-8000-000000000005','manager');
INSERT INTO public.employees (id,entreprise_id,user_id,matricule,prenom,nom,salaire_base,date_entree,auth_user_id)
 VALUES ('f1000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000001','d1000000-0000-4000-8000-000000000001','T1-001','E','Un',500000,'2020-01-01','d3000000-0000-4000-8000-000000000003');
INSERT INTO public.bulletins_mois (entreprise_id,mois,annee,matricule,nom_complet) VALUES ('e1000000-0000-4000-8000-000000000001',1,2026,'T1-001','E Un');
RESET ROLE;
SELECT pg_temp.as_user('d2000000-0000-4000-8000-000000000002');
INSERT INTO public.employees (id,entreprise_id,user_id,matricule,prenom,nom,salaire_base,date_entree)
 VALUES ('f2000000-0000-4000-8000-000000000002','e2000000-0000-4000-8000-000000000002','d2000000-0000-4000-8000-000000000002','T2-001','F','Deux',700000,'2020-01-01');
INSERT INTO public.bulletins_mois (entreprise_id,mois,annee,matricule,nom_complet) VALUES ('e2000000-0000-4000-8000-000000000002',1,2026,'T2-001','F Deux');
RESET ROLE;

-- 1. Balayage générique : l'admin T2 ne lit AUCUNE ligne de T1 dans aucune table portant entreprise_id
SELECT pg_temp.as_user('d2000000-0000-4000-8000-000000000002');
DO $$
DECLARE t record; n bigint;
BEGIN
  FOR t IN SELECT c.table_name FROM information_schema.columns c JOIN information_schema.tables x
           ON x.table_schema=c.table_schema AND x.table_name=c.table_name AND x.table_type='BASE TABLE'
           WHERE c.table_schema='public' AND c.column_name='entreprise_id'
  LOOP
    EXECUTE format('SELECT count(*) FROM public.%I WHERE entreprise_id = %L', t.table_name, 'e1000000-0000-4000-8000-000000000001') INTO n;
    IF n <> 0 THEN RAISE EXCEPTION 'BRECHE : T2 lit % ligne(s) de T1 dans %', n, t.table_name; END IF;
    BEGIN
      EXECUTE format('UPDATE public.%I SET entreprise_id = entreprise_id WHERE entreprise_id = %L', t.table_name, 'e1000000-0000-4000-8000-000000000001');
      GET DIAGNOSTICS n = ROW_COUNT;
      IF n <> 0 THEN RAISE EXCEPTION 'BRECHE : T2 modifie % ligne(s) de T1 dans %', n, t.table_name; END IF;
    EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
    BEGIN
      EXECUTE format('DELETE FROM public.%I WHERE entreprise_id = %L', t.table_name, 'e1000000-0000-4000-8000-000000000001');
      GET DIAGNOSTICS n = ROW_COUNT;
      IF n <> 0 THEN RAISE EXCEPTION 'BRECHE : T2 supprime % ligne(s) de T1 dans %', n, t.table_name; END IF;
    EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
  END LOOP;
END $$;

-- 2. Déménagement de lignes : T2 tente de pousser sa ligne chez T1 ou d'aspirer celle de T1 (WITH CHECK)
DO $$
DECLARE n int;
BEGIN
  BEGIN
    UPDATE public.employees SET entreprise_id='e1000000-0000-4000-8000-000000000001' WHERE id='f2000000-0000-4000-8000-000000000002';
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n <> 0 THEN RAISE EXCEPTION 'BRECHE : T2 déplace un salarié vers T1'; END IF;
  EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
  BEGIN
    UPDATE public.bulletins_mois SET entreprise_id='e1000000-0000-4000-8000-000000000001' WHERE entreprise_id='e2000000-0000-4000-8000-000000000002';
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n <> 0 THEN RAISE EXCEPTION 'BRECHE : T2 déplace un bulletin vers T1'; END IF;
  EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
  BEGIN
    UPDATE public.entreprise_members SET entreprise_id='e1000000-0000-4000-8000-000000000001' WHERE entreprise_id='e2000000-0000-4000-8000-000000000002';
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n <> 0 THEN RAISE EXCEPTION 'BRECHE : T2 se glisse membre de T1 par UPDATE'; END IF;
  EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
  -- Changer le propriétaire d'une entreprise
  BEGIN
    UPDATE public.entreprises SET user_id='d2000000-0000-4000-8000-000000000002' WHERE id='e1000000-0000-4000-8000-000000000001';
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n <> 0 THEN RAISE EXCEPTION 'BRECHE : T2 prend la propriété de T1'; END IF;
  EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
END $$;
RESET ROLE;

-- 3. Escalade de rôle interne à T1 : employé, manager et comptable ne deviennent jamais admin ni n'écrivent la paie
SELECT pg_temp.as_user('d3000000-0000-4000-8000-000000000003');
DO $$
DECLARE n int;
BEGIN
  BEGIN UPDATE public.entreprise_members SET role='admin' WHERE user_id='d3000000-0000-4000-8000-000000000003';
    GET DIAGNOSTICS n = ROW_COUNT; IF n<>0 THEN RAISE EXCEPTION 'BRECHE : employé -> admin (UPDATE)'; END IF;
  EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
  BEGIN INSERT INTO public.entreprise_members (entreprise_id,user_id,role) VALUES ('e1000000-0000-4000-8000-000000000001','d3000000-0000-4000-8000-000000000003','admin');
    RAISE EXCEPTION 'BRECHE : employé s''insère admin';
  EXCEPTION WHEN insufficient_privilege OR check_violation OR unique_violation THEN NULL; END;
  BEGIN INSERT INTO public.user_roles (user_id,role) VALUES ('d3000000-0000-4000-8000-000000000003','admin');
    RAISE EXCEPTION 'BRECHE : employé s''octroie un rôle dans user_roles';
  EXCEPTION WHEN insufficient_privilege OR check_violation OR unique_violation THEN NULL; END;
  UPDATE public.employees SET salaire_base = 9999999 WHERE entreprise_id='e1000000-0000-4000-8000-000000000001';
  GET DIAGNOSTICS n = ROW_COUNT; IF n<>0 THEN RAISE EXCEPTION 'BRECHE : employé modifie un salaire'; END IF;
  UPDATE public.bulletins_mois SET nom_complet='x' WHERE entreprise_id='e1000000-0000-4000-8000-000000000001';
  GET DIAGNOSTICS n = ROW_COUNT; IF n<>0 THEN RAISE EXCEPTION 'BRECHE : employé modifie un bulletin'; END IF;
  DELETE FROM public.bulletins_mois WHERE entreprise_id='e1000000-0000-4000-8000-000000000001';
  GET DIAGNOSTICS n = ROW_COUNT; IF n<>0 THEN RAISE EXCEPTION 'BRECHE : employé supprime un bulletin'; END IF;
END $$;
RESET ROLE;
SELECT pg_temp.as_user('d5000000-0000-4000-8000-000000000005');
DO $$
DECLARE n int;
BEGIN
  BEGIN UPDATE public.entreprise_members SET role='admin' WHERE user_id='d5000000-0000-4000-8000-000000000005';
    GET DIAGNOSTICS n = ROW_COUNT; IF n<>0 THEN RAISE EXCEPTION 'BRECHE : manager -> admin'; END IF;
  EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
  UPDATE public.entreprises SET nom='piraté' WHERE id='e1000000-0000-4000-8000-000000000001';
  GET DIAGNOSTICS n = ROW_COUNT; IF n<>0 THEN RAISE EXCEPTION 'BRECHE : manager renomme l''entreprise'; END IF;
  UPDATE public.employees SET salaire_base = 1 WHERE entreprise_id='e1000000-0000-4000-8000-000000000001';
  GET DIAGNOSTICS n = ROW_COUNT; IF n<>0 THEN RAISE EXCEPTION 'BRECHE : manager modifie un salaire'; END IF;
END $$;
RESET ROLE;
SELECT pg_temp.as_user('d4000000-0000-4000-8000-000000000004');
DO $$
DECLARE n int;
BEGIN
  BEGIN UPDATE public.entreprise_members SET role='admin' WHERE user_id='d4000000-0000-4000-8000-000000000004';
    GET DIAGNOSTICS n = ROW_COUNT; IF n<>0 THEN RAISE EXCEPTION 'BRECHE : comptable -> admin'; END IF;
  EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
  DELETE FROM public.entreprises WHERE id='e1000000-0000-4000-8000-000000000001';
  GET DIAGNOSTICS n = ROW_COUNT; IF n<>0 THEN RAISE EXCEPTION 'BRECHE : comptable supprime l''entreprise'; END IF;
  DELETE FROM public.employees WHERE entreprise_id='e1000000-0000-4000-8000-000000000001';
  GET DIAGNOSTICS n = ROW_COUNT; IF n<>0 THEN RAISE EXCEPTION 'BRECHE : comptable supprime des salariés'; END IF;
END $$;
RESET ROLE;

-- 4. Rôle anon : aucune lecture, aucune écriture, aucun TRUNCATE
SELECT pg_temp.as_anon();
DO $$
DECLARE t record; n bigint;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname='public' LOOP
    BEGIN
      EXECUTE format('SELECT count(*) FROM public.%I', t.tablename) INTO n;
      IF n <> 0 THEN RAISE EXCEPTION 'BRECHE : anon lit % ligne(s) de %', n, t.tablename; END IF;
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    BEGIN
      EXECUTE format('TRUNCATE public.%I CASCADE', t.tablename);
      RAISE EXCEPTION 'BRECHE : anon TRUNCATE %', t.tablename;
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  END LOOP;
  BEGIN PERFORM public.is_member_of('e1000000-0000-4000-8000-000000000001'); RAISE EXCEPTION 'BRECHE : anon exécute is_member_of';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.supprimer_donnees_demo('e1000000-0000-4000-8000-000000000001'); RAISE EXCEPTION 'BRECHE : anon exécute supprimer_donnees_demo';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;

-- 5. authenticated : TRUNCATE interdit partout (contournerait la RLS et le journal)
SELECT pg_temp.as_user('d1000000-0000-4000-8000-000000000001');
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname='public' LOOP
    BEGIN
      EXECUTE format('TRUNCATE public.%I CASCADE', t.tablename);
      RAISE EXCEPTION 'BRECHE : un admin authentifié TRUNCATE %', t.tablename;
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  END LOOP;
END $$;

-- 6. Journal d'audit : lecture seule, inviolable, y compris par l'admin
DO $$
DECLARE n int;
BEGIN
  IF (SELECT count(*) FROM public.audit_log) = 0 THEN RAISE EXCEPTION 'ECHEC : journal vide'; END IF;
  BEGIN INSERT INTO public.audit_log (id, entreprise_id, table_name, action) OVERRIDING SYSTEM VALUE VALUES (999999, 'e1000000-0000-4000-8000-000000000001','employees','INSERT');
    RAISE EXCEPTION 'BRECHE : écriture forgée dans le journal';
  EXCEPTION WHEN insufficient_privilege OR not_null_violation OR check_violation THEN NULL; END;
  BEGIN UPDATE public.audit_log SET table_name='x'; GET DIAGNOSTICS n = ROW_COUNT;
    IF n<>0 THEN RAISE EXCEPTION 'BRECHE : journal modifié'; END IF;
  EXCEPTION WHEN insufficient_privilege OR raise_exception THEN
    IF SQLERRM LIKE 'BRECHE%' THEN RAISE; END IF; END;
  BEGIN DELETE FROM public.audit_log; GET DIAGNOSTICS n = ROW_COUNT;
    IF n<>0 THEN RAISE EXCEPTION 'BRECHE : journal effacé'; END IF;
  EXCEPTION WHEN insufficient_privilege OR raise_exception THEN
    IF SQLERRM LIKE 'BRECHE%' THEN RAISE; END IF; END;
END $$;
-- le journal de T1 reste invisible à T2
RESET ROLE;
SELECT pg_temp.as_user('d2000000-0000-4000-8000-000000000002');
DO $$ DECLARE n int; BEGIN
  SELECT count(*) INTO n FROM public.audit_log WHERE entreprise_id='e1000000-0000-4000-8000-000000000001';
  IF n<>0 THEN RAISE EXCEPTION 'BRECHE : T2 lit le journal de T1 (% lignes)', n; END IF;
END $$;
RESET ROLE;

-- 7. Fonctions SECURITY DEFINER appelées par un tiers connecté : pas d'effet sur T1
SELECT pg_temp.as_user('d6000000-0000-4000-8000-000000000006');
DO $$
DECLARE n int;
BEGIN
  IF public.is_member_of('e1000000-0000-4000-8000-000000000001') THEN RAISE EXCEPTION 'BRECHE : un tiers est reconnu membre de T1'; END IF;
  IF public.has_role('d1000000-0000-4000-8000-000000000001','admin') THEN RAISE EXCEPTION 'BRECHE : has_role révèle le rôle d''un autre'; END IF;
  IF public.my_matricule('e1000000-0000-4000-8000-000000000001') IS NOT NULL THEN RAISE EXCEPTION 'BRECHE : my_matricule fuit'; END IF;
  BEGIN PERFORM public.supprimer_donnees_demo('e1000000-0000-4000-8000-000000000001');
    RAISE EXCEPTION 'BRECHE : un tiers purge les données démo de T1';
  EXCEPTION WHEN insufficient_privilege OR raise_exception THEN
    IF SQLERRM LIKE 'BRECHE%' THEN RAISE; END IF; END;
  SELECT count(*) INTO n FROM public.employees;
  IF n<>0 THEN RAISE EXCEPTION 'BRECHE : un tiers sans entreprise voit % salarié(s)', n; END IF;
END $$;
RESET ROLE;

-- 8. Invitations : un tiers ne lit ni ne crée d'invitation pour T1
SELECT pg_temp.as_user('d6000000-0000-4000-8000-000000000006');
DO $$
DECLARE n int;
BEGIN
  SELECT count(*) INTO n FROM public.entreprise_invitations; IF n<>0 THEN RAISE EXCEPTION 'BRECHE : lecture des invitations'; END IF;
  BEGIN INSERT INTO public.entreprise_invitations (entreprise_id,email) VALUES ('e1000000-0000-4000-8000-000000000001','out@t');
    RAISE EXCEPTION 'BRECHE : un tiers s''invite dans T1';
  EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
END $$;
RESET ROLE;

-- 9. Intégrité : les données de T1 et T2 sont intactes après toutes les attaques
DO $$
BEGIN
  IF (SELECT count(*) FROM public.employees WHERE entreprise_id='e1000000-0000-4000-8000-000000000001' AND salaire_base=500000)<>1
     OR (SELECT count(*) FROM public.employees WHERE entreprise_id='e2000000-0000-4000-8000-000000000002' AND salaire_base=700000)<>1
     OR (SELECT count(*) FROM public.bulletins_mois)<>2
     OR (SELECT nom FROM public.entreprises WHERE id='e1000000-0000-4000-8000-000000000001')<>'T1'
  THEN RAISE EXCEPTION 'BRECHE : données altérées après la batterie d''attaques'; END IF;
END $$;
SELECT 'ATTAQUES BLOQUEES' AS resultat;
