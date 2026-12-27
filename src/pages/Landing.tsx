import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { FONCTIONNALITES } from "@/data/fonctionnalites";

const STEPS = [
  { n: "1", title: "Créez votre entreprise", desc: "Inscription en 2 minutes. Renseignez votre convention collective et vos paramètres." },
  { n: "2", title: "Ajoutez vos salariés", desc: "Saisie simple de chaque fiche : contrat, salaire, catégorie, situation familiale." },
  { n: "3", title: "Lancez la paie du mois", desc: "Les bulletins sont calculés, vérifiés et envoyés. Vous clôturez le mois, c'est fait." },
];

type Plan = { nom: string; prix: number | null; salaries: string; users: string; features: string[]; cta: string; vedette?: boolean };

const PLANS: Plan[] = [
  { nom: "Découverte", prix: 0, salaries: "Jusqu'à 3 salariés", users: "1 utilisateur", features: ["Bulletins conformes", "Taux légaux à jour", "Export PDF"], cta: "Commencer gratuitement" },
  { nom: "Essentiel", prix: 15000, salaries: "Jusqu'à 15 salariés", users: "3 utilisateurs", features: ["Tout Découverte", "Congés, avances, prêts", "Envoi des bulletins par e-mail", "Support par e-mail"], cta: "Choisir Essentiel" },
  { nom: "Pro", prix: 40000, salaries: "Jusqu'à 50 salariés", users: "10 utilisateurs", features: ["Tout Essentiel", "Sorties et solde de tout compte", "Déclarations et exports", "Support prioritaire"], cta: "Choisir Pro", vedette: true },
  { nom: "Business", prix: 110000, salaries: "Jusqu'à 200 salariés", users: "Utilisateurs illimités", features: ["Tout Pro", "Multi-entreprises", "Interlocuteur dédié"], cta: "Choisir Business" },
  { nom: "Cabinet / Groupe", prix: null, salaries: "Plus de 200 salariés", users: "Sur mesure", features: ["Cabinets de paie", "Groupes d'entreprises", "Accompagnement à la mise en route"], cta: "Demander un devis" },
];

const COMPARE: [string, boolean[]][] = [
  ["Calcul IR, TRIMF, IPRES, CSS, CFCE", [true, true, true, true, true]],
  ["Taux légaux mis à jour", [true, true, true, true, true]],
  ["Congés, avances, prêts", [false, true, true, true, true]],
  ["Sorties et solde de tout compte", [false, false, true, true, true]],
  ["Déclarations et exports", [false, false, true, true, true]],
  ["Plusieurs entreprises", [false, false, false, true, true]],
];

const FAQ = [
  { q: "Les calculs sont-ils conformes à la loi sénégalaise ?", a: "Oui. G-SENPAIE applique le Code du travail, le Code général des impôts et les taux de l'IPRES, de la CSS et de la CFCE. Faites toujours valider vos paramètres par votre expert-comptable ou juriste, comme pour tout logiciel de paie." },
  { q: "Que se passe-t-il quand un taux légal change ?", a: "Nous mettons à jour les taux officiels sur la plateforme. Les entreprises qui suivent les taux officiels les reçoivent automatiquement, sans rien ressaisir. Vous pouvez aussi garder vos propres paramètres." },
  { q: "Comment payer mon abonnement ?", a: "Par Wave, Orange Money, Free Money ou carte bancaire. Le paiement en ligne arrive prochainement ; en attendant, la promotion de lancement est gratuite." },
  { q: "Puis-je annuler à tout moment ?", a: "Oui. Il n'y a pas d'engagement en paiement mensuel. En paiement annuel, vous bénéficiez de 20 % de réduction." },
  { q: "Mes données sont-elles protégées ?", a: "Les données de chaque entreprise sont isolées des autres, l'accès se fait par compte nominatif avec double authentification possible, et les actions sensibles sont journalisées." },
  { q: "Les prix incluent-ils la TVA ?", a: "Les prix affichés sont hors taxes." },
];

// Renseigner le numéro au format international sans « + » (ex. "221771234567") pour afficher le bouton WhatsApp.
const WHATSAPP = "221784752858";

