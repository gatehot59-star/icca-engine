// Marquesina de casos, portada con informe en vidrio, ventanas de alerta que rotan y cifras que suben.
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowUpRight, TriangleAlert } from "lucide-react";
import { CountUp, Reveal } from "./Reveal";
import { stampStyle } from "./shared";
import { VI } from "./vitrina";

export function Stamp({ kind, delay = 0, tilt = -3, small = false }) {
  const reduce = useReducedMotion();
  return (
    <motion.span
      initial={reduce ? false : { opacity: 0, scale: 1.6, rotate: tilt - 8 }}
      whileInView={{ opacity: 1, scale: 1, rotate: tilt }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ type: "spring", stiffness: 520, damping: 22, delay }}
      className={`inline-block border-2 font-mono font-medium uppercase tracking-widest ${stampStyle[kind]} ${small ? "px-2 py-1 text-sm" : "px-3 py-1.5 text-base"}`}
    >
      {kind}
    </motion.span>
  );
}

export function Ticker({ v }) {
  const items = [...v.ticker, ...v.ticker];
  return (
    <div className="ticker flex items-stretch overflow-hidden border-b border-rule bg-band text-band-foreground" role="region" aria-label={v.live}>
      <span className="z-10 flex shrink-0 items-center gap-2 bg-verdict-fail px-4 font-mono text-sm font-medium uppercase tracking-widest text-background">
        <span className="live-dot inline-block size-2 rounded-full bg-background" aria-hidden="true" />
        {v.live}
      </span>
      <div className="min-w-0 flex-1 overflow-hidden py-2.5">
        <div className="ticker-track gap-10 whitespace-nowrap pl-10">
          {items.map(([k, x], i) => (
            <span key={i} className="flex items-center gap-3 text-base" aria-hidden={i >= v.ticker.length}>
              <span className="font-mono text-sm text-band-foreground/72">{k}</span>
              <span>{x}</span>
              <span className="text-verdict-fail" aria-hidden="true">●</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function Toasts({ v }) {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((x) => (x + 1) % v.ticker.length), 4200);
    return () => clearInterval(id);
  }, [v.ticker.length]);
  const [k, x] = v.ticker[i];
  return (
    <div className="relative z-10 mb-4 h-[6.25rem] @5xl:ml-14" aria-live="off">
      <AnimatePresence mode="wait">
        <motion.div
          key={i}
          initial={reduce ? false : { opacity: 0, y: -14, filter: "blur(8px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={reduce ? undefined : { opacity: 0, y: 8, filter: "blur(8px)" }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="glass-strong flex h-full gap-3 p-4 shadow-lg"
        >
          <TriangleAlert size={22} className="mt-0.5 shrink-0 text-verdict-fail" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-mono text-sm uppercase tracking-wider text-verdict-fail">{k}</p>
            <p className="mt-1 text-base leading-snug">{x}</p>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

// v7: el botón principal lleva a las puertas (href), y el enlace a la calculadora sólo se muestra si v.cta3 existe.
// En celular la portada es más compacta para que el botón entre en la primera pantalla (medido: quedaba en 792-844 px de 844).
export function Hero({ t, v, lang, mail }) {
  const reduce = useReducedMotion();
  return (
    <section className="relative isolate overflow-hidden">
      <div className="mesh" aria-hidden="true">
        <i style={{ left: "6%", top: "8%", width: "36rem", height: "36rem", background: "var(--color-primary)" }} />
        <i style={{ right: "4%", top: "20%", width: "30rem", height: "30rem", background: "var(--color-verdict-fail)", animationDelay: "-7s", animationDuration: "26s" }} />
        <i style={{ left: "40%", top: "55%", width: "26rem", height: "26rem", background: "var(--color-band)", animationDelay: "-13s" }} />
      </div>
      <div className="relative z-10 mx-auto grid max-w-7xl gap-14 px-4 pb-14 pt-8 @3xl:px-6 @3xl:pb-16 @3xl:pt-14 @5xl:grid-cols-[1.12fr_1fr] @5xl:items-center @5xl:pb-24 @5xl:pt-24">
        <div>
          <motion.h1
            initial={reduce ? false : { opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="font-display text-4xl font-bold leading-[1.05] tracking-tight @md:text-5xl @md:leading-[1.02] @3xl:text-7xl"
          >
            {v.h1[0]}
            <br />
            <span className="text-verdict-fail">{v.h1[1]}</span>
          </motion.h1>
          <motion.p
            initial={reduce ? false : { opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.3 }}
            className="mt-5 max-w-2xl text-lg text-foreground/80 @3xl:mt-8 @3xl:text-xl"
          >
            {v.sub}
          </motion.p>
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.45 }}
            className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 @3xl:mt-10 @3xl:gap-y-4"
          >
            <a href={mail} className="inline-flex min-h-12 items-center gap-2 bg-verdict-fail px-6 py-3 text-lg font-medium text-background shadow-lg hover:bg-foreground">
              {v.cta} <ArrowDown size={20} />
            </a>
            <a href="#ejemplo" className="inline-flex min-h-12 items-center gap-2 text-lg underline underline-offset-4 hover:text-primary">
              {(VI[lang] || VI.es).cta2} <ArrowDown size={18} />
            </a>
          </motion.div>
          <p className="mt-3 text-base text-foreground/72">{v.ctaNote}</p>
          {v.cta3 && <a href="#tucifra" className="mt-2 inline-block text-base text-primary underline underline-offset-4">{v.cta3}</a>}
        </div>

        <motion.div initial={reduce ? false : { opacity: 0, y: 36 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.35, ease: [0.22, 1, 0.36, 1] }} className="relative pt-2">
          <Toasts v={v} />
          <div className="glass relative p-5 shadow-[0_24px_60px_-24px_var(--color-foreground)] @3xl:p-8">
            <p className="font-mono text-sm uppercase tracking-widest text-foreground/78">{t.report}</p>
            <dl className="mt-5 divide-y divide-rule">
              {t.rows.map(([k, x]) => (
                <div key={k} className="grid gap-1 py-3 @md:grid-cols-[8.5rem_1fr] @md:gap-4">
                  <dt className="text-sm text-foreground/76">{k}</dt>
                  <dd className="font-mono text-sm leading-relaxed">{x}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-6 grid gap-4 border-t border-rule pt-6">
              {t.stamps.map(([kind, label], i) => (
                <div key={kind} className="grid items-center gap-2 py-1 @md:grid-cols-[11rem_1fr] @md:gap-4">
                  <div className="pl-2"><Stamp kind={kind} delay={0.9 + i * 0.35} tilt={[-3, 2, -2][i]} small /></div>
                  <span className="text-base">{label}</span>
                </div>
              ))}
            </div>
          </div>
          <p className="mt-4 text-base text-foreground/76">{t.reportNote}</p>
        </motion.div>
      </div>
    </section>
  );
}

// v7: cada cifra puede llevar un quinto campo con el enlace a su fuente; con tres cifras la grilla usa tres columnas.
export function Stats({ v, lang }) {
  const cols = v.stats.length === 3 ? "@3xl:grid-cols-3" : "@3xl:grid-cols-2 @5xl:grid-cols-4";
  return (
    <section className="border-y border-rule bg-sheet" aria-label={v.live}>
      <div className={`mx-auto grid max-w-7xl gap-px bg-rule ${cols}`}>
        {v.stats.map(([n, pre, what, src, url], i) => (
          <Reveal key={what} delay={i * 0.08} y={16} className="bg-sheet p-6 @3xl:p-8">
            <p className="font-display text-4xl font-bold text-verdict-fail @3xl:text-5xl"><CountUp to={n} lang={lang} prefix={pre} /></p>
            <p className="mt-2 text-base">{what}</p>
            {url ? (
              <a href={url} target="_blank" rel="noreferrer" className="mt-1 inline-block font-mono text-sm text-foreground/72 underline underline-offset-4 hover:text-primary">
                {src}<ArrowUpRight size={14} className="ml-1 inline align-baseline" aria-hidden="true" />
              </a>
            ) : (
              <p className="mt-1 font-mono text-sm text-foreground/72">{src}</p>
            )}
          </Reveal>
        ))}
      </div>
    </section>
  );
}
