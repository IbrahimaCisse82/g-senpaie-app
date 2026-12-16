import { useEffect, useRef, useState, useCallback, lazy, Suspense } from "react";
import { confirmer } from "@/lib/dialog";
import { Navigate } from "react-router-dom";
import type { Employee, PayrollResult, Convention } from "@/lib/payroll";
import { calculerPaie, fmt, MOIS } from "@/lib/payroll";
import { NAV_ITEMS, NAV_GROUPES, ASSISTANT_IA_ACTIF, type TabId } from "@/lib/constants";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useAvances, retenueDuMois } from "@/hooks/useAvances";
import { useEmployees, useEntreprise, usePayrollParams, useConventions, usePayrollHistory } from "@/hooks/useSupabaseData";
import { useEntrepriseCtx, ROLE_LABEL, type AppRole } from "@/hooks/useEntrepriseContext";
import { useConges, useContrats } from "@/hooks/useRH";
import { useIsMobile } from "@/hooks/use-mobile";
import { useTheme } from "@/hooks/useTheme";
import { Dashboard } from "@/components/senpaie/Dashboard";
import { EmployeeList, EmployeeForm } from "@/components/senpaie/EmployeeList";
const BulletinModal = lazy(() => import("@/components/senpaie/BulletinModal").then((m) => ({ default: m.BulletinModal })));
const ClotureMoisPanel = lazy(() => import("@/components/senpaie/ClotureMoisPanel"));
const Parametres = lazy(() => import("@/components/senpaie/Parametres").then((m) => ({ default: m.Parametres })));
import { SaisieMoisPage } from "@/components/senpaie/SaisieMoisPage";
const Simulateur = lazy(() => import("@/components/senpaie/Simulateur").then((m) => ({ default: m.Simulateur })));
const CotisationsTable = lazy(() => import("@/components/senpaie/CotisationsTable").then((m) => ({ default: m.CotisationsTable })));
const RapportCotisationsModal = lazy(() => import("@/components/senpaie/RapportCotisationsModal").then((m) => ({ default: m.RapportCotisationsModal })));
const HistoriquePage = lazy(() => import("@/components/senpaie/HistoriquePage"));
const TendancesPage = lazy(() => import("@/components/senpaie/TendancesPage").then((m) => ({ default: m.TendancesPage })));
const ConventionsPage = lazy(() => import("@/components/senpaie/ConventionsPage").then((m) => ({ default: m.ConventionsPage })));
const EntreprisePage = lazy(() => import("@/components/senpaie/EntreprisePage").then((m) => ({ default: m.EntreprisePage })));
const DeclarationsPage = lazy(() => import("@/components/senpaie/DeclarationsPage").then((m) => ({ default: m.DeclarationsPage })));
const CongesPage = lazy(() => import("@/components/senpaie/CongesPage").then((m) => ({ default: m.CongesPage })));
const SortiesPage = lazy(() => import("@/components/senpaie/SortiesPage").then((m) => ({ default: m.SortiesPage })));
const ContratsPage = lazy(() => import("@/components/senpaie/ContratsPage").then((m) => ({ default: m.ContratsPage })));
const EquipePage = lazy(() => import("@/components/senpaie/EquipePage").then((m) => ({ default: m.EquipePage })));
const AssistantPage = lazy(() => import("@/components/senpaie/AssistantPage").then((m) => ({ default: m.AssistantPage })));
const AvancesPage = lazy(() => import("@/components/senpaie/AvancesPage").then((m) => ({ default: m.AvancesPage })));
import { Modal } from "@/components/senpaie/Modal";
import { OnboardingChecklist } from "@/components/senpaie/OnboardingChecklist";
import { NotificationCenter } from "@/components/senpaie/NotificationCenter";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { employeeSchema, entrepriseSchema, formatZodError } from "@/lib/validation";
import { buildAlerts } from "@/lib/alerts";
import { SecuritePage } from "@/components/senpaie/SecuritePage";
import { AuditPage } from "@/components/senpaie/AuditPage";
import { DEMO_EMPLOYEES, isDemoEmployee } from "@/lib/demoData";
import { sansContratValide } from "@/lib/contratValide";
import { resteVariables, remiseAZeroVariables, ELEMENTS_VARIABLES } from "@/lib/payroll";
import { EmployeePortal } from "@/components/senpaie/EmployeePortal";
import { estCompteDemo } from "@/lib/demo";

