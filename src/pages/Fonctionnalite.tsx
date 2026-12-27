import { useEffect, useState } from "react";
import { Logo } from "@/components/senpaie/Logo";
import { Link, Navigate, useParams } from "react-router-dom";
import { FONCTIONNALITES, trouverFonctionnalite, type Capture } from "@/data/fonctionnalites";

// Cadre rogné façon site produit : on montre le haut de l'écran à bonne échelle, un clic l'agrandit.
function Vignette({ c, hauteur, onOpen }: { c: Capture; hauteur: string; onOpen: (c: Capture) => void }) {
  return (
    <figure>
      <button type="button" onClick={() => onOpen(c)} aria-label={`Agrandir : ${c.legende}`}
        className={`group relative block w-full ${hauteur} overflow-hidden border border-border rounded-xl bg-card hover:border-primary/50 transition-colors text-left`}>
        <img src={c.src} alt={c.legende} loading="lazy" className="absolute top-0 left-0 w-[140%] max-w-none h-auto" />
        <span className="absolute bottom-2 right-2 bg-background/90 border border-border text-[10px] font-bold px-2 py-1 rounded-md group-hover:text-primary">🔍 Agrandir</span>
      </button>
      <figcaption className="text-[11px] text-muted-foreground mt-2">{c.legende}</figcaption>
    </figure>
  );
}

export default function Fonctionnalite() {
  const { slug } = useParams();
  const f = trouverFonctionnalite(slug);
  const [zoom, setZoom] = useState<Capture | null>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setZoom(null); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  if (!f) return <Navigate to="/landing" replace />;
  const autres = FONCTIONNALITES.filter((x) => x.slug !== f.slug);

  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      <header className="border-b border-border sticky top-0 z-30 bg-background/90 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 md:px-6 py-3 flex items-center justify-between gap-4">
          <Link to="/landing" aria-label="G-SENPAIE"><Logo className="h-8" /></Link>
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

        <div className="grid lg:grid-cols-2 gap-6 mb-10 items-start">
          <div className="bg-card border border-border rounded-xl p-5 md:p-6">
            <h2 className="font-black text-sm text-primary mb-3">Ce que vous pouvez faire</h2>
            <ul className="space-y-2 text-xs md:text-sm leading-relaxed">
              {f.points.map((p) => <li key={p} className="flex gap-2"><span className="text-primary">✔</span><span>{p}</span></li>)}
            </ul>
          </div>
          {f.captures[0] && <Vignette c={f.captures[0]} hauteur="h-[340px] md:h-[400px]" onOpen={setZoom} />}
        </div>

        {f.captures.length > 1 && (
          <section className="mb-12">
            <h2 className="font-black text-lg mb-4">Autres écrans</h2>
            <div className="grid md:grid-cols-2 gap-6">
              {f.captures.slice(1).map((c) => <Vignette key={c.src} c={c} hauteur="h-[260px] md:h-[300px]" onOpen={setZoom} />)}
            </div>
          </section>
        )}
        {f.captures.length > 0 && <p className="text-[10px] text-muted-foreground mb-10">Captures de l'application avec des données fictives.</p>}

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

      {zoom && (
        <div role="dialog" aria-modal="true" onClick={() => setZoom(null)} className="fixed inset-0 z-50 bg-black/85 flex flex-col items-center justify-center p-4 cursor-zoom-out">
          <img src={zoom.src} alt={zoom.legende} className="max-w-full max-h-[88vh] w-auto h-auto rounded-lg border border-border" />
          <p className="text-[11px] text-muted-foreground mt-3 text-center">{zoom.legende} · Cliquez ou appuyez sur Échap pour fermer</p>
        </div>
      )}

      <footer className="border-t border-border">
        <div className="max-w-6xl mx-auto px-4 md:px-6 py-6 text-center text-muted-foreground text-[10px]">
          © {new Date().getFullYear()} Grow Hub SARL · Dakar, Sénégal ·{" "}
          <Link to="/cgu" className="hover:text-primary">CGU</Link> · <Link to="/confidentialite" className="hover:text-primary">Confidentialité</Link>
        </div>
      </footer>
    </div>
  );
}
