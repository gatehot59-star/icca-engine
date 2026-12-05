// v10: franja de confianza, informe de ejemplo en pestañas y cuatro razones (patrones de Credo AI y Holistic AI).
// Pestañas según la guía web de Google: botones con aria-selected, flechas para moverse, la selección sigue al foco,
// paneles ocultos con hidden="until-found" para que la búsqueda del navegador los encuentre y los abra (beforematch).
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import { VI } from "./vitrina";
import { Stamp } from "./Hero";
import "./vitrina.css";

export function Confianza({ lang }) {
  const s = VI[lang] || VI.es;
  return (
    <section aria-label={s.trustLabel} className="border-y border-rule bg-sheet/70">
      <ul className="mx-auto grid max-w-7xl gap-x-8 gap-y-3 px-4 py-5 @3xl:grid-cols-4 @3xl:px-6">
        {s.trust.map((x) => (
          <li key={x} className="flex items-start gap-2 text-base text-foreground/86">
            <Check size={18} className="mt-1 shrink-0 text-verdict-pass" aria-hidden="true" />
            <span>{x}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Ejemplo({ lang }) {
  const s = (VI[lang] || VI.es).ex;
  const [sel, setSel] = useState(0);
  const tabs = useRef([]);
  const panels = useRef([]);

  // Los paneles no elegidos quedan hidden="until-found": si la búsqueda del navegador encuentra algo adentro, se elige esa pestaña.
  useEffect(() => {
    const quitar = [];
    panels.current.forEach((el, i) => {
      if (!el) return;
      if (i === sel) el.removeAttribute("hidden");
      else el.setAttribute("hidden", "until-found");
      const f = () => setSel(i);
      el.addEventListener("beforematch", f);
      quitar.push(() => el.removeEventListener("beforematch", f));
    });
    return () => quitar.forEach((q) => q());
  }, [sel, lang]);

  const teclas = (e) => {
    const n = s.tabs.length;
    const mover = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    let k = null;
    if (mover) k = (sel + mover + n) % n;
    if (e.key === "Home") k = 0;
    if (e.key === "End") k = n - 1;
    if (k === null) return;
    e.preventDefault();
    setSel(k);
    tabs.current[k]?.focus();
  };

  return (
    <section id="ejemplo" aria-labelledby="ejemplo-titulo" className="scroll-mt-16 border-t border-rule">
      <div className="mx-auto max-w-7xl px-4 py-20 @3xl:px-6 @3xl:py-28">
        <p className="font-mono text-sm uppercase tracking-widest text-primary">{s.kicker}</p>
        <h2 id="ejemplo-titulo" className="mt-3 max-w-4xl font-display text-4xl font-bold tracking-tight @3xl:text-5xl">{s.title}</h2>
        <p className="mt-3 max-w-3xl text-lg text-foreground/80">{s.sub}</p>

        <div className="vitrina mt-10">
          <div role="tablist" aria-label={s.label} className="vitrina-tabs" onKeyDown={teclas}>
            {s.tabs.map((t, i) => (
              <button
                key={t.id}
                ref={(el) => { tabs.current[i] = el; }}
                id={`ej-tab-${t.id}`}
                type="button"
                role="tab"
                aria-selected={i === sel}
                tabIndex={i === sel ? 0 : -1}
                onClick={() => setSel(i)}
                className="vitrina-tab"
              >
                <span className="block font-display text-lg font-bold">{t.name}</span>
                <span className="block font-mono text-sm text-foreground/72">{t.meta}</span>
              </button>
            ))}
          </div>
          <div className="vitrina-paneles">
            {s.tabs.map((t, i) => (
              <div
                key={t.id}
                ref={(el) => { panels.current[i] = el; }}
                role="tabpanel"
                aria-labelledby={`ej-tab-${t.id}`}
                hidden={i !== sel}
                className="vitrina-panel"
              >
                <div className="glass p-5 shadow-[0_24px_60px_-28px_var(--color-foreground)] @3xl:p-8">
                  <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-rule pb-4">
                    <p className="font-mono text-sm uppercase tracking-widest text-foreground/78">{t.head}</p>
                    <p className="border border-dashed border-rule px-2 py-0.5 font-mono text-sm text-foreground/72">{s.note}</p>
                  </div>
                  <ul className="divide-y divide-rule">
                    {t.rows.map(([k, a, d]) => (
                      <li key={a} className="grid gap-3 py-5 @3xl:grid-cols-[10rem_1fr] @3xl:gap-6">
                        <span><Stamp kind={k} small tilt={-2} /></span>
                        <div>
                          <p className="text-lg font-medium">{a}</p>
                          <p className="mt-1 text-base text-foreground/80">{d}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <a href={t.href} className="mt-4 inline-flex min-h-12 items-center gap-2 bg-primary px-5 py-3 font-medium text-on-primary hover:bg-foreground hover:text-background">
                    {s.cta}: {t.name} <ArrowUpRight size={18} aria-hidden="true" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function PorQue({ lang }) {
  const s = (VI[lang] || VI.es).why;
  return (
    <section id="porque" aria-labelledby="porque-titulo" className="scroll-mt-16 border-t border-rule bg-band text-band-foreground">
      <div className="mx-auto max-w-7xl px-4 py-16 @3xl:px-6 @3xl:py-20">
        <h2 id="porque-titulo" className="font-display text-4xl font-bold tracking-tight @3xl:text-5xl">{s.title}</h2>
        <ol className="mt-10 grid gap-px border border-band-foreground/20 bg-band-foreground/20 @3xl:grid-cols-2 @5xl:grid-cols-4">
          {s.items.map(([h, b], i) => (
            <li key={h} className="bg-band p-6">
              <span className="font-mono text-sm text-band-foreground/72">0{i + 1}</span>
              <h3 className="mt-2 font-display text-xl font-bold">{h}</h3>
              <p className="mt-2 text-base text-band-foreground/82">{b}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
