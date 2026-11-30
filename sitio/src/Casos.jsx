// «Lo que ya costó»: casos con fuente, filtro por sector y páginas de a tres con transición.
import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { CASOS } from "./casos_datos";
import { MONTHS } from "./content";
import { V } from "./v6";

const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const stamp = (d) => {
  const [m, y] = d.split(" ");
  return Number(y) * 12 + MES.indexOf(m);
};
const PER_PAGE = 3;
const tone = { legal: "text-primary border-primary", comercio: "text-verdict-pass border-verdict-pass", industria: "text-verdict-open border-verdict-open", otros: "text-foreground/76 border-rule" };

export default function Casos({ lang }) {
  const t = V[lang].casos;
  const reduce = useReducedMotion();
  const [sector, setSector] = useState("all");
  const [page, setPage] = useState(0);
  const list = useMemo(
    () => CASOS.filter((c) => sector === "all" || c.sector === sector).sort((a, b) => stamp(b.d) - stamp(a.d)),
    [sector],
  );
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  const cur = Math.min(page, pages - 1);
  const slice = list.slice(cur * PER_PAGE, cur * PER_PAGE + PER_PAGE);
  const month = (d) => (lang === "es" ? d : d.replace(/^(\w{3})/, (m) => MONTHS[lang][m] || m));
const go = (n) => setPage(Math.max(0, Math.min(pages - 1, n)));
  const pick = (s) => { setSector(s); setPage(0); };

  return (
    <div>
      <div className="mt-10 flex flex-wrap gap-2" role="group" aria-label={t.title}>
        {t.filters.map(([k, label]) => (
          <button key={k} type="button" aria-pressed={sector === k} onClick={() => pick(k)} className={`min-h-11 border px-4 py-2 font-medium ${sector === k ? "border-foreground bg-foreground text-background" : "border-rule text-foreground/78 hover:border-foreground"}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="relative mt-8 min-h-[26rem]" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${sector}-${cur}`}
            className="grid gap-5 @5xl:grid-cols-3"
            initial={reduce ? false : { opacity: 0, y: 18, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={reduce ? undefined : { opacity: 0, y: -12, filter: "blur(6px)" }}
            transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
          >
            {slice.length === 0 && <p className="text-lg text-foreground/78">{t.none}</p>}
            {slice.map((c) => {
              const x = c[lang];
              return (
                <article key={c.name} className="glass grid content-start gap-3 p-6">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-sm uppercase tracking-wider text-foreground/72">{month(c.d)}</span>
                    <span className={`border px-2 py-0.5 font-mono text-sm uppercase tracking-wider ${tone[c.sector]}`}>{t.sectors[c.sector]}</span>
                  </div>
                  <h3 className="font-display text-xl font-bold leading-snug">{c.name}</h3>
                  <p className="text-base text-foreground/85">{x.what}</p>
                  <div className="mt-1 border-t border-rule pt-3">
                    <span className="font-mono text-sm uppercase tracking-widest text-foreground/72">{t.cost}</span>
                    <p className="mt-1 font-mono text-base font-medium text-verdict-fail">{x.cost}</p>
                  </div>
                  <a href={c.u} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 justify-self-start text-sm text-primary underline underline-offset-4">
                    {x.src}
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                </article>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-foreground pt-5">
        <p className="font-mono text-sm text-foreground/78">
          {t.page} {cur + 1} {t.of} {pages}
        </p>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => go(cur - 1)} disabled={cur === 0} className="inline-flex min-h-11 items-center gap-1 border border-rule px-3 hover:border-primary disabled:opacity-40 disabled:hover:border-rule">
            <ChevronLeft size={18} aria-hidden="true" />
            {t.prev}
          </button>
          <div className="hidden gap-1 @3xl:flex">
            {Array.from({ length: pages }).map((_, i) => (
              <button key={i} type="button" aria-label={`${t.page} ${i + 1}`} aria-current={i === cur} onClick={() => go(i)} className={`size-11 border font-mono text-sm ${i === cur ? "border-primary bg-primary text-on-primary" : "border-rule hover:border-primary"}`}>
                {i + 1}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => go(cur + 1)} disabled={cur === pages - 1} className="inline-flex min-h-11 items-center gap-1 border border-rule px-3 hover:border-primary disabled:opacity-40 disabled:hover:border-rule">
            {t.next}
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
