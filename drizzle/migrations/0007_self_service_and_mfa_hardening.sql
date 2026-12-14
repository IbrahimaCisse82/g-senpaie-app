CREATE OR REPLACE FUNCTION public.bloquer_auto_modification() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE mon_mat text;
BEGIN
  IF auth.uid() IS NULL OR public.is_member_of(NEW.entreprise_id, 'admin') THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME = 'employees' THEN
    IF NEW.auth_user_id = auth.uid() OR (TG_OP = 'UPDATE' AND OLD.auth_user_id = auth.uid()) THEN
      RAISE EXCEPTION 'Vous ne pouvez pas modifier votre propre fiche salarié' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;
  mon_mat := public.my_matricule(NEW.entreprise_id);
  IF mon_mat IS NULL OR NEW.matricule IS DISTINCT FROM mon_mat THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME = 'conges' AND TG_OP = 'INSERT' AND NEW.statut = 'demande' AND NEW.type <> 'reprise_solde' THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Vous ne pouvez pas enregistrer vos propres données de paie ou de congés' USING ERRCODE = '42501';
END $$;

CREATE TRIGGER bloquer_auto_modif_employees BEFORE INSERT OR UPDATE ON public.employees FOR EACH ROW EXECUTE FUNCTION public.bloquer_auto_modification();
CREATE TRIGGER bloquer_auto_modif_bulletins BEFORE INSERT OR UPDATE ON public.bulletins_mois FOR EACH ROW EXECUTE FUNCTION public.bloquer_auto_modification();
CREATE TRIGGER bloquer_auto_modif_conges BEFORE INSERT OR UPDATE ON public.conges FOR EACH ROW EXECUTE FUNCTION public.bloquer_auto_modification();

DROP POLICY IF EXISTS "Admins write params" ON public.payroll_params;
CREATE POLICY "Admins write params" ON public.payroll_params FOR ALL TO authenticated
  USING (public.is_member_of(entreprise_id, 'admin')) WITH CHECK (public.is_member_of(entreprise_id, 'admin'));

CREATE OR REPLACE FUNCTION public.mfa_satisfait() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
  SELECT coalesce(auth.jwt()->>'aal','aal1') = 'aal2'
    OR NOT EXISTS (SELECT 1 FROM auth.mfa_factors f WHERE f.user_id = auth.uid() AND f.status = 'verified')
$$;

CREATE POLICY "mfa requis employees" ON public.employees AS RESTRICTIVE FOR ALL TO authenticated USING (public.mfa_satisfait()) WITH CHECK (public.mfa_satisfait());
CREATE POLICY "mfa requis bulletins" ON public.bulletins_mois AS RESTRICTIVE FOR ALL TO authenticated USING (public.mfa_satisfait()) WITH CHECK (public.mfa_satisfait());
CREATE POLICY "mfa requis payroll" ON public.payroll_history AS RESTRICTIVE FOR ALL TO authenticated USING (public.mfa_satisfait()) WITH CHECK (public.mfa_satisfait());