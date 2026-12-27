import { useEffect, useRef, useState, useCallback, useMemo, lazy, Suspense } from "react";
import { Logo } from "@/components/senpaie/Logo";
import { confirmer } from "@/lib/dialog";
import { Navigate, Link } from "react-router-dom";
import type { Employee, PayrollResult, Convention } from "@/lib/payroll";
import { calculerPaie, fmt, MOIS } from "@/lib/payroll";
import { NAV_ITEMS, NAV_GROUPES, ASSISTANT_IA_ACTIF, DEFAULT_CONVENTIONS, type TabId } from "@/lib/constants";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useAvances, retenueDuMois } from "@/hooks/useAvances";
import { useConfirmationMotDePasse } from "@/components/senpaie/ConfirmerMotDePasse";
import { useCatalogueOfficiel, ajouterConventionOfficielle } from "@/hooks/useCatalogueConventions";
import { conventionsVisibles, conventionsAChoisir, cleConvention } from "@/lib/conventionsOfficielles";
import { useEmployees, useEntreprise, usePayrollParams, useConventions, usePayrollHistory } from "@/hooks/useSupabaseData";
import { useEntrepriseCtx, ROLE_LABEL, type AppRole } from "@/hooks/useEntrepriseContext";
import { useConges, useContrats } from "@/hooks/useRH";
import { useIsMobile } from "@/hooks/use-mobile";
import { useTheme } from "@/hooks/useTheme";
import { Dashboard } from "@/components/senpaie/Dashboard";
import { EmployeeList } from "@/components/senpaie/EmployeeList";
import { EmployeeForm } from "@/components/senpaie/EmployeeForm";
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
import { PaieDuMoisCard } from "@/components/senpaie/PaieDuMoisCard";
import { NotificationCenter } from "@/components/senpaie/NotificationCenter";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { employeeSchema, entrepriseSchema, formatZodError } from "@/lib/validation";
import { buildAlerts } from "@/lib/alerts";
import { usePlatformAdmin } from "@/hooks/usePlatformAdmin";
import { useSuspension } from "@/hooks/useSuspension";
import { AnnoncesBanner } from "@/components/AnnoncesBanner";
import { SecuritePage } from "@/components/senpaie/SecuritePage";
import { AuditPage } from "@/components/senpaie/AuditPage";
import { DEMO_EMPLOYEES, isDemoEmployee } from "@/lib/demoData";
import { sansContratValide } from "@/lib/contratValide";
import { figerBulletinsMois, solderEcheancesRetenues } from "@/lib/cloture";
import { resteVariables, remiseAZeroVariables, ELEMENTS_VARIABLES } from "@/lib/payroll";
import { EmployeePortal } from "@/components/senpaie/EmployeePortal";
import { estCompteDemo } from "@/lib/demo";

