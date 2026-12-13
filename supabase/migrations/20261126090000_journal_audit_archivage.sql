-- Journal d'audit immuable + archivage des salariés (plus de suppression physique via l'API).
--
-- Audit : chaque INSERT / UPDATE / DELETE sur les tables métier est consigné par un trigger SECURITY DEFINER,
-- quel que soit le client (application, SQL, clé service). Le journal n'a aucune politique d'écriture et un trigger
-- refuse tout UPDATE / DELETE / TRUNCATE : même un administrateur de l'entreprise ne peut ni l'effacer ni le réécrire.
-- Pas de clé étrangère vers entreprises : le journal survit à la suppression d'une entreprise.

CREATE TABLE IF NOT EXISTS public.audit_log (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  entreprise_id uuid        NOT NULL,
  user_id       uuid,
  action        text        NOT NULL,
  table_name    text        NOT NULL,
  row_id        text,
  avant         jsonb,
  apres         jsonb,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_log_entreprise_date_idx ON public.audit_log (entreprise_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS audit_log_entreprise_table_idx ON public.audit_log (entreprise_id, table_name);

ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff lit le journal" ON public.audit_log;
CREATE POLICY "Staff lit le journal" ON public.audit_log FOR SELECT TO authenticated
USING (public.is_member_any(entreprise_id, ARRAY['admin','drh','comptable']::public.app_role[]));

REVOKE ALL ON public.audit_log FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.audit_log TO authenticated;

-- Immuabilité : bloque toute modification, y compris pour le propriétaire de la table via l'API.
CREATE OR REPLACE FUNCTION public.audit_log_immuable()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Le journal d''audit est immuable (% refusé)', TG_OP USING ERRCODE = 'insufficient_privilege';
END; $$;

DROP TRIGGER IF EXISTS trg_audit_log_immuable ON public.audit_log;
CREATE TRIGGER trg_audit_log_immuable BEFORE UPDATE OR DELETE ON public.audit_log
FOR EACH ROW EXECUTE FUNCTION public.audit_log_immuable();
DROP TRIGGER IF EXISTS trg_audit_log_immuable_truncate ON public.audit_log;
CREATE TRIGGER trg_audit_log_immuable_truncate BEFORE TRUNCATE ON public.audit_log
FOR EACH STATEMENT EXECUTE FUNCTION public.audit_log_immuable();

-- Trigger générique : ne conserve que les colonnes modifiées pour un UPDATE.
CREATE OR REPLACE FUNCTION public.audit_row()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_old jsonb := CASE WHEN TG_OP IN ('UPDATE','DELETE') THEN to_jsonb(OLD) END;
  v_new jsonb := CASE WHEN TG_OP IN ('INSERT','UPDATE') THEN to_jsonb(NEW) END;
  v_ref jsonb := COALESCE(v_new, v_old);
  v_ent uuid;
  v_action text := TG_OP;
  v_avant jsonb := v_old;
  v_apres jsonb := v_new;
  k text;
BEGIN
  v_ent := CASE WHEN TG_TABLE_NAME = 'entreprises' THEN (v_ref->>'id')::uuid ELSE (v_ref->>'entreprise_id')::uuid END;
  IF v_ent IS NULL THEN RETURN NULL; END IF;

  IF TG_OP = 'UPDATE' THEN
    v_avant := '{}'::jsonb; v_apres := '{}'::jsonb;
    FOR k IN SELECT jsonb_object_keys(v_new) LOOP
      IF k <> 'updated_at' AND (v_old->k) IS DISTINCT FROM (v_new->k) THEN
        v_avant := v_avant || jsonb_build_object(k, v_old->k);
        v_apres := v_apres || jsonb_build_object(k, v_new->k);
      END IF;
    END LOOP;
    IF v_apres = '{}'::jsonb THEN RETURN NULL; END IF;  -- rien de métier n'a changé
    IF TG_TABLE_NAME = 'employees' AND v_apres ? 'archived_at' THEN
      v_action := CASE WHEN v_new->>'archived_at' IS NOT NULL THEN 'ARCHIVE' ELSE 'RESTORE' END;
    END IF;
  END IF;

  -- Les logos (images en base64) alourdiraient inutilement le journal.
  IF v_avant ? 'logo' THEN v_avant := jsonb_set(v_avant, '{logo}', '"[image]"'); END IF;
  IF v_apres ? 'logo' THEN v_apres := jsonb_set(v_apres, '{logo}', '"[image]"'); END IF;

  INSERT INTO public.audit_log (entreprise_id, user_id, action, table_name, row_id, avant, apres)
  VALUES (v_ent, auth.uid(), v_action, TG_TABLE_NAME, v_ref->>'id', v_avant, v_apres);
  RETURN NULL;
END; $$;

REVOKE ALL ON FUNCTION public.audit_row() FROM PUBLIC, anon, authenticated;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['employees','payroll_params','entreprises','entreprise_members','conges','contrats',
                           'avances_pret','bulletins_mois','payroll_history','conventions','convention_categories'] LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS trg_audit ON public.%I', t);
      EXECUTE format('CREATE TRIGGER trg_audit AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.audit_row()', t);
    END IF;
  END LOOP;
END $$;

-- Archivage des salariés : l'historique de paie et les bulletins figés restent rattachés à une fiche existante.
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS archived_by uuid;
CREATE INDEX IF NOT EXISTS employees_entreprise_actifs_idx ON public.employees (entreprise_id) WHERE archived_at IS NULL;

DROP POLICY IF EXISTS "DRH delete employees" ON public.employees;
REVOKE DELETE ON public.employees FROM authenticated, anon;
-- (la suppression d'une entreprise continue de supprimer ses salariés : les actions référentielles s'exécutent en propriétaire)

-- Un salarié archivé n'accède plus à son espace.
DROP POLICY IF EXISTS "Employee views self" ON public.employees;
CREATE POLICY "Employee views self" ON public.employees FOR SELECT TO authenticated
USING (auth_user_id = auth.uid() AND archived_at IS NULL AND public.is_member_of(entreprise_id));

-- archived_by est renseigné côté base, jamais par le client.
CREATE OR REPLACE FUNCTION public.employees_archive_par()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.archived_at IS NULL THEN NEW.archived_by := NULL;
  ELSIF TG_OP = 'INSERT' OR OLD.archived_at IS NULL THEN NEW.archived_by := auth.uid();
  ELSE NEW.archived_by := OLD.archived_by; NEW.archived_at := OLD.archived_at; END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS trg_employees_archive_par ON public.employees;
CREATE TRIGGER trg_employees_archive_par BEFORE INSERT OR UPDATE ON public.employees
FOR EACH ROW EXECUTE FUNCTION public.employees_archive_par();

-- Les données de démonstration sont les seules fiches supprimables physiquement (le DELETE direct est retiré).
CREATE OR REPLACE FUNCTION public.supprimer_donnees_demo(p_entreprise uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE n integer;
BEGIN
  IF NOT public.is_member_any(p_entreprise, ARRAY['admin','drh']::public.app_role[]) THEN
    RAISE EXCEPTION 'Droits insuffisants' USING ERRCODE = 'insufficient_privilege';
  END IF;
  DELETE FROM public.employees WHERE entreprise_id = p_entreprise AND matricule LIKE 'DEMO-%';
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END; $$;
REVOKE ALL ON FUNCTION public.supprimer_donnees_demo(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.supprimer_donnees_demo(uuid) TO authenticated;
