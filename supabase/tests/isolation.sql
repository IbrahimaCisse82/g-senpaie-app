-- Cloisonnement : un utilisateur ne voit et ne modifie jamais les données d'une autre entreprise,
-- et ne peut pas s'attribuer lui-même un rôle. Toute anomalie lève une exception (la CI échoue).
\set ON_ERROR_STOP on
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated;

INSERT INTO auth.users (id, email) VALUES
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test'), ('bbbbbbbb-0000-4000-8000-000000000002', 'b@test'),
  ('cccccccc-0000-4000-8000-000000000003', 'c@test');

CREATE FUNCTION pg_temp.connecte(u text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN PERFORM set_config('request.jwt.claim.sub', u, false); EXECUTE 'SET ROLE authenticated'; END $$;

-- A crée son entreprise et un salarié
SELECT pg_temp.connecte('aaaaaaaa-0000-4000-8000-000000000001');
INSERT INTO public.entreprises (id, user_id, nom) VALUES ('a0000000-0000-4000-8000-00000000000a', 'aaaaaaaa-0000-4000-8000-000000000001', 'Entreprise A');
RESET ROLE;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.entreprise_members WHERE entreprise_id = 'a0000000-0000-4000-8000-00000000000a' AND user_id = 'aaaaaaaa-0000-4000-8000-000000000001' AND role = 'admin')
  THEN RAISE EXCEPTION 'ECHEC : le créateur de l''entreprise n''est pas administrateur'; END IF;
END $$;

SELECT pg_temp.connecte('aaaaaaaa-0000-4000-8000-000000000001');
INSERT INTO public.employees (entreprise_id, user_id, matricule, prenom, nom, salaire_base, date_entree)
VALUES ('a0000000-0000-4000-8000-00000000000a', 'aaaaaaaa-0000-4000-8000-000000000001', 'A-001', 'Awa', 'Diop', 300000, '2020-01-01');
RESET ROLE;

-- B (autre entreprise) ne voit rien de A
SELECT pg_temp.connecte('bbbbbbbb-0000-4000-8000-000000000002');
DO $$
DECLARE n int;
BEGIN
  SELECT count(*) INTO n FROM public.employees WHERE entreprise_id = 'a0000000-0000-4000-8000-00000000000a';
  IF n <> 0 THEN RAISE EXCEPTION 'ECHEC : B lit % salarié(s) de A', n; END IF;
  SELECT count(*) INTO n FROM public.entreprises WHERE id = 'a0000000-0000-4000-8000-00000000000a';
  IF n <> 0 THEN RAISE EXCEPTION 'ECHEC : B voit l''entreprise de A'; END IF;

  UPDATE public.employees SET salaire_base = 1 WHERE entreprise_id = 'a0000000-0000-4000-8000-00000000000a';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'ECHEC : B modifie % salarié(s) de A', n; END IF;

  DELETE FROM public.employees WHERE entreprise_id = 'a0000000-0000-4000-8000-00000000000a';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'ECHEC : B supprime % salarié(s) de A', n; END IF;

  BEGIN
    INSERT INTO public.employees (entreprise_id, user_id, matricule, prenom, nom, salaire_base, date_entree)
    VALUES ('a0000000-0000-4000-8000-00000000000a', 'bbbbbbbb-0000-4000-8000-000000000002', 'B-INTRUS', 'X', 'Y', 1, '2020-01-01');
    RAISE EXCEPTION 'ECHEC : B crée un salarié chez A';
  EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;

  BEGIN
    INSERT INTO public.entreprise_members (entreprise_id, user_id, role)
    VALUES ('a0000000-0000-4000-8000-00000000000a', 'bbbbbbbb-0000-4000-8000-000000000002', 'admin');
    RAISE EXCEPTION 'ECHEC : B s''est ajouté administrateur de A';
  EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
END $$;
RESET ROLE;

-- Un salarié (rôle employe) rattaché à A ne peut ni lire les autres fiches ni modifier
INSERT INTO public.entreprise_members (entreprise_id, user_id, role) VALUES ('a0000000-0000-4000-8000-00000000000a', 'cccccccc-0000-4000-8000-000000000003', 'employe');
SELECT pg_temp.connecte('cccccccc-0000-4000-8000-000000000003');
DO $$
DECLARE n int;
BEGIN
  SELECT count(*) INTO n FROM public.employees;
  IF n <> 0 THEN RAISE EXCEPTION 'ECHEC : un salarié non rattaché à une fiche lit % fiche(s)', n; END IF;
  UPDATE public.employees SET salaire_base = 1;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'ECHEC : un salarié modifie % fiche(s)', n; END IF;
END $$;
RESET ROLE;


-- ===== Journal d'audit et archivage =====
-- Les écritures de A ont été consignées, avec leur auteur.
DO $$
DECLARE n int;
BEGIN
  SELECT count(*) INTO n FROM public.audit_log WHERE entreprise_id = 'a0000000-0000-4000-8000-00000000000a' AND table_name = 'employees' AND action = 'INSERT' AND user_id = 'aaaaaaaa-0000-4000-8000-000000000001';
  IF n < 1 THEN RAISE EXCEPTION 'ECHEC audit : création du salarié non consignée'; END IF;