const Index = () => {
  const { user, loading: authLoading, signOut } = useAuth();
  const { entrepriseId, role, loading: entLoading } = useEntrepriseCtx();
  const { employees, archived, saveEmployee, archiveEmployee, restoreEmployee, removeDemoEmployees, loading: empLoading } = useEmployees(user?.id, entrepriseId);
  const { entreprise, saveEntreprise, uploadLogo } = useEntreprise(user?.id, entrepriseId);
  const { params, saveParams, resetParams } = usePayrollParams(user?.id, entrepriseId);
  const { conventions, saveConvention, deleteConvention, saveCategory, deleteCategory } = useConventions(user?.id, entrepriseId);
  const { history, saveSnapshot, deleteSnapshot } = usePayrollHistory(user?.id, entrepriseId);
  const { conges } = useConges(user?.id, entrepriseId);
  const { contrats, loading: contratsLoading } = useContrats(user?.id, entrepriseId);
  const { avances, refetch: refreshAvances } = useAvances(entrepriseId);
  const isMobile = useIsMobile();
  const { theme, toggleTheme } = useTheme();

  const [tab, setTab] = useState<TabId>("dashboard");
  const [showBulletin, setShowBulletin] = useState<Employee | null>(null);
  const [showForm, setShowForm] = useState<"new" | Employee | null>(null);
  const [showDel, setShowDel] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showRapport, setShowRapport] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const bulletinTemplateId = entreprise.bulletinTemplate || "classique";

  // Role-based nav gating
  // Matrice d'habilitations (CDC §1). « equipe » = Admin uniquement.
  const ALLOWED_TABS: Record<AppRole, TabId[]> = {
    admin: NAV_ITEMS.map((n) => n.id),
    drh: NAV_ITEMS.filter((n) => n.id !== "equipe").map((n) => n.id),
    comptable: ["dashboard", "employes", "cotisations", "declarations", "historique", "tendances", "avances", "assistant", "audit", "securite"],
    manager: ["dashboard", "employes", "conges", "assistant", "securite"],
    employe: [],
  };
  const allowedTabs = (role ? ALLOWED_TABS[role] : NAV_ITEMS.map((n) => n.id)).filter((t) => ASSISTANT_IA_ACTIF || t !== "assistant");
  const navItems = NAV_ITEMS.filter((n) => allowedTabs.includes(n.id));
  const activeTab: TabId = allowedTabs.includes(tab) ? tab : "dashboard";
  // Les avances créées ou soldées dans « Avances & prêts » doivent se refléter aussitôt sur les nets
  useEffect(() => { if (activeTab !== "avances") refreshAvances(); }, [activeTab]); // eslint-disable-line react-hooks/exhaustive-deps
  // Écriture employés : Admin & DRH uniquement (aligné sur les politiques RLS)
  const canWriteEmployees = role === "admin" || role === "drh";

  const handleTemplateChange = async (id: string) => {
    const updated = { ...entreprise, bulletinTemplate: id };
    await saveEntreprise(updated);
    showToast("✅ Modèle de bulletin mis à jour");
  };

  const showToast = useCallback((msg: string) => { setToast(msg); setTimeout(() => setToast(""), 2500); }, []);

  // Compte de démonstration : les salariés d'exemple sont chargés automatiquement à la première ouverture
  const compteDemo = estCompteDemo(user?.email);
  const demoChargee = useRef(false);
  useEffect(() => {
    if (!compteDemo || empLoading || !entrepriseId || employees.length > 0 || demoChargee.current) return;
    demoChargee.current = true;
    (async () => { for (const emp of DEMO_EMPLOYEES) await saveEmployee(emp, true); })();
  }, [compteDemo, empLoading, entrepriseId, employees.length, saveEmployee]);

  if (authLoading || entLoading) return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="text-primary text-lg font-bold animate-pulse font-mono">Chargement…</div>
    </div>
  );

  if (!user) return <Navigate to="/auth" replace />;
  if (role === "employe" && entrepriseId) return (
    <EmployeePortal userId={user.id} entrepriseId={entrepriseId} employee={employees[0]} params={params} entreprise={entreprise} templateId={bulletinTemplateId} onSignOut={signOut} />
  );

  // Les échéances d'avances/prêts du mois en cours sont retenues sur le net (module Avances & prêts)
  const moisCourant = new Date().getMonth() + 1, anneeCourante = new Date().getFullYear();
  const allPaies = employees.map((e) => {
    const emp = { ...e, retenueEcheances: e.dbId ? retenueDuMois(avances, e.dbId, moisCourant, anneeCourante) : 0 };
    return { ...emp, paie: calculerPaie(emp, params) };
  });
  const filtered = allPaies.filter((e) => `${e.prenom} ${e.nom} ${e.matricule} ${e.fonction}`.toLowerCase().includes(search.toLowerCase()));
  const totaux = {
    brut: allPaies.reduce((s, e) => s + e.paie.brut, 0),
    net: allPaies.reduce((s, e) => s + e.paie.net, 0),
    ch: allPaies.reduce((s, e) => s + e.paie.chargesPat, 0),
    mass: allPaies.reduce((s, e) => s + e.paie.masse, 0),
  };

  const alerts = buildAlerts(allPaies, totaux, conges, contrats);
  const hasDemo = employees.some((e) => isDemoEmployee(e.matricule));

  const handleLoadDemo = async () => {
    setDemoBusy(true);
    try {
      for (const emp of DEMO_EMPLOYEES) {
        if (employees.some((e) => e.matricule === emp.matricule)) continue;
        await saveEmployee(emp, true);
      }
      showToast("🧪 Données de démo chargées");
    } finally {
      setDemoBusy(false);
    }
  };

  const handleRemoveDemo = async () => {
    setDemoBusy(true);
    try {
      await removeDemoEmployees();
      showToast("🗑 Données de démo supprimées");
    } finally {
      setDemoBusy(false);
    }
  };

  const handleSaveEmp = async (emp: Employee) => {
    const parsed = employeeSchema.safeParse(emp);
    if (!parsed.success) {
      showToast("⚠️ " + formatZodError(parsed.error).split("\n")[0]);
      return;
    }
    const isNew = !employees.some((e) => e.matricule === emp.matricule);
    if (isNew && archived.some((e) => e.matricule === emp.matricule)) {
      showToast(`⚠️ Le matricule ${emp.matricule} appartient à une fiche archivée : restaurez-la ou choisissez un autre matricule`);
      return;
    }
    await saveEmployee(emp, isNew);
    setShowForm(null);
    showToast("✅ Employé enregistré");
  };

  const handleDelEmp = async (mat: string) => {
    await archiveEmployee(mat);
    setShowDel(null);
    showToast("📦 Employé archivé (restaurable depuis « Archivés »)");
  };

  const handleImportEmps = async (emps: Employee[]) => {
    let ok = 0;
    const archives: string[] = [];
    for (const emp of emps) {
      const parsed = employeeSchema.safeParse(emp);
      if (!parsed.success) continue;
      if (archived.some((a) => a.matricule === emp.matricule)) { archives.push(emp.matricule); continue; }
      await saveEmployee(emp, true);
      ok++;
    }
    showToast(archives.length
      ? `⚠️ ${ok} importé(s) ; ${archives.length} ignoré(s) car archivés : ${archives.slice(0, 3).join(", ")}${archives.length > 3 ? "…" : ""}`
      : `✅ ${ok} employé(s) importé(s)`);
  };

  /**
   * Clôture unique du mois (tableau de bord et page Entreprise) :
   * 1. archive les totaux, 2. fige un bulletin par salarié (bulletins_mois),
   * 3. remet à zéro les éléments variables du mois pour qu'ils ne soient pas repris le mois suivant.
   */
  const handleSaveSnapshot = async () => {
    const now = new Date();
    const mois = now.getMonth(), annee = now.getFullYear();
    // Un mois déjà clôturé est verrouillé : les variables ont été remises à zéro, régénérer fausserait les bulletins figés
    if (entrepriseId) {
      const { count } = await supabase.from("bulletins_mois").select("id", { count: "exact", head: true })
        .eq("entreprise_id", entrepriseId).eq("mois", mois).eq("annee", annee);
      if ((count || 0) > 0 || history.some((h) => h.mois === mois && h.annee === annee)) {
        showToast(`🔒 ${MOIS[mois]} ${annee} est déjà clôturé. Rouvrez-le depuis le tableau de bord pour le refaire.`);
        return;
      }
    }
    // Aucun bulletin sans contrat valide : la clôture est refusée tant qu'un salarié n'en a pas
    if (contratsLoading) { showToast("⏳ Chargement des contrats en cours, réessayez dans un instant."); return; }
    const sansContrat = sansContratValide(allPaies, contrats, mois, annee, isDemoEmployee);
    if (sansContrat.length) {
      showToast(`⛔ Clôture impossible : pas de contrat valide en ${MOIS[mois]} ${annee} pour ${sansContrat.map((e) => `${e.prenom} ${e.nom}`).join(", ")}. Créez ou prolongez leur contrat dans « Contrats ».`);
      return;
    }
    if (!(await confirmer(`Clôturer ${MOIS[mois]} ${annee} et figer ${allPaies.length} bulletin(s) ?\nLes absences, heures supplémentaires et paniers saisis seront remis à zéro pour le mois suivant.`))) return;
    await saveSnapshot(mois, annee, totaux, allPaies.length);
    if (entrepriseId && allPaies.length) {
      const payload = allPaies.map((e) => ({
        entreprise_id: entrepriseId, mois, annee,
        matricule: e.matricule,
        nom_complet: `${e.prenom} ${e.nom}`,
        email: e.email?.trim() || null,
        brut: Math.round(e.paie.brut),
        net: Math.round(e.paie.net),
        // Montants figés + éléments variables saisis ce mois-là (heures, paniers…) pour réafficher le bulletin à l'identique
        data: JSON.parse(JSON.stringify({ ...e.paie, variables: Object.fromEntries(ELEMENTS_VARIABLES.map((k) => [k, e[k] || 0])) })),
        statut_envoi: e.email?.trim() ? "en_attente" : "sans_email",
      }));
      const { error } = await supabase.from("bulletins_mois").upsert(payload as never, { onConflict: "entreprise_id,mois,annee,matricule" });
      if (error) { showToast("⚠️ Bulletins non archivés : " + error.message); return; }
    }
    // Les échéances retenues sur les bulletins figés sont marquées payées ; une avance entièrement remboursée est soldée
    const echeancesRetenues = avances.filter((a) => a.statut === "en_cours")
      .flatMap((a) => a.echeances.filter((ec) => ec.statut === "en_attente" && ec.mois === mois + 1 && ec.annee === annee).map((ec) => ({ ec, a })));
    if (echeancesRetenues.length) {
      await supabase.from("echeances_avance").update({ statut: "paye" } as never).in("id", echeancesRetenues.map((x) => x.ec.id));
      const soldees = [...new Set(echeancesRetenues.map((x) => x.a))].filter((a) =>
        a.echeances.every((ec) => ec.statut === "paye" || echeancesRetenues.some((x) => x.ec.id === ec.id)));
      if (soldees.length) await supabase.from("avances_pret").update({ statut: "solde" } as never).in("id", soldees.map((a) => a.id));
      await refreshAvances();
    }
    const aRemettre = employees.filter((e) => resteVariables(e));
    for (const e of aRemettre) await saveEmployee(remiseAZeroVariables(e), false);
    showToast(`💾 ${MOIS[mois]} ${annee} clôturé · ${allPaies.length} bulletin(s) figés${aRemettre.length ? ` · ${aRemettre.length} fiche(s) remise(s) à zéro` : ""}`);
  };

  const handleReopenMonth = async (mois: number, annee: number) => {
    await deleteSnapshot(mois, annee);
    if (entrepriseId) {
      await supabase.from("bulletins_mois").delete().eq("entreprise_id", entrepriseId).eq("mois", mois).eq("annee", annee);
    }
    showToast(`🔓 ${MOIS[mois]} ${annee} rouvert : ressaisissez les absences et heures supplémentaires du mois avant de le clôturer à nouveau`);
  };

  const handleTabChange = (id: TabId) => {
    setTab(id);
    if (isMobile) setSidebarOpen(false);
  };

  const sidebarContent = (
    <>
      <div className="px-5 pt-5 pb-4 border-b border-border flex items-start justify-between gap-2">
        <div>
          <div className="text-primary text-[17px] font-black tracking-[3px]">G-SENPAIE</div>
          <div className="text-muted-foreground text-[10px] mt-1 tracking-wider">GESTION DE LA PAIE</div>
        </div>
        {!isMobile && <NotificationCenter alerts={alerts} align="left" />}
      </div>
      <nav className="flex-1 py-2.5 overflow-y-auto">
        {navItems.map((n, i) => (
          <div key={n.id}>
          {(i === 0 || NAV_GROUPES[navItems[i - 1].id] !== NAV_GROUPES[n.id]) && (
            <div className="px-5 pt-3 pb-1 text-[9px] font-black tracking-[2px] text-muted-foreground/70 uppercase">{NAV_GROUPES[n.id]}</div>
          )}
          <button onClick={() => handleTabChange(n.id)}
            className={`group w-full text-left px-5 py-3 border-none cursor-pointer text-xs flex items-center justify-between transition-all duration-200 ${
              activeTab === n.id
                ? "bg-primary/10 text-primary border-l-[3px] border-l-primary"
                : "text-muted-foreground border-l-[3px] border-l-transparent hover:bg-secondary hover:text-foreground hover:translate-x-0.5"
            }`}>
            <span className="flex items-center gap-2.5"><span className="inline-block transition-transform duration-200 group-hover:scale-110">{n.icon}</span>{n.label}</span>
            {n.id === "employes" && <span className="bg-primary text-primary-foreground rounded-full px-2 py-0.5 text-[10px] font-black">{employees.length}</span>}
            {n.id === "conventions" && <span className="bg-primary text-primary-foreground rounded-full px-2 py-0.5 text-[10px] font-black">{conventions.length}</span>}
          </button>
          </div>
        ))}
      </nav>
      <div className="px-5 py-3.5 border-t border-border space-y-2">
        <button onClick={toggleTheme} className="w-full px-3 py-1.5 bg-secondary text-foreground rounded-lg text-[11px] font-bold cursor-pointer border border-border hover:bg-accent transition-colors flex items-center justify-center gap-2">
          {theme === "dark" ? "☀️ Mode clair" : "🌙 Mode sombre"}
        </button>
        <div className="text-muted-foreground text-[10px] truncate">{user.email}</div>
        {role && <div className="text-primary text-[10px] font-bold uppercase">{ROLE_LABEL[role]}</div>}
        <button onClick={signOut} className="w-full px-3 py-1.5 bg-transparent border border-destructive text-destructive rounded-lg text-[11px] font-bold cursor-pointer hover:bg-destructive/10 transition-colors">
          🚪 Déconnexion
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-background text-foreground font-mono text-[13px]">
      {toast && (
        <div className="fixed top-5 right-5 bg-card border border-primary rounded-lg px-5 py-3 text-primary font-bold z-[9999] animate-in fade-in">
          {toast}
        </div>
      )}

      {/* Mobile header */}
      {isMobile && (
        <header className="fixed top-0 left-0 right-0 h-14 bg-sidebar border-b border-border flex items-center justify-between px-4 z-[100]">
          <button onClick={() => setSidebarOpen(true)} className="text-foreground bg-transparent border-none cursor-pointer text-xl p-1">
            ☰
          </button>
          <div className="text-primary text-[15px] font-black tracking-[2px]">G-SENPAIE</div>
          <NotificationCenter alerts={alerts} />
        </header>
      )}

      {/* Mobile sidebar via Sheet */}
      {isMobile && (
        <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
          <SheetContent side="left" className="w-[260px] p-0 bg-sidebar flex flex-col">
            <SheetTitle className="sr-only">Menu de navigation</SheetTitle>
            {sidebarContent}
          </SheetContent>
        </Sheet>
      )}

      {/* Desktop sidebar */}
      {!isMobile && (
        <aside className="fixed left-0 top-0 bottom-0 w-[220px] bg-sidebar border-r border-border flex flex-col z-[100]">
          {sidebarContent}
        </aside>
      )}

      <main className={`${isMobile ? "pt-14 px-3 pb-5" : "ml-[220px] p-7"} min-h-screen`}>
        {compteDemo && (
          <div className="mb-4 rounded-lg border border-primary bg-primary/10 px-4 py-2.5 text-[12px] flex flex-wrap items-center justify-between gap-2">
            <span>🧪 <strong>Compte de démonstration</strong> — données fictives, partagées entre tous les visiteurs. N'y saisissez aucune donnée réelle.</span>
            <button onClick={signOut} className="px-3 py-1 bg-primary text-primary-foreground rounded-md font-bold text-[11px] cursor-pointer border-none">Créer mon compte</button>
          </div>
        )}
        {empLoading ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-primary animate-pulse">Chargement des données…</div>
          </div>
        ) : (
          <Suspense fallback={<div className="flex items-center justify-center h-64"><div className="text-primary animate-pulse">Chargement du module…</div></div>}>
            <div key={activeTab} className="animate-fade-in">
            {activeTab === "dashboard" && (
              <Dashboard
                allPaies={allPaies}
                totaux={totaux}
                history={history}
                conges={conges}
                contrats={contrats}
                onSaveSnapshot={handleSaveSnapshot}
                onReopenMonth={handleReopenMonth}
                headerSlot={
                  <OnboardingChecklist
                    entreprise={entreprise}
                    employeesCount={employees.length}
                    conventionsCount={conventions.length}
                    historyCount={history.length}
                    hasDemo={hasDemo}
                    demoBusy={demoBusy}
                    onGoTo={handleTabChange}
                    onLoadDemo={handleLoadDemo}
                    onRemoveDemo={handleRemoveDemo}
                  />
                }
              />
            )}
            {activeTab === "employes" && (
              <EmployeeList employees={filtered} search={search} onSearchChange={setSearch}
                onAdd={() => setShowForm("new")} onEdit={(emp) => setShowForm(emp)}
                onDelete={(mat) => setShowDel(mat)} onBulletin={(emp) => {
                  const d = new Date();
                  if (!contratsLoading && sansContratValide([emp], contrats, d.getMonth(), d.getFullYear(), isDemoEmployee).length) {
                    showToast(`⛔ Aucun bulletin pour ${emp.prenom} ${emp.nom} : pas de contrat valide en ${MOIS[d.getMonth()]} ${d.getFullYear()}. Créez-le dans « Contrats ».`);
                    return;
                  }
                  setShowBulletin(emp);
                }}
                canWrite={canWriteEmployees}
                tous={allPaies} archived={archived} onRestore={async (m) => { await restoreEmployee(m); showToast("♻️ Employé restauré"); }}
                onImport={canWriteEmployees ? handleImportEmps : undefined} />
            )}
            {activeTab === "saisie" && <SaisieMoisPage employees={employees} params={params} canWrite={canWriteEmployees} onSave={async (e) => { await saveEmployee(e, false); }} />}
            {activeTab === "cotisations" && <CotisationsTable allPaies={allPaies} totaux={totaux} onOpenRapport={() => setShowRapport(true)} />}
            {activeTab === "tendances" && <TendancesPage allPaies={allPaies} totaux={totaux} history={history} />}
            {activeTab === "historique" && <HistoriquePage entrepriseId={entrepriseId} entrepriseNom={entreprise?.nom ?? ""} employees={employees} params={params} entreprise={entreprise} templateId={bulletinTemplateId} canImport={role === "admin" || role === "drh" || role === "comptable" || !role} />}
            {activeTab === "simulateur" && <Simulateur params={params} />}
            {activeTab === "assistant" && <AssistantPage />}
            {activeTab === "conges" && (
              <CongesPage
                userId={user.id}
                entrepriseId={entrepriseId}
                employees={employees}
                canWrite={role !== "comptable"}
                onApplyAbsences={canWriteEmployees ? async (emp) => { await saveEmployee(emp, false); } : undefined}
                showToast={showToast}
              />
            )}
            {activeTab === "contrats" && <ContratsPage userId={user.id} entrepriseId={entrepriseId} employees={employees} entreprise={entreprise} />}
            {activeTab === "declarations" && <DeclarationsPage employees={employees} params={params} entreprise={entreprise} history={history}
              canEdit={canWriteEmployees} onSaveEmployee={(e) => saveEmployee(e, false)} />}
            {activeTab === "sorties" && <SortiesPage userId={user.id} entrepriseId={entrepriseId} employees={employees} params={params} entreprise={entreprise} />}
            {activeTab === "avances" && <AvancesPage entrepriseId={entrepriseId} employees={employees} />}
            {activeTab === "securite" && <SecuritePage />}
            {activeTab === "audit" && <AuditPage entrepriseId={entrepriseId} userId={user.id} />}
            {activeTab === "equipe" && <EquipePage userId={user.id} userEmail={user.email || ""} entrepriseId={entrepriseId} role={role} />}
            {activeTab === "conventions" && (
              <ConventionsPage
                conventions={conventions}
                onSaveConvention={saveConvention}
                onDeleteConvention={deleteConvention}
                onSaveCategory={saveCategory}
                onDeleteCategory={deleteCategory}
                showToast={showToast}
              />
            )}
            {activeTab === "entreprise" && (
              <EntreprisePage
                entreprise={entreprise}
                onSave={async (d) => {
                  const parsed = entrepriseSchema.safeParse(d);
                  if (!parsed.success) {
                    showToast("⚠️ " + formatZodError(parsed.error).split("\n")[0]);
                    return;
                  }
                  await saveEntreprise(d);
                  showToast("✅ Entreprise enregistrée");
                }}
                onUploadLogo={uploadLogo}
              />
            )}
            {activeTab === "entreprise" && (
              <ClotureMoisPanel
                entrepriseId={entrepriseId}
                allPaies={allPaies}
                onCloseMonth={handleSaveSnapshot}
                canClose={role === "admin" || role === "drh" || role === "comptable"}
              />
            )}
            {activeTab === "parametres" && <Parametres params={params} onSave={async (p) => { await saveParams(p); showToast("✅ Paramètres enregistrés"); }} onReset={async () => { await resetParams(); showToast("↺ Paramètres réinitialisés"); }} bulletinTemplateId={bulletinTemplateId} onBulletinTemplateChange={handleTemplateChange} />}
            </div>
          </Suspense>
        )}
      </main>

      {showForm && (
        <Modal title={showForm === "new" ? "➕ Nouvel Employé" : `✏️ Modifier — ${(showForm as Employee).prenom} ${(showForm as Employee).nom}`} onClose={() => setShowForm(null)} width={740}>
          <EmployeeForm initial={showForm === "new" ? null : showForm as Employee} onSave={handleSaveEmp} onClose={() => setShowForm(null)} existingMats={employees.map((e) => e.matricule)} archivedMats={archived.map((e) => e.matricule)} conventions={conventions} />
        </Modal>
      )}
      <Suspense fallback={null}>
        {showBulletin && <BulletinModal emp={showBulletin} params={params} entreprise={entreprise} templateId={bulletinTemplateId} avances={avances} onClose={() => setShowBulletin(null)} />}
        {showRapport && <RapportCotisationsModal entrepriseId={entrepriseId} employees={employees} params={params} entreprise={entreprise} onClose={() => setShowRapport(false)} />}
      </Suspense>
      {showDel && (
        <Modal title="📦 Archiver l'employé" onClose={() => setShowDel(null)} width={420}>
          <p className="text-foreground mb-5">
            Archiver <strong className="text-destructive">{employees.find((e) => e.matricule === showDel)?.prenom} {employees.find((e) => e.matricule === showDel)?.nom}</strong> ? La fiche, ses bulletins et l'historique de paie sont conservés ; le salarié sort des listes, des calculs et de son espace. Action réversible.
          </p>
          <div className="flex gap-3 justify-end">
            <button onClick={() => setShowDel(null)} className="px-4 py-2 bg-transparent border border-muted-foreground text-muted-foreground rounded-lg font-bold text-[13px] cursor-pointer">Annuler</button>
            <button onClick={() => handleDelEmp(showDel)} className="px-4 py-2 bg-destructive text-foreground rounded-lg font-bold text-[13px] cursor-pointer border-none">Archiver</button>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default Index;