const ECRANS = [
  { titre: "Tableau de bord", src: "/captures/tableau-de-bord.png", maxW: 1113, slug: "declarations" },
  { titre: "Saisie du mois", src: "/captures/saisie.png", maxW: 1113, slug: "bulletins", large: true },
  { titre: "Bulletin de paie", src: "/captures/bulletin.png", maxW: 739, slug: "bulletins" },
  { titre: "Contrats", src: "/captures/contrats.png", maxW: 705, slug: "contrats" },
  { titre: "Conventions collectives", src: "/captures/conventions.png", maxW: 1113, slug: "conventions-collectives" },
  { titre: "Déclarations IPRES / CSS", src: "/captures/declarations.png", maxW: 1113, slug: "declarations" },
  { titre: "Congés", src: "/captures/conges.png", maxW: 1113, slug: "conges-avances" },
  { titre: "Simulateur", src: "/captures/simulateur.png", maxW: 1113, slug: "taux-legaux", large: true },
];

const fcfa = (n: number) => n.toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ");

export default function Landing() {
  const { user, loading } = useAuth();
  const [annuel, setAnnuel] = useState(false);
  const [ouvert, setOuvert] = useState<number | null>(0);
  const [ecran, setEcran] = useState(0);

  if (loading) return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="text-primary text-lg font-bold animate-pulse">Chargement…</div>
    </div>
  );
  if (user) return <Navigate to="/" replace />;

  const btnPlein = "inline-block px-7 py-3 bg-primary text-primary-foreground rounded-lg font-bold text-sm hover:opacity-90 transition-opacity text-center";
  const btnContour = "inline-block px-7 py-3 border border-primary text-primary rounded-lg font-bold text-sm hover:bg-primary/10 transition-colors text-center";

  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      {/* Bandeau promo */}
      <div className="bg-primary text-primary-foreground text-center text-[11px] md:text-xs font-bold px-4 py-2">
        🎁 Offre de lancement : G-SENPAIE est gratuit jusqu'au 31 mars 2027, sans carte bancaire.
      </div>

      {/* Navigation */}
      <header className="border-b border-border sticky top-0 z-30 bg-background/90 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 md:px-6 py-3 flex items-center justify-between gap-2 md:gap-4">
          <span className="text-primary text-sm md:text-lg font-black tracking-[1px] md:tracking-[3px] whitespace-nowrap">G-SENPAIE</span>
          <nav className="hidden md:flex gap-6 text-[12px] text-muted-foreground">
            <a href="#fonctionnalites" className="hover:text-primary">Fonctionnalités</a>
            <a href="#fonctionnement" className="hover:text-primary">Comment ça marche</a>
            <a href="#tarifs" className="hover:text-primary">Tarifs</a>
            <a href="#conformite" className="hover:text-primary">Conformité</a>
            <a href="#faq" className="hover:text-primary">FAQ</a>
          </nav>
          <div className="flex gap-1.5 md:gap-2">
            <Link to="/auth" className="px-2.5 md:px-4 py-2 text-primary border border-primary rounded-lg text-[11px] md:text-[12px] font-bold hover:bg-primary/10 whitespace-nowrap">Connexion</Link>
            <Link to="/auth" className="px-2.5 md:px-4 py-2 bg-primary text-primary-foreground rounded-lg text-[11px] md:text-[12px] font-bold hover:opacity-90 whitespace-nowrap">Essai gratuit</Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-4 md:px-6 pt-14 md:pt-24 pb-10 text-center">
        <p className="inline-block text-[11px] font-bold text-primary border border-primary/40 rounded-full px-3 py-1 mb-5">
          🇸🇳 Logiciel de paie conçu pour le Sénégal
        </p>
        <h1 className="text-3xl md:text-5xl font-black leading-tight mb-5">
          Vos bulletins de paie,<br /><span className="text-primary">justes et prêts en quelques minutes</span>
        </h1>
        <p className="text-muted-foreground text-sm md:text-base max-w-2xl mx-auto mb-8 leading-relaxed">
          G-SENPAIE calcule les salaires, les cotisations sociales et l'impôt selon la législation sénégalaise, génère les bulletins et prépare vos déclarations. Pour les PME, les TPE et les cabinets comptables.
        </p>
        <div className="flex gap-3 justify-center flex-wrap">
          <Link to="/auth" className={btnPlein}>🚀 Essayer gratuitement</Link>
          <Link to="/auth?demo=1" className={btnContour}>🧪 Voir la démo</Link>
        </div>
        <p className="text-muted-foreground text-[11px] mt-4">Gratuit jusqu'au 31 mars 2027 · Sans carte bancaire · Données hébergées de façon sécurisée</p>
        <p className="text-muted-foreground text-[11px] mt-1">Inscription en 2 minutes avec votre e-mail ou votre compte Google. Ou découvrez d'abord la démo, sans inscription.</p>

        {/* Aperçu réel de l'application */}
        <div className="mt-12 max-w-4xl mx-auto bg-card border border-border rounded-2xl overflow-hidden shadow-2xl shadow-primary/10">
          <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-border bg-secondary/60">
            <span className="w-2.5 h-2.5 rounded-full bg-destructive/70" /><span className="w-2.5 h-2.5 rounded-full bg-[hsl(45,97%,56%)]/70" /><span className="w-2.5 h-2.5 rounded-full bg-primary/70" />
            <span className="ml-3 text-[10px] text-muted-foreground">g-senpaie.online</span>
          </div>
          <img src="/captures/tableau-de-bord.png" alt="Tableau de bord G-SENPAIE : masse salariale, brut, net et charges patronales" className="w-full h-auto max-h-[400px] object-cover object-top block" />
        </div>
        <p className="text-[10px] text-muted-foreground mt-3">Capture de l'application avec des données fictives.</p>
      </section>

      {/* Bande de confiance */}
      <section className="border-y border-border bg-card/40">
        <div className="max-w-6xl mx-auto px-4 md:px-6 py-5 flex flex-wrap justify-center gap-x-8 gap-y-2 text-[11px] text-muted-foreground font-bold">
          <span>✔ Code du travail sénégalais</span><span>✔ IPRES · CSS · CFCE</span><span>✔ IR · TRIMF</span><span>✔ 24 conventions collectives</span><span>✔ Développé à Dakar</span>
        </div>
      </section>

      {/* Vidéo de présentation */}
      <section id="video" className="scroll-mt-20 max-w-4xl mx-auto px-4 md:px-6 pt-16">
        <div className="text-center mb-6">
          <h2 className="text-2xl font-black mb-2">Découvrez G-SENPAIE en 1 minute</h2>
          <p className="text-muted-foreground text-sm">De la saisie du mois aux déclarations, un tour rapide de l'application.</p>
        </div>
        <div className="rounded-2xl overflow-hidden border border-border shadow-2xl shadow-primary/10 bg-card">
          <video controls preload="metadata" playsInline poster="/video/poster.jpg" className="w-full h-auto block aspect-video">
            <source src="/video/presentation.mp4" type="video/mp4" />
            Votre navigateur ne peut pas lire cette vidéo.
          </video>
        </div>
      </section>

      {/* Problème / solution */}
      <section className="max-w-6xl mx-auto px-4 md:px-6 py-16 grid md:grid-cols-2 gap-6">
        <div className="bg-card border border-border rounded-xl p-6">
          <h2 className="font-black text-base mb-3 text-destructive">Sans logiciel</h2>
          <ul className="space-y-2 text-xs text-muted-foreground leading-relaxed">
            <li>✗ Des jours de calcul sur tableur chaque mois</li>
            <li>✗ Des erreurs de cotisations, des redressements à la clé</li>
            <li>✗ Des taux et plafonds à suivre soi-même</li>
            <li>✗ Des bulletins à envoyer un par un</li>
          </ul>
        </div>
        <div className="bg-card border border-primary/40 rounded-xl p-6">
          <h2 className="font-black text-base mb-3 text-primary">Avec G-SENPAIE</h2>
          <ul className="space-y-2 text-xs text-muted-foreground leading-relaxed">
            <li>✔ Paie du mois calculée en quelques minutes</li>
            <li>✔ Cotisations et impôt appliqués sans oubli</li>
            <li>✔ Taux légaux tenus à jour pour vous</li>
            <li>✔ Bulletins PDF envoyés par e-mail en un clic</li>
          </ul>
        </div>
      </section>

      {/* Fonctionnalités */}
      <section id="fonctionnalites" className="scroll-mt-20 max-w-6xl mx-auto px-4 md:px-6 py-12">
        <div className="text-center mb-10">
          <h2 className="text-2xl font-black mb-2">Tout pour gérer la paie, rien de superflu</h2>
          <p className="text-muted-foreground text-sm">Des bulletins à la sortie d'un salarié, en un seul outil.</p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {FONCTIONNALITES.map((f) => (
            <Link key={f.slug} to={`/fonctionnalites/${f.slug}`} className="group bg-card border border-border rounded-xl p-5 hover:border-primary/60 hover:-translate-y-0.5 transition-all flex flex-col">
              <div className="text-2xl mb-3">{f.icon}</div>
              <h3 className="font-bold text-sm mb-2">{f.titre}</h3>
              <p className="text-muted-foreground text-xs leading-relaxed flex-1">{f.resume}</p>
              <span className="text-primary text-[11px] font-bold mt-4 group-hover:underline">En savoir plus →</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Aperçu de l'application */}
      <section className="max-w-4xl mx-auto px-4 md:px-6 py-12">
        <div className="text-center mb-6">
          <h2 className="text-2xl font-black mb-2">L'application en images</h2>
          <p className="text-muted-foreground text-sm">Cliquez sur un écran pour le voir en grand.</p>
        </div>
        <div className="flex flex-wrap justify-center gap-2 mb-5" role="tablist">
          {ECRANS.map((e, i) => (
            <button key={e.src} role="tab" aria-selected={ecran === i} onClick={() => setEcran(i)}
              className={`px-3 py-2 rounded-lg text-[11px] font-bold border transition-colors ${ecran === i ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground hover:text-foreground hover:border-primary/40"}`}>
              {e.titre}
            </button>
          ))}
        </div>
        <a href={ECRANS[ecran].src} target="_blank" rel="noreferrer" className="block border border-border rounded-xl overflow-hidden bg-card hover:border-primary/50 transition-colors">
          <img src={ECRANS[ecran].src} alt={ECRANS[ecran].titre} style={{ maxWidth: ECRANS[ecran].maxW }} className={`block mx-auto w-full ${"large" in ECRANS[ecran] ? "h-auto" : "h-[420px] md:h-[460px] object-cover object-top"}`} />
        </a>
        <div className="flex justify-between items-center mt-3 text-xs">
          <span className="text-muted-foreground">Capture de l'application, données fictives.</span>
          <Link to={`/fonctionnalites/${ECRANS[ecran].slug}`} className="text-primary font-bold hover:underline">En savoir plus →</Link>
        </div>
      </section>

      {/* Comment ça marche */}
      <section id="fonctionnement" className="scroll-mt-20 max-w-6xl mx-auto px-4 md:px-6 py-16">
        <h2 className="text-2xl font-black text-center mb-10">Prêt en trois étapes</h2>
        <div className="grid md:grid-cols-3 gap-6">
          {STEPS.map((s) => (
            <div key={s.n} className="text-center">
              <div className="w-12 h-12 mx-auto rounded-full bg-primary text-primary-foreground font-black flex items-center justify-center mb-3">{s.n}</div>
              <h3 className="font-bold text-sm mb-1">{s.title}</h3>
              <p className="text-muted-foreground text-xs leading-relaxed max-w-xs mx-auto">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Tarifs */}
      <section id="tarifs" className="scroll-mt-20 max-w-6xl mx-auto px-4 md:px-6 py-16">
        <div className="text-center mb-8">
          <h2 className="text-2xl font-black mb-2">Des tarifs simples, selon la taille de votre équipe</h2>
          <p className="text-muted-foreground text-sm mb-5">Toutes les offres incluent le calcul conforme et les taux à jour. Prix en FCFA par mois, hors taxes.</p>
          <div className="inline-flex border border-border rounded-lg overflow-hidden text-xs font-bold">
            <button onClick={() => setAnnuel(false)} className={`px-4 py-2 ${!annuel ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>Mensuel</button>
            <button onClick={() => setAnnuel(true)} className={`px-4 py-2 ${annuel ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>Annuel · −20 %</button>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {PLANS.map((p) => (
            <div key={p.nom} className={`relative bg-card rounded-xl p-5 flex flex-col border ${p.vedette ? "border-primary shadow-lg shadow-primary/10" : "border-border"}`}>
              {p.vedette && <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap bg-primary text-primary-foreground text-[10px] font-black px-3 py-1 rounded-full">Recommandé</span>}
              <h3 className="font-black text-sm mb-1">{p.nom}</h3>
              <div className="mb-3 min-h-[3.2rem]">
                {p.prix === null ? <div className="text-lg font-black">Sur devis</div>
                  : p.prix === 0 ? <div className="text-2xl font-black">Gratuit</div>
                  : <>
                    <div className="text-xl xl:text-2xl font-black whitespace-nowrap">{fcfa(annuel ? Math.round(p.prix * 0.8) : p.prix)} <span className="text-[10px] font-normal text-muted-foreground">F/mois</span></div>
                    {annuel && <div className="text-[10px] text-muted-foreground">facturé {fcfa(Math.round(p.prix * 0.8) * 12)} F par an</div>}
                  </>}
              </div>
              <div className="text-xs font-bold">{p.salaries}</div>
              <div className="text-xs text-muted-foreground mb-3">{p.users}</div>
              <ul className="space-y-1.5 text-[11px] text-muted-foreground mb-5 flex-1">
                {p.features.map((f) => <li key={f}>✔ {f}</li>)}
              </ul>
              {p.prix === null
                ? <a href="mailto:contact@g-senpaie.online?subject=Devis%20G-SENPAIE" className={btnContour}>{p.cta}</a>
                : <Link to="/auth" className={p.vedette ? btnPlein : btnContour}>{p.cta}</Link>}
            </div>
          ))}
        </div>
        <p className="text-center text-xs text-primary font-bold mt-6">🎁 Promotion de lancement : toutes les offres sont gratuites jusqu'au 31 mars 2027.</p>

        <div className="mt-10 overflow-x-auto">
          <table className="w-full min-w-[560px] text-xs border border-border rounded-xl overflow-hidden">
            <thead className="bg-secondary">
              <tr><th className="text-left p-3">Fonctionnalité</th>{PLANS.map((p) => <th key={p.nom} className="p-3 text-center">{p.nom}</th>)}</tr>
            </thead>
            <tbody>
              {COMPARE.map(([nom, v]) => (
                <tr key={nom} className="border-t border-border">
                  <td className="p-3">{nom}</td>
                  {v.map((ok, i) => <td key={i} className={`p-3 text-center ${ok ? "text-primary" : "text-muted-foreground"}`}>{ok ? "✔" : "—"}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Conformité */}
      <section id="conformite" className="scroll-mt-20 max-w-6xl mx-auto px-4 md:px-6 py-16">
        <div className="text-center mb-8">
          <h2 className="text-2xl font-black mb-2">Une paie conforme, et vérifiable</h2>
          <p className="text-muted-foreground text-sm max-w-2xl mx-auto">Vous devez pouvoir justifier chaque ligne d'un bulletin. Voici ce que G-SENPAIE applique et comment il reste à jour.</p>
        </div>
        <div className="grid md:grid-cols-3 gap-5">
          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="font-bold text-sm mb-3 text-primary">Les textes appliqués</h3>
            <ul className="space-y-1.5 text-xs text-muted-foreground leading-relaxed">
              <li>✔ Code du travail du Sénégal (préavis, indemnités, congés, certificat de travail)</li>
              <li>✔ Code général des impôts (impôt sur le revenu, TRIMF)</li>
              <li>✔ Cotisations IPRES (régime général et cadres), CSS et CFCE</li>
              <li>✔ Conventions collectives : minima et primes d'ancienneté</li>
            </ul>
          </div>
          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="font-bold text-sm mb-3 text-primary">Comment les taux restent à jour</h3>
            <ul className="space-y-1.5 text-xs text-muted-foreground leading-relaxed">
              <li>✔ Les taux officiels sont publiés par la plateforme avec leur date d'effet et leur référence</li>
              <li>✔ Chaque changement est historisé et daté</li>
              <li>✔ Vous choisissez de les suivre automatiquement ou de garder vos paramètres</li>
              <li>✔ Les bulletins déjà clôturés ne sont jamais recalculés</li>
            </ul>
          </div>
          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="font-bold text-sm mb-3 text-primary">Votre contrôle</h3>
            <ul className="space-y-1.5 text-xs text-muted-foreground leading-relaxed">
              <li>✔ Chaque bulletin détaille salaire de base, retenues, charges patronales et net</li>
              <li>✔ Un simulateur pour vérifier un calcul avant de l'appliquer</li>
              <li>✔ Nous recommandons de faire valider vos paramètres par votre expert-comptable lors de la mise en route</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Qui est derrière G-SENPAIE */}
      <section id="equipe" className="scroll-mt-20 max-w-4xl mx-auto px-4 md:px-6 py-12">
        <div className="bg-card border border-border rounded-2xl p-6 md:p-8 flex flex-col md:flex-row gap-6 items-center md:items-start">
          <div className="shrink-0 w-20 h-20 rounded-full bg-primary/15 border border-primary/40 text-primary font-black text-xl flex items-center justify-center">GH</div>
          <div className="text-center md:text-left">
            <h2 className="text-xl font-black mb-2">Conçu à Dakar par GROW HUB</h2>
            <p className="text-muted-foreground text-xs md:text-sm leading-relaxed mb-3">
              G-SENPAIE est développé par GROW HUB SARL, cabinet de conseil basé à Dakar. Notre équipe est dirigée par Ibrahima Cissé, expert financier avec plus de 20 ans d'expérience en gestion financière et en développement des PME en Afrique de l'Ouest.
            </p>
            <p className="text-muted-foreground text-xs md:text-sm leading-relaxed mb-4">
              Nous avons créé G-SENPAIE parce que la paie doit être juste, lisible et défendable devant un contrôle. Vous avez une question ou un cas particulier ? Écrivez-nous, une personne vous répond.
            </p>
            <div className="flex gap-3 flex-wrap justify-center md:justify-start">
              <a href="mailto:contact@g-senpaie.online" className="inline-block px-5 py-2.5 border border-primary text-primary rounded-lg font-bold text-xs hover:bg-primary/10">✉ contact@g-senpaie.online</a>
              {WHATSAPP && <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer" className="inline-block px-5 py-2.5 bg-primary text-primary-foreground rounded-lg font-bold text-xs hover:opacity-90">💬 Nous écrire sur WhatsApp</a>}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20 max-w-3xl mx-auto px-4 md:px-6 py-16">
        <h2 className="text-2xl font-black text-center mb-8">Questions fréquentes</h2>
        <div className="space-y-3">
          {FAQ.map((f, i) => (
            <div key={f.q} className="bg-card border border-border rounded-xl">
              <button onClick={() => setOuvert(ouvert === i ? null : i)} aria-expanded={ouvert === i} className="w-full flex justify-between items-center gap-4 text-left p-4 text-sm font-bold">
                {f.q}<span className="text-primary shrink-0">{ouvert === i ? "−" : "+"}</span>
              </button>
              {ouvert === i && <p className="px-4 pb-4 text-xs text-muted-foreground leading-relaxed">{f.a}</p>}
            </div>
          ))}
        </div>
      </section>

      {/* CTA final */}
      <section className="max-w-6xl mx-auto px-4 md:px-6 py-12">
        <div className="bg-primary/10 border border-primary/30 rounded-2xl p-8 md:p-14 text-center">
          <h2 className="text-2xl md:text-3xl font-black mb-3">Faites votre prochaine paie sans stress</h2>
          <p className="text-muted-foreground text-sm mb-6 max-w-lg mx-auto">Créez votre compte en 2 minutes. C'est gratuit jusqu'au 31 mars 2027.</p>
          <div className="flex gap-3 justify-center flex-wrap">
            <Link to="/auth" className={btnPlein}>Créer mon compte</Link>
            <Link to="/auth?demo=1" className={btnContour}>Voir la démo</Link>
          </div>
        </div>
      </section>

      {/* Pied de page */}
      <footer className="border-t border-border mt-8">
        <div className="max-w-6xl mx-auto px-4 md:px-6 py-10">
          <div className="grid md:grid-cols-3 gap-8">
            <div>
              <div className="text-primary font-black tracking-[3px] text-sm mb-2">G-SENPAIE</div>
              <p className="text-muted-foreground text-xs leading-relaxed">Solution de gestion de la paie conforme à la législation de la République du Sénégal.</p>
              <p className="text-muted-foreground text-[10px] mt-3">Développé par <strong className="text-foreground">Grow Hub SARL</strong><br />Société de droit sénégalais · Dakar, Sénégal</p>
            </div>
            <div>
              <div className="text-foreground font-bold text-xs mb-3 uppercase tracking-wider">Légal</div>
              <div className="space-y-2">
                <Link to="/cgu" className="text-muted-foreground text-xs hover:text-primary block">Conditions Générales d'Utilisation</Link>
                <Link to="/confidentialite" className="text-muted-foreground text-xs hover:text-primary block">Politique de Confidentialité</Link>
                <Link to="/protection-donnees" className="text-muted-foreground text-xs hover:text-primary block">Protection des Données</Link>
              </div>
            </div>
            <div>
              <div className="text-foreground font-bold text-xs mb-3 uppercase tracking-wider">Contact</div>
              <div className="space-y-2 text-muted-foreground text-xs">
                <div>✉ contact@g-senpaie.online</div>
                {WHATSAPP && <div>💬 <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer" className="hover:text-primary">WhatsApp</a></div>}
                <div>📍 Dakar, Sénégal</div>
              </div>
            </div>
          </div>
          <div className="border-t border-border mt-8 pt-6 text-center text-muted-foreground text-[10px]">© {new Date().getFullYear()} Grow Hub SARL. Tous droits réservés.</div>
        </div>
      </footer>
    </div>
  );
}
