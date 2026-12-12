CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT _user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role); $$;

CREATE OR REPLACE FUNCTION public.my_matricule(_entreprise_id uuid)
 RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT e.matricule FROM public.employees e
  WHERE e.auth_user_id = auth.uid() AND e.entreprise_id = _entreprise_id
    AND EXISTS (SELECT 1 FROM public.entreprise_members m WHERE m.entreprise_id = _entreprise_id AND m.user_id = auth.uid())
  LIMIT 1 $$;

DROP POLICY "Employee views self" ON public.employees;
CREATE POLICY "Employee views self" ON public.employees FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid() AND public.is_member_of(entreprise_id));

DROP POLICY "salarie voit ses bulletins" ON public.bulletins_mois;
CREATE POLICY "salarie voit ses bulletins" ON public.bulletins_mois FOR SELECT TO authenticated
  USING (public.is_member_of(entreprise_id) AND matricule = public.my_matricule(entreprise_id));

DROP POLICY "Staff view coworkers" ON public.entreprise_members;

CREATE OR REPLACE FUNCTION public.is_own_avance(_avance_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT EXISTS (SELECT 1 FROM public.avances_pret a JOIN public.employees e ON e.id = a.employee_id
  WHERE a.id = _avance_id AND e.auth_user_id = auth.uid()) $$;

CREATE OR REPLACE FUNCTION public.is_own_employee(_employee_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT EXISTS (SELECT 1 FROM public.employees e WHERE e.id = _employee_id AND e.auth_user_id = auth.uid()) $$;

DROP POLICY "RH gerent avances" ON public.avances_pret;
CREATE POLICY "RH voient avances" ON public.avances_pret FOR SELECT TO authenticated
  USING (public.is_member_any(entreprise_id, ARRAY['admin','drh','comptable']::app_role[]));
CREATE POLICY "RH gerent avances" ON public.avances_pret FOR ALL TO authenticated
  USING (public.is_member_any(entreprise_id, ARRAY['admin','drh','comptable']::app_role[]) AND NOT public.is_own_employee(employee_id))
  WITH CHECK (public.is_member_any(entreprise_id, ARRAY['admin','drh','comptable']::app_role[]) AND NOT public.is_own_employee(employee_id));

DROP POLICY "RH gerent echeances" ON public.echeances_avance;
CREATE POLICY "RH voient echeances" ON public.echeances_avance FOR SELECT TO authenticated
  USING (public.is_member_any(entreprise_id, ARRAY['admin','drh','comptable']::app_role[]));
CREATE POLICY "RH gerent echeances" ON public.echeances_avance FOR ALL TO authenticated
  USING (public.is_member_any(entreprise_id, ARRAY['admin','drh','comptable']::app_role[]) AND NOT public.is_own_avance(avance_id))
  WITH CHECK (public.is_member_any(entreprise_id, ARRAY['admin','drh','comptable']::app_role[]) AND NOT public.is_own_avance(avance_id));