END $$;

-- A archive le salarié : action ARCHIVE, archived_by posé par la base ; le client ne peut pas le falsifier
SELECT pg_temp.connecte('aaaaaaaa-0000-4000-8000-000000000001');
UPDATE public.employees SET archived_at = now(), archived_by = 'bbbbbbbb-0000-4000-8000-000000000002' WHERE matricule = 'A-001';
DELETE FROM public.employees WHERE matricule = 'A-001';  -- plus de suppression : doit ne rien supprimer
DO $$
DECLARE n int; a text;
BEGIN
  SELECT count(*) INTO n FROM public.employees WHERE matricule = 'A-001';
  IF n <> 1 THEN RAISE EXCEPTION 'ECHEC : la fiche archivée a été supprimée physiquement'; END IF;
  SELECT count(*) INTO n FROM public.employees WHERE matricule = 'A-001' AND archived_at IS NOT NULL AND archived_by = 'aaaaaaaa-0000-4000-8000-000000000001';
  IF n <> 1 THEN RAISE EXCEPTION 'ECHEC : archived_by falsifiable par le client'; END IF;
  SELECT count(*) INTO n FROM public.audit_log WHERE action = 'ARCHIVE' AND table_name = 'employees';
  IF n <> 1 THEN RAISE EXCEPTION 'ECHEC audit : archivage non consigné (%)', n; END IF;
  -- A (admin) lit son journal
  SELECT count(*) INTO n FROM public.audit_log;
  IF n < 2 THEN RAISE EXCEPTION 'ECHEC audit : l''administrateur ne lit pas son journal'; END IF;
END $$;

-- Le journal est immuable, même pour l'administrateur de l'entreprise
DO $$
DECLARE n int;
BEGIN
  UPDATE public.audit_log SET action = 'X';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'ECHEC audit : % ligne(s) du journal modifiées', n; END IF;
  DELETE FROM public.audit_log;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'ECHEC audit : % ligne(s) du journal supprimées', n; END IF;
  BEGIN
    INSERT INTO public.audit_log (entreprise_id, action, table_name) VALUES ('a0000000-0000-4000-8000-00000000000a', 'FAUX', 'employees');
    RAISE EXCEPTION 'ECHEC audit : écriture directe dans le journal';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;

-- Même le propriétaire de la table (ou la clé service) est bloqué par le trigger
DO $$
BEGIN
  BEGIN DELETE FROM public.audit_log; RAISE EXCEPTION 'ECHEC audit : suppression par le propriétaire';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN UPDATE public.audit_log SET apres = NULL; RAISE EXCEPTION 'ECHEC audit : modification par le propriétaire';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN TRUNCATE public.audit_log; RAISE EXCEPTION 'ECHEC audit : TRUNCATE par le propriétaire';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;

-- B ne lit pas le journal de A ; le salarié (rôle employe) de A ne lit aucun journal
SELECT pg_temp.connecte('bbbbbbbb-0000-4000-8000-000000000002');
DO $$ DECLARE n int; BEGIN
  SELECT count(*) INTO n FROM public.audit_log WHERE entreprise_id = 'a0000000-0000-4000-8000-00000000000a';
  IF n <> 0 THEN RAISE EXCEPTION 'ECHEC audit : B lit % ligne(s) du journal de A', n; END IF;
END $$;
RESET ROLE;
SELECT pg_temp.connecte('cccccccc-0000-4000-8000-000000000003');
DO $$ DECLARE n int; BEGIN
  SELECT count(*) INTO n FROM public.audit_log;
  IF n <> 0 THEN RAISE EXCEPTION 'ECHEC audit : un salarié lit % ligne(s) du journal', n; END IF;
END $$;
RESET ROLE;


-- ===== Quota IA : la limite est appliquée, le compteur n'est pas accessible aux clients =====
SELECT pg_temp.connecte('aaaaaaaa-0000-4000-8000-000000000001');
DO $$
DECLARE r1 boolean; r2 boolean; r3 boolean; n int;
BEGIN
  r1 := public.consommer_quota_ia(2); r2 := public.consommer_quota_ia(2); r3 := public.consommer_quota_ia(2);
  IF NOT (r1 AND r2 AND NOT r3) THEN RAISE EXCEPTION 'ECHEC quota IA : % % % (attendu t t f)', r1, r2, r3; END IF;
  SELECT count(*) INTO n FROM public.ai_usage;  -- RLS sans politique : aucune ligne visible
  IF n <> 0 THEN RAISE EXCEPTION 'ECHEC quota IA : le compteur est lisible par un client (% lignes)', n; END IF;
END $$;
RESET ROLE;

SELECT 'ISOLATION OK' AS resultat;
