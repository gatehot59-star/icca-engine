// Cuatro puertas por lo que hace el visitante: producto, plazo, precio y un autodiagnostico de tres preguntas.
// El autodiagnostico vive en el estado de React: no usa almacenamiento, cookies ni red.
// En celular las puertas van en 2x2 compacto y el panel se trae a la vista al tocar una (medido: 931 px apiladas).
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, ClipboardCheck, RotateCcw, Scale, Store, Wrench, X } from "lucide-react";
import { PUERTAS } from "./puertas";
import { riskLevel } from "./diagnostico";
import { CONTACT } from "./shared";
import { Reveal } from "./Reveal";

const H2 = "font-display text-4xl font-bold tracking-tight @3xl:text-5xl";
const WRAP = "mx-auto max-w-7xl px-4 py-20 @3xl:px-6 @3xl:py-28";
const ICON = { firmo: Scale, bot: Store, compro: ClipboardCheck, armo: Wrench };
const LEVEL_BOX = ["border-verdict-pass bg-verdict-pass/5", "border-verdict-open bg-verdict-open/5", "border-verdict-fail bg-verdict-fail/5"];
const LEVEL_TXT = ["text-verdict-pass", "text-verdict-open", "text-verdict-fail"];

const mailto = (d) => `mailto:${CONTACT}?subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(d.body)}`;

