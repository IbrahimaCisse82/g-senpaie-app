-- Remise à zéro du compte démo : réservée à demo@g-senpaie.app, au plus une fois par 24 h, conserve les salariés DEMO-%.
\set ON_ERROR_STOP on
INSERT INTO auth.users (id, email) VALUES
  ('de000000-0000-4000-8000-000000000001','demo@g-senpaie.app'),('de000000-0000-4000-8000-000000000002','autre@t');
CREATE FUNCTION pg_temp.as_user(u text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN PERFORM set_config('request.jwt.claim.sub', u, false); EXECUTE 'SET ROLE authenticated'; END $$;

SELECT pg_temp.as_user('de000000-0000-4000-8000-000000000001');
INSERT INTO public.entreprises (id,user_id,nom) VALUES ('ee000000-0000-4000-8000-000000000001','de000000-0000-4000-8000-000000000001','Démo');
INSERT INTO public.employees (entreprise_id,user_id,matricule,prenom,nom,salaire_base,date_entree) VALUES
  ('ee000000-0000-4000-8000-000000000001','de000000-0000-4000-8000-000000000001','DEMO-001','A','A',100000,'2020-01-01'),
  ('ee000000-0000-4000-8000-000000000001','de000000-0000-4000-8000-000000000001','TEST-001','B','B',100000,'2020-01-01');
INSERT INTO public.contrats (entreprise_id,user_id,matricule,type,date_debut) VALUES
  ('ee000000-0000-4000-8000-000000000001','de000000-0000-4000-8000-000000000001','TEST-001','CDI','2026-01-01');
RESET ROLE;

-- Un autre utilisateur ne peut pas l'appeler
SELECT pg_temp.as_user('de000000-0000-4000-8000-000000000002');
DO $$ BEGIN
  BEGIN PERFORM public.reinitialiser_compte_demo(); RAISE EXCEPTION 'BRECHE : un autre compte a réinitialisé la démo';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;

-- Le compte démo : première fois = true, efface le non-démo ; seconde fois (< 24 h) = false
SELECT pg_temp.as_user('de000000-0000-4000-8000-000000000001');
DO $$ BEGIN
  IF NOT public.reinitialiser_compte_demo() THEN RAISE EXCEPTION 'la réinitialisation aurait dû s''exécuter'; END IF;
  IF (SELECT count(*) FROM public.contrats) <> 0 THEN RAISE EXCEPTION 'contrats non effacés'; END IF;
  IF (SELECT count(*) FROM public.employees WHERE matricule = 'TEST-001') <> 0 THEN RAISE EXCEPTION 'salarié non démo non effacé'; END IF;
  IF (SELECT count(*) FROM public.employees WHERE matricule = 'DEMO-001') <> 1 THEN RAISE EXCEPTION 'salarié démo supprimé à tort'; END IF;
  IF public.reinitialiser_compte_demo() THEN RAISE EXCEPTION 'la limite de 24 h n''est pas respectée'; END IF;
END $$;
RESET ROLE;
SELECT 'DEMO REINITIALISABLE' AS resultat;
