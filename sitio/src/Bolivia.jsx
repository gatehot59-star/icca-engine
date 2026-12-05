// Bolivia (/bo/): una página propia para entidades públicas y empresas de Bolivia. Reusa la franja, el acta de ejemplo y el
// "por qué" de la v10 con sus textos en usted (vitrina.js, clave bo). No afirma empresa inscripta, NIT, clientes ni equipo.
import { useEffect } from "react";
import { ArrowUpRight, Mail } from "lucide-react";
import { CONTACT } from "./shared";
import { BO } from "./bolivia";
import { Confianza, Ejemplo, PorQue } from "./Vitrina";

export default function Bolivia() {
  const s = BO;
  const mail = `mailto:${CONTACT}?subject=${encodeURIComponent(s.contacto.subject)}`;

  useEffect(() => {
    document.documentElement.lang = "es-BO";
    document.title = s.meta.title;
    const m = document.querySelector('meta[name="description"]');
    if (m) m.setAttribute("content", s.meta.desc);
    const can = document.getElementById("icca-canonical");
    if (can) can.setAttribute("href", "https://icca-engine.com/bo/");
    const og = document.getElementById("icca-og-locale");
    if (og) og.setAttribute("content", "es_BO");
  }, [s]);

  return (
    <div className="@container min-h-screen bg-background text-foreground">
      <a href="#top" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-primary focus:px-3 focus:py-2 focus:text-on-primary">{s.skip}</a>
      <header className="sticky top-0 z-40 border-b border-rule bg-background/90 backdrop-blur">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 @3xl:px-6">
          <a href="#top" className="flex items-baseline gap-2 font-display text-xl font-bold">
            ICCA Engine <span className="font-mono text-sm font-medium uppercase tracking-widest text-primary">{s.tag}</span>
          </a>
          <nav aria-label={s.tag} className="flex items-center gap-5 text-base">
            {s.nav.map(([h, l]) => (
              <a key={h} href={h} className={`hover:text-primary ${h === "#contacto" ? "" : "hidden @4xl:inline"}`}>{l}</a>
            ))}
            <a href="/?lang=es" className="hidden font-mono text-sm text-foreground/72 hover:text-primary @3xl:inline">{s.intl}</a>
          </nav>
        </div>
      </header>

      <main id="top">
        <section className="mx-auto max-w-7xl px-4 pb-16 pt-14 @3xl:px-6 @3xl:pb-24 @3xl:pt-24">
          <p className="font-mono text-sm uppercase tracking-widest text-primary">{s.hero.kicker}</p>
          <h1 className="mt-4 max-w-5xl font-display text-5xl font-bold leading-[1.05] tracking-tight @3xl:text-7xl">{s.hero.h1}</h1>
          <p className="mt-6 max-w-3xl text-xl text-foreground/84">{s.hero.sub}</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a href="#contacto" className="inline-flex min-h-12 items-center gap-2 bg-primary px-6 py-3 text-lg font-medium text-on-primary hover:bg-foreground hover:text-background">
              {s.hero.cta} <ArrowUpRight size={20} aria-hidden="true" />
            </a>
            <a href="#ejemplo" className="inline-flex min-h-12 items-center border border-foreground px-6 py-3 text-lg font-medium hover:border-primary hover:text-primary">{s.hero.cta2}</a>
          </div>
          <p className="mt-3 font-mono text-sm text-foreground/72">{s.hero.note}</p>
        </section>

        <Confianza lang="bo" />

        <section id="entidades" aria-labelledby="entidades-titulo" className="scroll-mt-16 border-t border-rule">
          <div className="mx-auto max-w-7xl px-4 py-20 @3xl:px-6">
            <h2 id="entidades-titulo" className="font-display text-4xl font-bold tracking-tight @3xl:text-5xl">{s.entidades.title}</h2>
            <p className="mt-3 max-w-3xl text-lg text-foreground/80">{s.entidades.sub}</p>
            <ol className="mt-10 grid gap-5 @3xl:grid-cols-3">
              {s.entidades.items.map((x, i) => (
                <li key={x.name} className={`glass flex flex-col p-6 ${i === 1 ? "ring-2 ring-primary" : ""}`}>
                  <span className="font-mono text-sm text-foreground/72">0{i + 1} · {x.plazo}</span>
                  <h3 className="mt-2 font-display text-2xl font-bold">{x.name}</h3>
                  <p className="mt-2 flex-1 text-base text-foreground/82">{x.body}</p>
                  <p className="mt-4 border-t border-rule pt-4 font-mono text-base font-medium text-primary">{x.price}</p>
                </li>
              ))}
            </ol>
            <p className="mt-6 max-w-3xl text-base text-foreground/78">{s.entidades.note}</p>
          </div>
        </section>

        <section id="precios" aria-labelledby="precios-titulo" className="scroll-mt-16 border-t border-rule bg-sheet/70">
          <div className="mx-auto max-w-7xl px-4 py-20 @3xl:px-6">
            <h2 id="precios-titulo" className="font-display text-4xl font-bold tracking-tight @3xl:text-5xl">{s.precios.title}</h2>
            <ul className="mt-10 divide-y divide-rule border-y border-rule">
              {s.precios.items.map((x) => (
                <li key={x.name} className="grid gap-3 py-6 @3xl:grid-cols-[16rem_1fr_20rem] @3xl:gap-8">
                  <div>
                    <h3 className="font-display text-2xl font-bold">{x.name}</h3>
                    <p className="font-mono text-sm text-foreground/72">{x.who}</p>
                  </div>
                  <p className="text-base text-foreground/84">{x.body}</p>
                  <p className="font-mono text-base text-primary">{x.price}</p>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-base text-foreground/72">{s.precios.note}</p>
          </div>
        </section>

        <Ejemplo lang="bo" />
        <PorQue lang="bo" />

        <section aria-labelledby="pasos-titulo" className="border-t border-rule">
          <div className="mx-auto max-w-7xl px-4 py-20 @3xl:px-6">
            <h2 id="pasos-titulo" className="font-display text-4xl font-bold tracking-tight @3xl:text-5xl">{s.pasos.title}</h2>
            <ol className="mt-8 grid gap-5 @3xl:grid-cols-4">
              {s.pasos.items.map((x, i) => (
                <li key={x} className="border-t-2 border-primary pt-4">
                  <span className="font-mono text-sm text-primary">Paso {i + 1}</span>
                  <p className="mt-2 text-base text-foreground/86">{x}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="contacto" aria-labelledby="contacto-titulo" className="scroll-mt-16 border-t border-rule bg-band text-band-foreground">
          <div className="mx-auto max-w-7xl px-4 py-20 @3xl:px-6">
            <h2 id="contacto-titulo" className="font-display text-4xl font-bold tracking-tight @3xl:text-5xl">{s.contacto.title}</h2>
            <p className="mt-3 max-w-3xl text-lg text-band-foreground/84">{s.contacto.body}</p>
            <a href={mail} className="mt-8 inline-flex min-h-12 items-center gap-2 bg-primary px-6 py-3 text-lg font-medium text-on-primary hover:bg-band-foreground hover:text-band">
              <Mail size={20} aria-hidden="true" /> {s.contacto.cta}
            </a>
            <p className="mt-3 font-mono text-base text-band-foreground/80">{CONTACT}</p>
          </div>
        </section>
      </main>

      <footer className="mx-auto max-w-7xl px-4 py-8 font-mono text-sm text-foreground/78 @3xl:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>ICCA Engine · {s.foot}</span>
          <span className="flex items-center gap-4">
            <a href="#top" className="hover:text-primary">{s.top}</a>
            <a href="/?lang=es" className="hover:text-primary">{s.intl}</a>
          </span>
        </div>
        <p className="mt-4 max-w-3xl text-foreground/72">{s.disclaimer}</p>
      </footer>
    </div>
  );
}