const Index = () => {
  const { user, loading: authLoading, signOut } = useAuth();
  const { entrepriseId, role, loading: entLoading } = useEntrepriseCtx();
  const { employees, archived, saveEmployee, archiveEmployee, restoreEmployee, removeDemoEmployees, loading: empLoading } = useEmployees(user?.id, entrepriseId);
  const { entreprise, saveEntreprise, uploadLogo } = useEntreprise(user?.id, entrepriseId);
  const { isAdmin: isPlatformAdmin } = usePlatformAdmin(user?.id);
  const { suspension } = useSuspension(user?.id);
  const { params, saveParams, resetParams, suivreOfficiels, officielsDisponibles } = usePayrollParams(user?.id, entrepriseId);
  const { conventions: toutesConventions, saveConvention, deleteConvention, saveCategory, deleteCategory, refetch: refetchConventions } = useConventions(user?.id, entrepriseId);
  const catalogueOfficiel = useCatalogueOfficiel();
  // L'entreprise ne voit que sa convention activée (+ ses conventions propres et celles de ses salariés)
  const officielles = useMemo(() => catalogueOfficiel ?? DEFAULT_CONVENTIONS, [catalogueOfficiel]);
  const conventions = useMemo(
    () => conventionsVisibles(toutesConventions, [...officielles, ...DEFAULT_CONVENTIONS], entreprise.conventionCollective, [...employees, ...archived].map((e) => e.convention)),
    [toutesConventions, officielles, entreprise.conventionCollective, employees, archived],
  );
  const conventionsChoix = useMemo(() => conventionsAChoisir(officielles, toutesConventions), [officielles, toutesConventions]);
  const { history, saveSnapshot, deleteSnapshot } = usePayrollHistory(user?.id, entrepriseId);
  const { conges } = useConges(user?.id, entrepriseId);
  const { contrats, loading: contratsLoading, refetch: refetchContrats } = useContrats(user?.id, entrepriseId);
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
  // Toute modification de paramètres est validée par la ressaisie du mot de passe (sauf compte démo / sans mot de passe)
  const { demander: demanderMdp, dialogue: dialogueMdp } = useConfirmationMotDePasse(user, compteDemo);
  // Démo partagée : remise à zéro au plus une fois par 24 h (côté base) ; si elle a eu lieu, on recharge les données affichées
  const demoReinit = useRef(false);
  useEffect(() => {
    if (!compteDemo || !entrepriseId || demoReinit.current) return;
    demoReinit.current = true;
    supabase.rpc("reinitialiser_compte_demo" as never).then(({ data, error }) => {
      if (!error && data === true) window.location.reload();
    });
  }, [compteDemo, entrepriseId]);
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

  if (!user) return <Navigate to="/landing" replace />;
  if (suspension?.suspendue) return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6 font-mono">
      <div className="max-w-md bg-card border border-destructive rounded-lg p-6 text-center">
        <div className="text-3xl mb-2">⏸️</div>
        <h1 className="text-lg font-extrabold mb-2">Compte suspendu</h1>
        <p className="text-muted-foreground text-[13px] mb-1">L'accès de votre entreprise à G-SenPaie est suspendu.</p>
        {suspension.motif && <p className="text-[13px] mb-1">Motif : {suspension.motif}</p>}
        <p className="text-muted-foreground text-[12px] mb-4">Vos données sont conservées. Contactez le support pour rétablir l'accès : contact@g-senpaie.online</p>
        <button onClick={signOut} className="px-4 py-2 bg-transparent border border-destructive text-destructive rounded-lg font-bold text-[12px] cursor-pointer">Déconnexion</button>
      </div>
    </div>
  );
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
      const erreur = await figerBulletinsMois(entrepriseId, mois, annee, allPaies);
      if (erreur) { showToast("⚠️ Bulletins non archivés : " + erreur); return; }
    }
    // Les échéances retenues sur les bulletins figés sont marquées payées ; une avance entièrement remboursée est soldée
    if (await solderEcheancesRetenues(avances, mois, annee)) await refreshAvances();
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
    // Les contrats créés ou modifiés dans leur page doivent compter tout de suite pour la règle « pas de bulletin sans contrat valide »
    if (tab === "contrats") void refetchContrats();
    setTab(id);
    if (isMobile) setSidebarOpen(false);
  };

  const sidebarContent = (
    <>
      <div className="px-5 pt-5 pb-4 border-b border-border flex items-start justify-between gap-2">
        <div>
          <Logo className="h-8" />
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
        {isPlatformAdmin && <Link to="/backoffice" className="block w-full text-center px-3 py-1.5 bg-secondary text-foreground rounded-lg text-[11px] font-bold border border-border hover:bg-accent transition-colors">🛠️ Backoffice</Link>}
        <button onClick={signOut} className="w-full px-3 py-1.5 bg-transparent border border-destructive text-destructive rounded-lg text-[11px] font-bold cursor-pointer hover:bg-destructive/10 transition-colors">
          🚪 Déconnexion
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-background text-foreground font-sans text-[13px]">
      <AnnoncesBanner />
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
          <Logo className="h-7" />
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
                headerSlot={<>
                  {canWriteEmployees && !contratsLoading && history.length > 0 && (() => {
                    const d = new Date();
                    return (
                      <PaieDuMoisCard
                        moisLabel={MOIS[d.getMonth()]} annee={d.getFullYear()} nbSalaries={employees.length}
                        nbSansContrat={sansContratValide(employees, contrats, d.getMonth(), d.getFullYear(), isDemoEmployee).length}
                        moisCloture={history.some((h) => h.mois === d.getMonth() && h.annee === d.getFullYear())}
                        onGoTo={handleTabChange} onCloturer={handleSaveSnapshot}
                      />
                    );
                  })()}
                  {canWriteEmployees && !contratsLoading ? (
                    <OnboardingChecklist
                      entrepriseId={entrepriseId}
                      entrepriseComplete={Boolean(entreprise.nom && entreprise.ninea)}
                      conventionChoisie={Boolean(entreprise.conventionCollective)}
                      nbSalaries={employees.length}
                      nbSansContrat={sansContratValide(employees, contrats, new Date().getMonth(), new Date().getFullYear(), (m) => isDemoEmployee(m)).length}
                      nbMoisClotures={history.length}
                      hasDemo={hasDemo}
                      demoBusy={demoBusy}
                      onGoTo={handleTabChange}
                      onLoadDemo={handleLoadDemo}
                      onRemoveDemo={handleRemoveDemo}
                    />
                  ) : null}
                </>}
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
                onSaveConvention={(cc, isNew) => demanderMdp("enregistrer la convention", () => saveConvention(cc, isNew))}
                onDeleteConvention={(id) => demanderMdp("supprimer la convention", () => deleteConvention(id))}
                onSaveCategory={(cid, cat, isNew) => demanderMdp("enregistrer la catégorie", () => saveCategory(cid, cat, isNew))}
                onDeleteCategory={(id) => demanderMdp("supprimer la catégorie", () => deleteCategory(id))}
                showToast={showToast}
                userId={user.id}
                entrepriseId={entrepriseId}
                onRefresh={refetchConventions}
                canEdit={canWriteEmployees}
                conventionChoisie={entreprise.conventionCollective}
                confirmer={demanderMdp}
              />
            )}
            {activeTab === "entreprise" && (
              <EntreprisePage
                entreprise={entreprise}
                conventions={conventionsChoix}
                onSave={async (d) => {
                  const parsed = entrepriseSchema.safeParse(d);
                  if (!parsed.success) {
                    showToast("⚠️ " + formatZodError(parsed.error).split("\n")[0]);
                    return;
                  }
                  await demanderMdp("enregistrer la fiche entreprise", async () => {
                    await saveEntreprise(d);
                    // Activation : la convention choisie est ajoutée à l'entreprise si elle n'y est pas encore
                    const choisie = d.conventionCollective;
                    if (choisie && user?.id && entrepriseId && !toutesConventions.some((c) => cleConvention(c.nom) === cleConvention(choisie))) {
                      const cc = conventionsChoix.find((c) => cleConvention(c.nom) === cleConvention(choisie));
                      if (cc) { try { await ajouterConventionOfficielle(user.id, entrepriseId, cc); await refetchConventions(); } catch { showToast("⚠️ Convention non ajoutée : réessayez"); } }
                    }
                    showToast("✅ Entreprise enregistrée");
                  });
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
            {activeTab === "parametres" && <Parametres params={params} suivreOfficiels={suivreOfficiels} officielsDisponibles={officielsDisponibles} onSave={(p, suivre) => demanderMdp("enregistrer les paramètres", async () => { await saveParams(p, suivre); showToast("✅ Paramètres enregistrés"); })} onReset={() => demanderMdp("réinitialiser les paramètres", async () => { await resetParams(); showToast("↺ Paramètres réinitialisés"); })} bulletinTemplateId={bulletinTemplateId} onBulletinTemplateChange={(id) => demanderMdp("changer le modèle de bulletin", () => handleTemplateChange(id))} />}
            </div>
          </Suspense>
        )}
      </main>

      {dialogueMdp}
      {showForm && (
        <Modal title={showForm === "new" ? "➕ Nouvel Employé" : `✏️ Modifier — ${(showForm as Employee).prenom} ${(showForm as Employee).nom}`} onClose={() => setShowForm(null)} width={740}>
          <EmployeeForm initial={showForm === "new" ? null : showForm as Employee} onSave={handleSaveEmp} onClose={() => setShowForm(null)} existingMats={employees.map((e) => e.matricule)} archivedMats={archived.map((e) => e.matricule)} conventions={conventions} conventionParDefaut={entreprise.conventionCollective} />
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
