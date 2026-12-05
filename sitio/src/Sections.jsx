// Secciones de la página: públicos, servicios, países, quiénes somos, preguntas, cierre y ventana flotante.
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Check, Factory, Plus, Scale, Store, X } from "lucide-react";
import { COUNTRIES } from "./datos";
import { APART, MONTHS, SERVICES } from "./content";
import { COUNTRY_LIST, PK, REGIONS } from "./paquete";
import Flag from "./Flag";
import { Seal } from "./Logo";
import { Reveal } from "./Reveal";
import { Stamp } from "./Hero";
import { V } from "./v6";
import { IND } from "./ind";
import { CONTACT, ICONS } from "./shared";

const H2 = "font-display text-4xl font-bold tracking-tight @3xl:text-5xl";
const WRAP = "mx-auto max-w-7xl px-4 py-20 @3xl:px-6 @3xl:py-28";
const AUD_ICON = { legal: Scale, comercio: Store, industria: Factory };

export function Audiencias({ v, setPicked }) {
  const a = v.aud;
  const lang = Object.keys(V).find((k) => V[k] === v) || "es";
  const items = a.items.map((it) => (IND[it.k] ? { ...it, ...IND[it.k][lang] } : it));
  return (
    <section id="audiencias" className={`scroll-mt-16 ${WRAP}`}>
      <Reveal><h2 className={H2}>{a.title}</h2><p className="mt-3 max-w-3xl text-lg text-foreground/80">{a.sub}</p></Reveal>
      <div className="mt-12 grid gap-6 @5xl:grid-cols-3">
        {items.map((it, i) => {
          const Icon = AUD_ICON[it.k];
          return (
            <Reveal key={it.k} delay={i * 0.1}>
              <article className="glass flex h-full flex-col p-6 transition-transform duration-300 hover:-translate-y-1 @3xl:p-8">
                <Icon size={32} className="text-primary" aria-hidden="true" />
                <p className="mt-5 font-mono text-sm uppercase tracking-widest text-foreground/76">{it.name}</p>
                <h3 className="mt-2 font-display text-2xl font-bold leading-tight">{it.hook}</h3>
                <p className="mt-3 text-base text-foreground/80">{it.text}</p>
                <p className="mt-5 flex flex-wrap items-center gap-2 font-mono text-sm text-foreground/76">
                  {it.label || a.cases}:
                  {it.cases.map((c) => (it.href
                    ? <a key={c} href={it.href} target="_blank" rel="noreferrer" className="border border-verdict-fail px-2 py-0.5 text-verdict-fail underline underline-offset-4 hover:bg-verdict-fail hover:text-background">{c}<ArrowUpRight size={14} className="ml-1 inline align-baseline" aria-hidden="true" /></a>
                    : <span key={c} className="border border-verdict-fail px-2 py-0.5 text-verdict-fail">{c}</span>))}
                </p>
                {it.note && (
                  <p className="mt-5 border-l-2 border-primary bg-primary/5 py-2 pl-4 text-base text-foreground/85">
                    <span className="block font-mono text-sm uppercase tracking-widest text-primary">{it.noteLabel}</span>
                    {it.note}
                  </p>
                )}
                <a
                  href="#paquete"
                  onClick={() => setPicked(it.pick.toSorted((x, y) => x - y))}
                  className="mt-auto inline-flex min-h-11 items-center gap-2 self-start pt-6 font-medium text-primary underline underline-offset-4 hover:text-foreground"
                >
                  {a.build} <ArrowUpRight size={18} />
                </a>
              </article>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

export function Servicios({ t, lang, picked, togglePick }) {
  const pk = PK[lang];
  return (
    <section id="servicios" className="scroll-mt-16 border-t border-rule bg-sheet/60">
      <div className={WRAP}>
        <Reveal><h2 className={H2}>{t.sv.title}</h2><p className="mt-3 max-w-2xl text-lg text-foreground/80">{t.sv.sub}</p></Reveal>
        {[0, 1, 2].map((fam) => {
          const list = SERVICES.filter((s) => s.fam === fam);
          return (
            <div key={fam} className="mt-14">
              <h3 className="mb-4 font-mono text-sm uppercase tracking-widest text-primary">{t.sv.fams[fam]}</h3>
              <div className="grid gap-4 @3xl:grid-cols-2">
                {list.map((s, i) => {
                  const [name, desc, out, mode] = s[lang];
                  const Icon = ICONS[s.icon];
                  const span = list.length % 2 === 1 && i === list.length - 1 ? "@3xl:col-span-2" : "";
                  const idx = SERVICES.indexOf(s);
                  const on = picked.includes(idx);
                  return (
                    <Reveal key={s.icon} delay={(i % 2) * 0.08} className={span}>
                      <article className="glass grid h-full content-start gap-3 p-6">
                        <div className="flex items-start justify-between gap-4">
                          <Icon size={26} className="text-primary" aria-hidden="true" />
                          <span className="border border-rule px-2 py-0.5 font-mono text-sm text-foreground/76">{mode}</span>
                        </div>
                        <h4 className="font-display text-2xl font-bold">{name}</h4>
                        <p className="text-base text-foreground/82">{desc}</p>
                        <p className="font-mono text-sm text-foreground/78"><span className="text-foreground">{t.sv.out}:</span> {out}</p>
                        <button type="button" aria-pressed={on} onClick={() => togglePick(idx)} className={`mt-1 inline-flex min-h-11 items-center gap-2 justify-self-start border px-3 py-2 text-base ${on ? "border-primary bg-primary text-on-primary" : "border-rule text-foreground/80 hover:border-primary hover:text-primary"}`}>
                          {on ? <Check size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
                          {on ? pk.added : pk.add}
                        </button>
                      </article>
                    </Reveal>
                  );
                })}
              </div>
            </div>
          );
        })}
        <div className="glass mt-10 grid gap-2 border-dashed p-6 @3xl:grid-cols-[14rem_1fr] @3xl:gap-8">
          <div>
            <p className="font-mono text-sm uppercase tracking-widest text-foreground/76">{t.sv.apart}</p>
            <p className="mt-1 font-mono text-sm text-verdict-open">{t.sv.soon}</p>
          </div>
          <div>
            <h4 className="font-display text-xl font-bold">{APART[lang][0]}</h4>
            <p className="mt-1 text-base text-foreground/80">{APART[lang][1]}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Src({ u, label }) {
  return (
    <a href={u} target="_blank" rel="noreferrer" className="text-sm text-primary underline underline-offset-4">
      {label}<ArrowUpRight size={14} className="ml-1 inline align-baseline" />
    </a>
  );
}

export function Paises({ lang, u, pk, region, country, onRegion, onCountry }) {
  const reduce = useReducedMotion();
  const c = COUNTRIES.find((x) => x.id === country);
  const month = (d) => (lang === "es" ? d : d.replace(/^(\w{3})/, (m) => MONTHS[lang][m] || m));
  return (
    <section id="paises" className="scroll-mt-16 border-t border-rule">
      <div className={WRAP}>
        <Reveal><h2 className={H2}>{u.title}</h2><p className="mt-3 max-w-2xl text-lg text-foreground/80">{u.sub}</p></Reveal>
        <div className="mt-10 flex flex-wrap gap-2" role="group" aria-label={pk.region}>
          {REGIONS.map((r) => (
            <button key={r.id} type="button" aria-pressed={region === r.id} onClick={() => onRegion(r.id)} className={`min-h-11 border px-4 py-2 font-medium ${region === r.id ? "border-foreground bg-foreground text-background" : "border-rule text-foreground/78 hover:border-foreground"}`}>
              {r.name[lang]}
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={u.title}>
          {COUNTRY_LIST.filter((x) => x.region === region).map((k) => (
            <button key={k.id} type="button" aria-pressed={country === k.id} onClick={() => onCountry(k.id)} className={`inline-flex min-h-11 items-center gap-2 border px-4 py-2 font-medium ${country === k.id ? "border-primary bg-primary text-on-primary" : `${COUNTRIES.some((x) => x.id === k.id) ? "border-rule" : "border-dashed border-rule"} text-foreground/78 hover:border-primary hover:text-primary`}`}>
              <Flag id={k.id} />
              {k.name[lang]}
            </button>
          ))}
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={country} initial={reduce ? false : { opacity: 0, filter: "blur(6px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} exit={reduce ? undefined : { opacity: 0 }} transition={{ duration: 0.35 }}>
            {!c && <p className="glass mt-10 p-6 text-lg">{pk.noData(COUNTRY_LIST.find((x) => x.id === country).name[lang])}</p>}
            {c && (
              <>
                <div className="mt-10 grid gap-12 @5xl:grid-cols-2">
                  <div>
                    <h3 className="border-b border-foreground pb-3 font-mono text-sm uppercase tracking-widest text-foreground/78">{u.reg}</h3>
                    <div className="divide-y divide-rule">
                      {c.reg.map((r, i) => (
                        <div key={i} className="flex flex-col items-start gap-2 py-5">
                          <span className={`font-mono text-sm uppercase tracking-wider ${r.st === "v" ? "text-verdict-pass" : "text-verdict-open"}`}>{u.st[r.st]}</span>
                          <p className="text-base">{r[lang]}</p>
                          <Src u={r.u} label={u.src} />
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h3 className="border-b border-foreground pb-3 font-mono text-sm uppercase tracking-widest text-foreground/78">{u.cases}</h3>
                    <div className="divide-y divide-rule">
                      {c.cases.map((r, i) => (
                        <div key={i} className="flex flex-col items-start gap-2 py-5">
                          <span className="font-mono text-sm uppercase tracking-wider text-foreground/76">
                            {month(r.d)} · <span className={r.c === "p" ? "text-verdict-pass" : r.c === "d" ? "text-verdict-fail" : "text-verdict-open"}>{u.c[r.c]}</span>
                          </span>
                          <p className="text-base">{r[lang]}</p>
                          <Src u={r.u} label={u.src} />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="mt-10 border-t border-rule pt-6">
                  <span className="font-mono text-sm uppercase tracking-widest text-foreground/76">{u.ctx}</span>
                  {c.ctx ? (
                    <p className="mt-2 text-base">{c.ctx[lang]} <Src u={c.ctx.u} label={u.src} /></p>
                  ) : (
                    <p className="mt-2 text-base text-foreground/80">{u.noctx}</p>
                  )}
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}

const SEAL_TEXT = {
  es: "ICCA ENGINE · AUDITORÍA INDEPENDIENTE DE IA · ",
  pt: "ICCA ENGINE · AUDITORIA INDEPENDENTE DE IA · ",
  en: "ICCA ENGINE · INDEPENDENT AI AUDITS · ",
};

export function Quienes({ t, v, lang }) {
  const w = v.who;
  return (
    <section id="quienes" className="scroll-mt-16 border-t border-rule bg-sheet/60">
      <div className={WRAP}>
        <div className="grid items-center gap-12 @5xl:grid-cols-[1.4fr_1fr]">
          <Reveal>
            <h2 className={H2}>{w.title}</h2>
            <p className="mt-5 max-w-3xl text-2xl leading-snug text-foreground/90">{w.lead}</p>
          </Reveal>
          <Reveal delay={0.1} className="flex justify-center @5xl:justify-end"><Seal size={200} text={SEAL_TEXT[lang]} /></Reveal>
        </div>
        <div className="mt-12 grid gap-px border border-rule bg-rule @3xl:grid-cols-3">
          {w.facts.map(([n, x]) => (
            <div key={x} className="flex items-baseline gap-4 bg-sheet p-6">
              <span className="font-display text-5xl font-bold text-primary">{n}</span>
              <span className="text-base">{x}</span>
            </div>
          ))}
        </div>
        <div className="mt-6 grid gap-6 @3xl:grid-cols-2">
          {w.pillars.map(([h, b], i) => (
            <Reveal key={h} delay={(i % 2) * 0.08}>
              <div className="glass h-full p-6">
                <h3 className="font-display text-xl font-bold">{h}</h3>
                <p className="mt-2 text-base text-foreground/80">{b}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <h3 className="mt-16 font-display text-3xl font-bold">{w.how}</h3>
        <p className="mt-2 max-w-2xl text-lg text-foreground/80">{t.method.sub}</p>
        <ol className="mt-8 grid gap-px border border-rule bg-rule @3xl:grid-cols-4">
          {t.method.steps.map(([h, b], i) => (
            <li key={h} className="bg-sheet p-6">
              <span className="font-mono text-sm text-primary">{i + 1}</span>
              <h4 className="mt-2 font-display text-xl font-bold">{h}</h4>
              <p className="mt-2 text-base text-foreground/80">{b}</p>
            </li>
          ))}
        </ol>
        <div className="mt-10 grid gap-8 @3xl:grid-cols-3">
          {t.method.verdicts.map(([kind, def], i) => (
            <div key={kind} className="flex flex-col items-start gap-4">
              <Stamp kind={kind} delay={i * 0.25} tilt={[-3, 2, -2][i]} />
              <p className="text-lg">{def}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Faq({ t }) {
  return (
    <section id="preguntas" aria-labelledby="preguntas-titulo" className="scroll-mt-16 border-t border-rule">
      <div className="mx-auto max-w-4xl px-4 py-20 @3xl:px-6 @3xl:py-28">
        <h2 id="preguntas-titulo" className={H2}>{t.faq.title}</h2>
        <div className="mt-10 divide-y divide-rule border-y border-rule">
          {t.faq.items.map(([q, a]) => (
            <details key={q} className="group py-5">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 text-lg font-medium">
                <Plus size={22} className="shrink-0 text-primary motion-safe:transition-transform group-open:rotate-45" aria-hidden="true" />
                {q}
              </summary>
              <p className="mt-3 max-w-3xl text-base text-foreground/82">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Closing({ t, mail }) {
  return (
    <section className="bg-band text-band-foreground">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-20 @3xl:flex-row @3xl:items-end @3xl:justify-between @3xl:px-6 @3xl:py-24">
        <div>
          <h2 className="font-display text-4xl font-bold tracking-tight @3xl:text-5xl">{t.s4}</h2>
          <p className="mt-3 text-lg text-band-foreground/80">{t.s4sub}</p>
        </div>
        <a href={mail} className="inline-flex min-h-12 items-center gap-2 break-all bg-band-foreground px-5 py-3 font-medium text-band hover:bg-primary hover:text-on-primary">
          {CONTACT} <ArrowUpRight size={18} />
        </a>
      </div>
    </section>
  );
}

export function FloatCta({ v, mail }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(false);
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    const on = () => setShown(window.scrollY > 900);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const f = v.float;
  return (
    <AnimatePresence>
      {shown && !closed && (
        <motion.aside
          initial={reduce ? false : { opacity: 0, y: 24, filter: "blur(8px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={reduce ? undefined : { opacity: 0, y: 12, filter: "blur(8px)" }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="glass-strong fixed inset-x-4 bottom-4 z-40 p-4 shadow-2xl @3xl:left-auto @3xl:right-6 @3xl:w-80"
          aria-label={f.title}
        >
          <button type="button" onClick={() => setClosed(true)} aria-label={f.close} className="absolute right-1 top-1 inline-flex size-10 items-center justify-center text-foreground/72 hover:text-primary"><X size={18} /></button>
          <p className="pr-8 font-display text-lg font-bold">{f.title}</p>
          <p className="mt-1 text-base text-foreground/80">{f.text}</p>
          <a href={mail} className="mt-3 inline-flex min-h-11 items-center gap-2 bg-verdict-fail px-4 py-2 font-medium text-background hover:bg-foreground">{f.cta} <ArrowUpRight size={16} /></a>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