function Diagnostico({ d, l }) {
  const [ans, setAns] = useState(() => d.q.map(() => null));
  const answered = ans.filter((x) => x !== null).length;
  const level = riskLevel(d.q, ans);
  const set = (i, x) => setAns((cur) => cur.map((y, j) => (j === i ? x : y)));
  return (
    <div className="border-t border-rule pt-6 @5xl:border-l @5xl:border-t-0 @5xl:pl-8 @5xl:pt-0">
      <p className="font-mono text-sm uppercase tracking-widest text-primary">{l.diag}</p>
      <p className="mt-1 text-sm text-foreground/72">{l.diagNote}</p>
      <ol className="mt-4 grid gap-4">
        {d.q.map(([q], i) => (
          <li key={q} className="grid gap-2">
            <span className="text-base">{q}</span>
            <span className="flex gap-2" role="group" aria-label={q}>
              {[["si", l.yes], ["no", l.no]].map(([val, lab]) => (
                <button
                  key={val}
                  type="button"
                  aria-pressed={ans[i] === val}
                  onClick={() => set(i, val)}
                  className={`min-h-11 min-w-16 border px-4 py-2 font-medium ${ans[i] === val ? "border-foreground bg-foreground text-background" : "border-rule text-foreground/80 hover:border-foreground"}`}
                >
                  {lab}
                </button>
              ))}
            </span>
          </li>
        ))}
      </ol>
      <div aria-live="polite" className="mt-5">
        {answered < d.q.length ? (
          <p className="text-sm text-foreground/72">{l.pending(d.q.length - answered)}</p>
        ) : (
          <div className={`border-l-4 p-4 ${LEVEL_BOX[level]}`}>
            <p className="font-mono text-sm uppercase tracking-widest">
              {l.result}: <span className={LEVEL_TXT[level]}>{l.levels[level]}</span>
            </p>
            <p className="mt-2 text-base">{l.levelText[level]}</p>
            <p className="mt-2 text-base text-foreground/85">
              {d.case.text}{" "}
              <a href={d.case.u} target="_blank" rel="noreferrer" className="text-sm text-primary underline underline-offset-4">
                {l.src}<ArrowUpRight size={14} className="ml-1 inline align-baseline" aria-hidden="true" />
              </a>
            </p>
            <button type="button" onClick={() => setAns(d.q.map(() => null))} className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm text-foreground/78 underline underline-offset-4 hover:text-primary">
              <RotateCcw size={16} aria-hidden="true" /> {l.reset}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function Puertas({ lang }) {
  const p = PUERTAS[lang];
  const l = p.labels;
  const reduce = useReducedMotion();
  const [sel, setSel] = useState(0);
  const d = p.doors[sel];
  // Si el panel quedó debajo del 60% de la pantalla (celular), se trae a la vista; en escritorio queda donde está.
  const pick = (i) => {
    setSel(i);
    requestAnimationFrame(() => {
      const el = document.getElementById("puerta-panel");
      if (el && el.getBoundingClientRect().top > window.innerHeight * 0.6) {
        el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      }
    });
  };
  return (
    <section id="puertas" className="scroll-mt-16 border-t border-rule bg-sheet/60">
      <div className={WRAP}>
        <Reveal>
          <h2 className={H2}>{p.title}</h2>
          <p className="mt-3 max-w-3xl text-lg text-foreground/80">{p.sub}</p>
        </Reveal>
        <div className="mt-8 grid grid-cols-2 gap-2 @3xl:mt-10 @3xl:gap-3 @5xl:grid-cols-4" role="tablist" aria-label={p.title}>
          {p.doors.map((x, i) => {
            const Icon = ICON[x.k];
            const on = i === sel;
            return (
              <button
                key={x.k}
                id={`puerta-${x.k}`}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls="puerta-panel"
                onClick={() => pick(i)}
                className={`glass flex h-full flex-col items-start gap-2 p-3 text-left transition-transform duration-300 hover:-translate-y-1 @3xl:gap-3 @3xl:p-5 ${on ? "ring-2 ring-primary" : ""}`}
              >
                <Icon size={28} className={`size-6 @3xl:size-7 ${on ? "text-verdict-fail" : "text-primary"}`} aria-hidden="true" />
                <span className="font-display text-base font-bold leading-tight @3xl:text-xl">{x.who}</span>
                <span className="hidden text-sm text-foreground/76 @3xl:block">{x.for}</span>
                <span className="mt-auto pt-1 font-mono text-sm text-primary @3xl:pt-2">{x.product} · {x.from}</span>
              </button>
            );
          })}
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={d.k}
            id="puerta-panel"
            role="tabpanel"
            aria-labelledby={`puerta-${d.k}`}
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="glass-strong mt-4 grid scroll-mt-20 gap-8 p-5 @3xl:mt-6 @3xl:p-8 @5xl:grid-cols-[1.2fr_1fr]"
          >
            <div>
              <p className="font-mono text-sm uppercase tracking-widest text-foreground/76">{d.who}</p>
              <p className="mt-1 text-sm text-foreground/76 @3xl:hidden">{d.for}</p>
              <h3 className="mt-2 font-display text-2xl font-bold leading-tight @3xl:text-3xl">{d.hook}</h3>
              <p className="mt-6 font-mono text-sm uppercase tracking-widest text-primary">{d.product}</p>
              <p className="mt-2 text-base text-foreground/85"><span className="font-medium text-foreground">{l.gets}:</span> {d.gets}</p>
              <dl className="mt-6 divide-y divide-rule border-y border-rule">
                <div className="grid gap-1 py-3 @md:grid-cols-[8rem_1fr] @md:gap-4">
                  <dt className="text-sm text-foreground/76">{l.time}</dt>
                  <dd className="font-mono text-base">{d.time}</dd>
                </div>
                <div className="grid gap-1 py-3 @md:grid-cols-[8rem_1fr] @md:gap-4">
                  <dt className="text-sm text-foreground/76">{l.price}</dt>
                  <dd>
                    <ul className="grid gap-1 font-mono text-base">
                      {d.price.map((x) => <li key={x}>{x}</li>)}
                    </ul>
                  </dd>
                </div>
              </dl>
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                <a href={mailto(d)} className="inline-flex min-h-12 items-center gap-2 bg-verdict-fail px-6 py-3 text-lg font-medium text-background shadow-lg hover:bg-foreground">
                  {d.ask} <ArrowUpRight size={20} aria-hidden="true" />
                </a>
                {d.extra && <a href={d.extra[1]} className="inline-flex min-h-11 items-center text-base text-primary underline underline-offset-4">{d.extra[0]}</a>}
              </div>
            </div>
            <Diagnostico key={d.k} d={d} l={l} />
          </motion.div>
        </AnimatePresence>
        <div className="mt-8 grid gap-2 border border-dashed border-rule p-6 @3xl:grid-cols-[16rem_1fr] @3xl:gap-8">
          <div>
            <p className="font-mono text-sm uppercase tracking-widest text-foreground/76">{p.indice.title}</p>
            <p className="mt-1 font-mono text-sm text-verdict-open">{p.indice.badge}</p>
          </div>
          <p className="text-base text-foreground/80">{p.indice.text}</p>
        </div>
      </div>
    </section>
  );
}

// Ventana flotante de la v7: una sola fila, lleva a las puertas y se oculta mientras las puertas están en pantalla,
// para no tapar el botón de pedido del panel (medido: la de la v6 medía 174 px de alto a 390 px y lo tapaba).
export function FloatPuertas({ v }) {
  const reduce = useReducedMotion();
  const [scrolled, setScrolled] = useState(false);
  const [inDoors, setInDoors] = useState(false);
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 900);
    on();
    window.addEventListener("scroll", on, { passive: true });
    const el = document.getElementById("puertas");
    let io;
    if (el && "IntersectionObserver" in window) {
      io = new IntersectionObserver(([e]) => setInDoors(e.isIntersecting), { threshold: 0 });
      io.observe(el);
    }
    return () => {
      window.removeEventListener("scroll", on);
      if (io) io.disconnect();
    };
  }, []);
  const f = v.float;
  const shown = scrolled && !inDoors && !closed;
  return (
    <AnimatePresence>
      {shown && (
        <motion.aside
          initial={reduce ? false : { opacity: 0, y: 24, filter: "blur(8px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={reduce ? undefined : { opacity: 0, y: 12, filter: "blur(8px)" }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="glass-strong fixed inset-x-3 bottom-3 z-40 flex items-center gap-2 p-2 pl-4 shadow-2xl @3xl:inset-x-auto @3xl:right-6 @3xl:w-96"
          aria-label={f.title}
        >
          <p className="min-w-0 flex-1 font-display text-base font-bold leading-tight">{f.title}</p>
          <a href="#puertas" className="inline-flex min-h-11 shrink-0 items-center gap-1 bg-verdict-fail px-4 py-2 font-medium text-background hover:bg-foreground">
            {f.cta} <ArrowUpRight size={16} aria-hidden="true" />
          </a>
          <button type="button" onClick={() => setClosed(true)} aria-label={f.close} className="inline-flex size-11 shrink-0 items-center justify-center text-foreground/72 hover:text-primary">
            <X size={18} aria-hidden="true" />
          </button>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
