import { Link, Navigate, useParams } from "react-router-dom";
import { FONCTIONNALITES, trouverFonctionnalite } from "@/data/fonctionnalites";

export default function Fonctionnalite() {
  const { slug } = useParams();
  const f = trouverFonctionnalite(slug);
  if (!f) return <Navigate to="/landing" replace />;
  const autres = FONCTIONNALITES.filter((x) => x.slug !== f.slug);

  return (
    <div className="min-h-screen bg-background text-foreground font-mono">
      <header className="border-b border-border sticky top-0 z-30 bg-background/90 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 md:px-6 py-3 flex items-center justify-between gap-4">
          <Link to="/landing" className="text-primary text-lg font-black tracking-[3px]">G-SENPAIE</Link>
          <div className="flex gap-2">
            <Link to="/auth" className="px-3 md:px-4 py-2 text-primary border border-primary rounded-lg text-[12px] font-bold hover:bg-primary/10">Se connecter</Link>
            <Link to="/auth" className="px-3 md:px-4 py-2 bg-primary text-primary-foreground rounded-lg text-[12px] font-bold hover:opacity-90">Essai gratuit</Link>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 md:px-6 py-10 md:py-14">
        <nav className="text-[11px] text-muted-foreground mb-6">
          <Link to="/landing" className="hover:text-primary">Accueil</Link> › <Link to="/landing#fonctionnalites" className="hover:text-primary">Fonctionnalités</Link> › <span className="text-foreground">{f.titre}</span>
        </nav>

        <div className="text-4xl mb-3">{f.icon}</div>
        <h1 className="text-2xl md:text-4xl font-black mb-4 leading-tight">{f.titre}</h1>
        <p className="text-muted-foreground text-sm md:text-base leading-relaxed max-w-3xl mb-8">{f.intro}</p>

        <div className="bg-card border border-border rounded-xl p-5 md:p-6 mb-10">
          <h2 className="font-black text-sm text-primary mb-3">Ce que vous pouvez faire</h2>
          <ul className="space-y-2 text-xs md:text-sm leading-relaxed">
            {f.points.map((p) => <li key={p} className="flex gap-2"><span className="text-primary">✔</span><span>{p}</span></li>)}
          </ul>
        </div>

        {f.captures.length > 0 && (
          <section className="space-y-10 mb-12">
            <h2 className="font-black text-lg">En images</h2>
            {f.captures.map((c) => (
              <figure key={c.src}>
                <a href={c.src} target="_blank" rel="noreferrer" className="block border border-border rounded-xl overflow-hidden bg-card hover:border-primary/50 transition-colors">
                  <img src={c.src} alt={c.legende} loading="lazy" className="block mx-auto max-w-full h-auto" />
                </a>
                <figcaption className="text-xs text-muted-foreground mt-2">{c.legende} <span className="opacity-70">(Capture de l'application, données fictives. Cliquez pour agrandir.)</span></figcaption>
              </figure>
            ))}
          </section>
        )}

        <div className="bg-primary/10 border border-primary/30 rounded-2xl p-8 text-center mb-12">
          <h2 className="text-xl font-black mb-2">Essayez-le avec des données de démonstration</h2>
          <p className="text-muted-foreground text-xs mb-5">Gratuit jusqu'au 31 mars 2027, sans carte bancaire.</p>
          <div className="flex gap-3 justify-center flex-wrap">
            <Link to="/auth" className="inline-block px-7 py-3 bg-primary text-primary-foreground rounded-lg font-bold text-sm hover:opacity-90">Créer mon compte</Link>
            <Link to="/auth?demo=1" className="inline-block px-7 py-3 border border-primary text-primary rounded-lg font-bold text-sm hover:bg-primary/10">Voir la démo</Link>
          </div>
        </div>

        <section>
          <h2 className="font-black text-sm mb-4">Autres fonctionnalités</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {autres.map((a) => (
              <Link key={a.slug} to={`/fonctionnalites/${a.slug}`} className="bg-card border border-border rounded-xl p-4 hover:border-primary/40 transition-colors">
                <div className="text-xl mb-1">{a.icon}</div>
                <div className="text-xs font-bold">{a.titre}</div>
              </Link>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="max-w-6xl mx-auto px-4 md:px-6 py-6 text-center text-muted-foreground text-[10px]">
          © {new Date().getFullYear()} Grow Hub SARL · Dakar, Sénégal ·{" "}
          <Link to="/cgu" className="hover:text-primary">CGU</Link> · <Link to="/confidentialite" className="hover:text-primary">Confidentialité</Link>
        </div>
      </footer>
    </div>
  );
}
