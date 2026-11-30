/*
  Sujeto: ICCA Engine, auditoría independiente de lo que las empresas dicen que hace su IA.
  Público: gerencias, estudios y equipos técnicos de 11 países, en español, portugués e inglés.
  Tarea única: que el visitante confíe en el rigor y pida una revisión gratuita de su cifra.

  Diseño. Tipo: Schibsted Grotesk para todo, IBM Plex Mono sólo en cifras y veredictos.
  Color: papel de informe de día, tinta de noche; violeta de sello como único acento; verde, rojo y gris
  de veredicto sólo donde hay veredicto. Firma: los sellos PASS, FAIL y NO MEDIDO y la calculadora de margen.
  Estructura: hero con informe real, servicios en tres frentes, calculadora, proceso numerado (es secuencia),
  armador de paquete por región y servicio (la entrega depende de lo que se pida), países con fuente, límites, preguntas. Sin clientes, años, equipo ni certificaciones afirmados.
*/
import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight, Ban, Bot, Check, ClipboardCheck, FileSearch, Menu, Moon, Plus, Repeat, Scale, ScanText, ShieldAlert, Siren, Sun, Workflow, X,
} from "lucide-react";
import { COUNTRIES, UI } from "./datos";
import { APART, LANGS, MONTHS, SERVICES } from "./content";
import { T } from "./content_v5";
import { COUNTRY_LIST, DELIVERY, PK, PRESETS, REGIONS } from "./paquete";

const CONTACT = "profeabrahamm@gmail.com";
const ICONS = { Bot, ClipboardCheck, FileSearch, Repeat, Scale, ScanText, ShieldAlert, Siren, Workflow };

const stampStyle = {
  PASS: "text-verdict-pass border-verdict-pass",
  FAIL: "text-verdict-fail border-verdict-fail",
  "NO MEDIDO": "text-verdict-open border-verdict-open",
};

function readLang() {
  try {
    const q = new URLSearchParams(window.location.search).get("lang");
    if (LANGS.includes(q)) return q;
    const s = window.localStorage.getItem("icca-lang");
    if (LANGS.includes(s)) return s;
  } catch (e) { /* sin almacenamiento */ }
  const n = (navigator.language || "es").slice(0, 2).toLowerCase();
  return LANGS.includes(n) ? n : "es";
}

function Stamp({ kind, delay = 0, tilt = -3, small = false }) {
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

// Intervalo de Wilson al 95 %. p entre 0 y 1.
function wilson(p, n) {
  const z = 1.96;
  const d = 1 + (z * z) / n;
  const c = (p + (z * z) / (2 * n)) / d;
  const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [Math.max(0, c - h), Math.min(1, c + h)];
}
const toNum = (s) => Number(String(s).replace(",", ".").trim());

function Calculator({ t, lang }) {
  const pct = lang === "en" ? "%" : " %";
  const [p, setP] = useState("99");
  const [n, setN] = useState("100");
  const pv = toNum(p);
  const nv = toNum(n);
  const ok = p !== "" && n !== "" && Number.isFinite(pv) && Number.isFinite(nv) && pv >= 0 && pv <= 100 && nv >= 1;
  const fmt = useMemo(() => new Intl.NumberFormat(lang, { maximumFractionDigits: 1, minimumFractionDigits: 1 }), [lang]);
  const int = useMemo(() => new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }), [lang]);
  const [lo, hi] = ok ? wilson(pv / 100, Math.round(nv)) : [0, 0];
  const field = "w-full border border-rule bg-background px-4 py-3 font-mono text-lg text-foreground focus:border-primary focus:outline-none";
  return (
    <div className="grid gap-10 @5xl:grid-cols-[1fr_1.3fr] @5xl:gap-16">
      <div className="grid content-start gap-6">
        <label className="grid gap-2">
          <span className="text-base text-foreground/75">{t.calc.p}</span>
          <input className={field} inputMode="decimal" value={p} onChange={(e) => setP(e.target.value)} aria-label={t.calc.p} />
        </label>
        <label className="grid gap-2">
          <span className="text-base text-foreground/75">{t.calc.n}</span>
          <input className={field} inputMode="numeric" value={n} onChange={(e) => setN(e.target.value)} aria-label={t.calc.n} />
        </label>
      </div>
      <div aria-live="polite">
        {ok ? (
          <>
            <p className="font-display text-2xl font-bold leading-snug @3xl:text-3xl">
              {t.calc.res(int.format(Math.round(nv)), fmt.format(pv), fmt.format(lo * 100), fmt.format(hi * 100))}
            </p>
            <div className="mt-8">
              <div className="flex justify-between font-mono text-sm text-foreground/72">
                <span>0{pct}</span>
                <span>{t.calc.scale}</span>
                <span>100{pct}</span>
              </div>
              <div className="relative mt-2 h-10 border border-rule bg-background">
                <div className="absolute inset-y-0 bg-primary/30" style={{ left: `${lo * 100}%`, width: `${Math.max((hi - lo) * 100, 0.6)}%` }} />
                <div className="absolute inset-y-[-6px] w-0.5 bg-primary" style={{ left: `${pv}%` }} />
              </div>
              <p className="mt-3 font-mono text-sm text-primary">
                {t.calc.claimed}: {fmt.format(pv)}{pct}
              </p>
            </div>
            <p className="mt-6 font-mono text-sm text-foreground/78">{t.calc.need(int.format(385))}</p>
          </>
        ) : (
          <p className="text-lg text-verdict-fail">{t.calc.bad}</p>
        )}
        <p className="mt-6 border-l-2 border-rule pl-4 text-base text-foreground/78">{t.calc.limit}</p>
      </div>
    </div>
  );
}

function Builder({ lang, region, onRegion, country, onCountry, picked, setPicked, delivLang, setDelivLang, data }) {
  const p = PK[lang];
  const countries = COUNTRY_LIST.filter((x) => x.region === region);
  const sel = COUNTRY_LIST.find((x) => x.id === country);
  const toggle = (i) => setPicked((cur) => (cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i].sort((x, y) => x - y)));
  const names = picked.map((i) => SERVICES[i][lang][0]);
  const regionName = REGIONS.find((r) => r.id === region).name[lang];
  const mail = `mailto:${CONTACT}?subject=${encodeURIComponent(p.mailSubject)}&body=${encodeURIComponent(p.mailBody(sel.name[lang], regionName, names.join("; "), p.langName[delivLang]))}`;
  const chip = (on) => `min-h-11 border px-4 py-2 font-medium ${on ? "border-primary bg-primary text-on-primary" : "border-rule text-foreground/78 hover:border-primary hover:text-primary"}`;
  const label = "font-mono text-sm uppercase tracking-widest text-foreground/72";
  return (
    <div className="mt-12 grid gap-12">
      <div>
        <h3 className="font-display text-2xl font-bold"><span className="mr-3 font-mono text-base text-primary">1</span>{p.s1}</h3>
        <div className="mt-5 grid gap-5">
          <div>
            <p className={label}>{p.region}</p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={p.region}>
              {REGIONS.map((r) => (
                <button key={r.id} type="button" aria-pressed={region === r.id} onClick={() => onRegion(r.id)} className={chip(region === r.id)}>
                  {r.name[lang]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className={label}>{p.country}</p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={p.country}>
              {countries.map((k) => (
                <button key={k.id} type="button" aria-pressed={country === k.id} onClick={() => onCountry(k.id)} className={chip(country === k.id)}>
                  {k.name[lang]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div>
        <h3 className="font-display text-2xl font-bold"><span className="mr-3 font-mono text-base text-primary">2</span>{p.s2}</h3>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className={`${label} mr-2`}>{p.presets}</span>
          {PRESETS.map((ids, k) => (
            <button key={k} type="button" onClick={() => setPicked(ids.slice().sort((x, y) => x - y))} className="min-h-11 border border-dashed border-rule px-4 py-2 text-foreground/80 hover:border-primary hover:text-primary">
              {p.presetNames[k]}
            </button>
          ))}
          <button type="button" onClick={() => setPicked([])} className="min-h-11 px-3 py-2 text-foreground/72 underline underline-offset-4 hover:text-primary">
            {p.clear}
          </button>
        </div>
        <div className="mt-5 grid gap-px border border-rule bg-rule @3xl:grid-cols-3">
          {SERVICES.map((s, i) => {
            const Icon = ICONS[s.icon];
            const on = picked.includes(i);
            return (
              <button key={s.icon} type="button" aria-pressed={on} onClick={() => toggle(i)} className={`flex min-h-16 items-center gap-3 p-4 text-left ${on ? "bg-primary text-on-primary" : "bg-sheet hover:bg-background"}`}>
                <Icon size={22} className={on ? "" : "text-primary"} aria-hidden="true" />
                <span className="flex-1 text-base font-medium">{s[lang][0]}</span>
                {on && <Check size={20} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <h3 className="font-display text-2xl font-bold"><span className="mr-3 font-mono text-base text-primary">3</span>{p.s3}</h3>
        {picked.length === 0 ? (
          <p className="mt-5 border border-dashed border-rule p-6 text-lg text-foreground/78">{p.empty}</p>
        ) : (
          <div className="mt-5 grid gap-px border border-rule bg-rule">
            {picked.map((i) => {
              const s = SERVICES[i];
              const d = DELIVERY[i];
              return (
                <article key={s.icon} className="grid gap-4 bg-sheet p-6 @3xl:grid-cols-[1fr_1fr_1fr] @3xl:gap-8">
                  <div>
                    <h4 className="font-display text-xl font-bold">{s[lang][0]}</h4>
                    <p className="mt-2 inline-block border border-rule px-2 py-0.5 font-mono text-sm text-foreground/76">{s[lang][3]}</p>
                    {d.auth && <p className="mt-3 font-mono text-sm text-verdict-fail">{p.auth}</p>}
                  </div>
                  <div>
                    <p className={label}>{p.deliver}</p>
                    <ul className="mt-2 grid gap-2 text-base">
                      {d[lang].e.map((x) => (
                        <li key={x} className="flex gap-2"><Check size={18} className="mt-1 shrink-0 text-verdict-pass" aria-hidden="true" /><span>{x}</span></li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className={label}>{p.needs}</p>
                    <ul className="mt-2 grid gap-2 text-base text-foreground/80">
                      {d[lang].n.map((x) => (
                        <li key={x} className="flex gap-2"><Plus size={18} className="mt-1 shrink-0 text-primary" aria-hidden="true" /><span>{x}</span></li>
                      ))}
                    </ul>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        {picked.includes(6) && (
          <p className="mt-4 border-l-2 border-primary pl-4 text-base">
            {data ? p.inCountry(sel.name[lang], data.reg.length, data.cases.length) : p.noData(sel.name[lang])}{" "}
            {data && (
              <a href="#paises" className="text-primary underline underline-offset-4">{p.see}</a>
            )}
          </p>
        )}
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4 border-t border-foreground pt-6">
          <div className="flex items-center gap-2" role="group" aria-label={p.lang}>
            <span className={label}>{p.lang}</span>
            <div className="flex font-mono text-sm">
              {LANGS.map((l) => (
                <button key={l} type="button" aria-pressed={delivLang === l} onClick={() => setDelivLang(l)} className={`min-h-10 min-w-10 border border-rule px-2 uppercase ${delivLang === l ? "bg-primary text-on-primary" : "text-foreground/76 hover:text-primary"}`}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <p className="flex-1 font-mono text-sm text-foreground/78">{p.sum(picked.length, sel.name[lang], p.langName[delivLang])}</p>
          <a href={mail} aria-disabled={picked.length === 0} className={`inline-flex min-h-12 items-center gap-2 px-5 py-3 font-medium ${picked.length === 0 ? "pointer-events-none bg-rule text-foreground/60" : "bg-primary text-on-primary hover:bg-foreground hover:text-background"}`}>
            {p.quote} <ArrowUpRight size={18} />
          </a>
        </div>
        <p className="mt-3 text-base text-foreground/72">{p.quoteNote}</p>
      </div>
    </div>
  );
}

function Seal({ className = "" }) {
  return (
    <span className={`inline-flex size-8 items-center justify-center border-2 border-primary font-mono text-sm font-bold text-primary ${className}`} aria-hidden="true">
      IE
    </span>
  );
}

export default function App() {
  const [lang, setLang] = useState(readLang);
  const [dark, setDark] = useState(() => typeof document !== "undefined" && document.documentElement.classList.contains("dark"));
  const [open, setOpen] = useState(false);
  const [country, setCountry] = useState(() => (readLang() === "en" ? "us" : "ar"));
  const [region, setRegion] = useState(() => (readLang() === "en" ? "na" : "sa"));
  const [picked, setPicked] = useState([]);
  const [delivLangSel, setDelivLang] = useState(null);
  const delivLang = delivLangSel || lang;
  const t = T[lang];
  const u = UI[lang];
  const pk = PK[lang];
  const c = COUNTRIES.find((x) => x.id === country);
  const onRegion = (r) => {
    setRegion(r);
    const list = COUNTRY_LIST.filter((x) => x.region === r);
    if (!list.some((x) => x.id === country)) {
      const withData = list.find((x) => COUNTRIES.some((k) => k.id === x.id));
      setCountry((withData || list[0]).id);
    }
  };
  const onCountry = (id) => {
    setCountry(id);
    setRegion(COUNTRY_LIST.find((x) => x.id === id).region);
  };
  const togglePick = (i) => setPicked((cur) => (cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i].sort((x, y) => x - y)));
  const mail = `mailto:${CONTACT}?subject=${encodeURIComponent(t.mailSubject)}`;
  const month = (d) => (lang === "es" ? d : d.replace(/^(\w{3})/, (m) => MONTHS[lang][m] || m));

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t.meta.title;
    const m = document.querySelector('meta[name="description"]');
    if (m) m.setAttribute("content", t.meta.desc);
    try {
      window.localStorage.setItem("icca-lang", lang);
      const url = new URL(window.location.href);
      url.searchParams.set("lang", lang);
      window.history.replaceState(null, "", url);
    } catch (e) { /* sin almacenamiento */ }
  }, [lang, t]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    const tc = document.querySelector('meta[name="theme-color"]');
    if (tc) tc.setAttribute("content", dark ? "#16121f" : "#f6f6f9");
    try { window.localStorage.setItem("icca-theme", dark ? "dark" : "light"); } catch (e) { /* sin almacenamiento */ }
  }, [dark]);

  const pickLang = (l) => {
    setLang(l);
    if (country === "ar" || country === "us") {
      setCountry(l === "en" ? "us" : "ar");
      setRegion(l === "en" ? "na" : "sa");
    }
  };

  const langs = (className = "") => (
    <div className={`flex font-mono text-sm ${className}`} role="group" aria-label={t.lang}>
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => pickLang(l)}
          aria-pressed={lang === l}
          className={`min-h-10 min-w-10 px-2 uppercase ${lang === l ? "bg-primary text-on-primary" : "text-foreground/76 hover:text-primary"}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
  const themeBtn = () => (
    <button
      type="button"
      onClick={() => setDark((d) => !d)}
      aria-label={`${t.theme}: ${dark ? t.themeLight : t.themeDark}`}
      className="inline-flex size-10 items-center justify-center text-foreground/78 hover:text-primary"
    >
      {dark ? <Sun size={20} /> : <Moon size={20} />}
    </button>
  );

  return (
    <div className="@container min-h-screen bg-background text-foreground">
      <a href="#top" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-30 focus:bg-primary focus:px-3 focus:py-2 focus:text-on-primary">
        {t.skip}
      </a>
      <header className="sticky top-0 z-20 border-b border-rule bg-background/92 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2 @3xl:px-6">
          <a href="#top" className="flex items-center gap-3 font-display text-lg font-bold tracking-tight">
            <Seal />
            <span>
              ICCA <span className="text-primary">Engine</span>
            </span>
          </a>
          <nav className="hidden items-center gap-6 text-sm @5xl:flex" aria-label="Principal">
            {t.nav.map(([h, l]) => (
              <a key={h} href={h} className="text-foreground/78 hover:text-primary">
                {l}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-1">
            {langs("hidden @3xl:flex")}
            {themeBtn()}
            <a href={mail} className="ml-2 hidden bg-foreground px-3 py-2 text-sm text-background hover:bg-primary hover:text-on-primary @5xl:inline-block">
              {t.cta}
            </a>
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-label={t.menu}
              className="inline-flex size-10 items-center justify-center text-foreground/80 @5xl:hidden"
            >
              {open ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
        {open && (
          <div className="border-t border-rule bg-background px-4 pb-6 pt-2 @5xl:hidden">
            <nav className="grid" aria-label="Móvil">
              {t.nav.map(([h, l]) => (
                <a key={h} href={h} onClick={() => setOpen(false)} className="border-b border-rule py-3 text-lg">
                  {l}
                </a>
              ))}
            </nav>
            <div className="mt-4 flex items-center justify-between @3xl:hidden">
              <span className="text-sm text-foreground/72">{t.lang}</span>
              {langs()}
            </div>
            <a href={mail} className="mt-4 block bg-primary px-4 py-3 text-center font-medium text-on-primary">
              {t.cta}
            </a>
          </div>
        )}
      </header>

      <main id="top">
        <section className="mx-auto grid max-w-6xl gap-12 px-4 pb-16 pt-12 @3xl:px-6 @5xl:grid-cols-[1.05fr_1fr] @5xl:items-center @5xl:pb-24 @5xl:pt-24">
          <div>
            <h1 className="font-display text-5xl font-bold leading-[1.02] tracking-tight @3xl:text-7xl">
              {t.h1[0]}
              <br />
              <span className="text-primary">{t.h1[1]}</span>
              <br />
              {t.h1[2]}
            </h1>
            <p className="mt-8 max-w-xl text-xl text-foreground/75">{t.sub}</p>
            <a href={mail} className="mt-10 inline-flex min-h-12 items-center gap-2 bg-primary px-5 py-3 font-medium text-on-primary hover:bg-foreground hover:text-background">
              {t.cta2} <ArrowUpRight size={18} />
            </a>
            <p className="mt-3 text-base text-foreground/72">{t.cta2note}</p>
          </div>

          <div>
            <div className="relative border border-rule bg-sheet p-5 shadow-[6px_6px_0_0_var(--color-rule)] @3xl:p-8">
              <p className="font-mono text-sm uppercase tracking-widest text-foreground/72">{t.report}</p>
              <dl className="mt-5 divide-y divide-rule">
                {t.rows.map(([k, v]) => (
                  <div key={k} className="grid gap-1 py-3 @md:grid-cols-[8.5rem_1fr] @md:gap-4">
                    <dt className="text-sm text-foreground/72">{k}</dt>
                    <dd className="font-mono text-sm leading-relaxed">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-6 grid gap-4 border-t border-rule pt-6">
                {t.stamps.map(([kind, label], i) => (
                  <div key={kind} className="grid items-center gap-2 py-1 @md:grid-cols-[11rem_1fr] @md:gap-4">
                    <div className="pl-2">
                      <Stamp kind={kind} delay={0.5 + i * 0.35} tilt={[-3, 2, -2][i]} small />
                    </div>
                    <span className="text-base">{label}</span>
                  </div>
                ))}
              </div>
            </div>
            <p className="mt-4 text-base text-foreground/72">{t.reportNote}</p>
          </div>
        </section>

        <div className="border-y border-rule bg-sheet">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 @3xl:px-6">
            <p className="font-mono text-sm text-foreground/78">{t.cover}</p>
            <div className="flex flex-wrap gap-2">
              {REGIONS.map((r) => (
                <a key={r.id} href="#paquete" onClick={() => onRegion(r.id)} className="inline-flex min-h-10 items-center border border-rule px-3 py-1.5 text-base hover:border-primary hover:text-primary">
                  {r.name[lang]}
                </a>
              ))}
            </div>
          </div>
        </div>

        <section id="servicios" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-20 @3xl:px-6 @3xl:py-24">
          <h2 className="font-display text-4xl font-bold tracking-tight">{t.sv.title}</h2>
          <p className="mt-3 max-w-2xl text-lg text-foreground/78">{t.sv.sub}</p>
          {[0, 1, 2].map((fam) => {
            const list = SERVICES.filter((s) => s.fam === fam);
            return (
              <div key={fam} className="mt-14">
                <h3 className="mb-4 font-mono text-sm uppercase tracking-widest text-primary">{t.sv.fams[fam]}</h3>
                <div className="grid gap-px border border-rule bg-rule @3xl:grid-cols-2">
                  {list.map((s, i) => {
                    const [name, desc, out, mode] = s[lang];
                    const Icon = ICONS[s.icon];
                    const span = list.length % 2 === 1 && i === list.length - 1 ? "@3xl:col-span-2" : "";
                    const idx = SERVICES.indexOf(s);
                    const on = picked.includes(idx);
                    return (
                      <article key={s.icon} className={`grid content-start gap-3 bg-sheet p-6 ${span}`}>
                        <div className="flex items-start justify-between gap-4">
                          <Icon size={26} className="text-primary" aria-hidden="true" />
                          <span className="border border-rule px-2 py-0.5 font-mono text-sm text-foreground/76">{mode}</span>
                        </div>
                        <h4 className="font-display text-2xl font-bold">{name}</h4>
                        <p className="text-base text-foreground/80">{desc}</p>
                        <p className="font-mono text-sm text-foreground/76">
                          <span className="text-foreground">{t.sv.out}:</span> {out}
                        </p>
                        <button type="button" aria-pressed={on} onClick={() => togglePick(idx)} className={`mt-1 inline-flex min-h-11 items-center gap-2 justify-self-start border px-3 py-2 text-base ${on ? "border-primary bg-primary text-on-primary" : "border-rule text-foreground/80 hover:border-primary hover:text-primary"}`}>
                          {on ? <Check size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
                          {on ? pk.added : pk.add}
                        </button>
                      </article>
                    );
                  })}
                </div>
              </div>
            );
          })}
          <div className="mt-10 grid gap-2 border border-dashed border-rule p-6 @3xl:grid-cols-[14rem_1fr] @3xl:gap-8">
            <div>
              <p className="font-mono text-sm uppercase tracking-widest text-foreground/72">{t.sv.apart}</p>
              <p className="mt-1 font-mono text-sm text-verdict-open">{t.sv.soon}</p>
            </div>
            <div>
              <h4 className="font-display text-xl font-bold">{APART[lang][0]}</h4>
              <p className="mt-1 text-base text-foreground/75">{APART[lang][1]}</p>
            </div>
          </div>
        </section>

        <section id="paquete" className="scroll-mt-16 border-t border-rule">
          <div className="mx-auto max-w-6xl px-4 py-20 @3xl:px-6 @3xl:py-24">
            <h2 className="font-display text-4xl font-bold tracking-tight">{pk.title}</h2>
            <p className="mt-3 max-w-3xl text-lg text-foreground/78">{pk.sub}</p>
            <p className="mt-3 max-w-3xl font-mono text-sm text-primary">{pk.together}</p>
            <Builder lang={lang} region={region} onRegion={onRegion} country={country} onCountry={onCountry} picked={picked} setPicked={setPicked} delivLang={delivLang} setDelivLang={setDelivLang} data={c} />
          </div>
        </section>

        <section id="tucifra" className="scroll-mt-16 border-t border-rule bg-sheet">
          <div className="mx-auto max-w-6xl px-4 py-20 @3xl:px-6 @3xl:py-24">
            <h2 className="font-display text-4xl font-bold tracking-tight">{t.calc.title}</h2>
            <p className="mb-12 mt-3 max-w-2xl text-lg text-foreground/78">{t.calc.sub}</p>
            <Calculator t={t} lang={lang} />
          </div>
        </section>

        <section id="metodo" className="scroll-mt-16 mx-auto max-w-6xl px-4 py-20 @3xl:px-6 @3xl:py-24">
          <h2 className="font-display text-4xl font-bold tracking-tight">{t.method.title}</h2>
          <p className="mt-3 max-w-2xl text-lg text-foreground/78">{t.method.sub}</p>
          <ol className="mt-12 grid gap-px border border-rule bg-rule @3xl:grid-cols-4">
            {t.method.steps.map(([h, b], i) => (
              <li key={h} className="bg-sheet p-6">
                <span className="font-mono text-sm text-primary">{i + 1}</span>
                <h3 className="mt-2 font-display text-xl font-bold">{h}</h3>
                <p className="mt-2 text-base text-foreground/75">{b}</p>
              </li>
            ))}
          </ol>
          <div className="mt-12 grid gap-8 @3xl:grid-cols-3">
            {t.method.verdicts.map(([kind, def], i) => (
              <div key={kind} className="flex flex-col items-start gap-4">
                <Stamp kind={kind} delay={i * 0.25} tilt={[-3, 2, -2][i]} />
                <p className="text-lg">{def}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="paises" className="scroll-mt-16 border-t border-rule">
          <div className="mx-auto max-w-6xl px-4 py-20 @3xl:px-6 @3xl:py-24">
            <h2 className="font-display text-4xl font-bold tracking-tight">{u.title}</h2>
            <p className="mt-3 max-w-2xl text-lg text-foreground/78">{u.sub}</p>
            <div className="mt-10 flex flex-wrap gap-2" role="group" aria-label={pk.region}>
              {REGIONS.map((r) => (
                <button key={r.id} type="button" aria-pressed={region === r.id} onClick={() => onRegion(r.id)} className={`min-h-11 border px-4 py-2 font-medium ${region === r.id ? "border-foreground bg-foreground text-background" : "border-rule text-foreground/78 hover:border-foreground"}`}>
                  {r.name[lang]}
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={u.title}>
              {COUNTRY_LIST.filter((x) => x.region === region).map((k) => (
                <button
                  key={k.id}
                  type="button"
                  aria-pressed={country === k.id}
                  onClick={() => onCountry(k.id)}
                  className={`min-h-11 border px-4 py-2 font-medium ${country === k.id ? "border-primary bg-primary text-on-primary" : `${COUNTRIES.some((x) => x.id === k.id) ? "border-rule" : "border-dashed border-rule"} text-foreground/78 hover:border-primary hover:text-primary`}`}
                >
                  {k.name[lang]}
                </button>
              ))}
            </div>
            {!c && (
              <p className="mt-10 border border-dashed border-rule p-6 text-lg text-foreground/78">{pk.noData(COUNTRY_LIST.find((x) => x.id === country).name[lang])}</p>
            )}
            {c && (
            <>
            <div className="mt-10 grid gap-12 @5xl:grid-cols-2" key={c.id}>
              <div>
                <h3 className="border-b border-foreground pb-3 font-mono text-sm uppercase tracking-widest text-foreground/72">{u.reg}</h3>
                <div className="divide-y divide-rule">
                  {c.reg.map((r, i) => (
                    <div key={i} className="flex flex-col items-start gap-2 py-5">
                      <span className={`font-mono text-sm uppercase tracking-wider ${r.st === "v" ? "text-verdict-pass" : "text-verdict-open"}`}>{u.st[r.st]}</span>
                      <p className="text-base">{r[lang]}</p>
                      <a href={r.u} target="_blank" rel="noreferrer" className="text-sm text-primary underline underline-offset-4">
                        {u.src}
                        <ArrowUpRight size={14} className="ml-1 inline align-baseline" />
                      </a>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="border-b border-foreground pb-3 font-mono text-sm uppercase tracking-widest text-foreground/72">{u.cases}</h3>
                <div className="divide-y divide-rule">
                  {c.cases.map((r, i) => (
                    <div key={i} className="flex flex-col items-start gap-2 py-5">
                      <span className="font-mono text-sm uppercase tracking-wider text-foreground/72">
                        {month(r.d)} · <span className={r.c === "p" ? "text-verdict-pass" : r.c === "d" ? "text-verdict-fail" : "text-verdict-open"}>{u.c[r.c]}</span>
                      </span>
                      <p className="text-base">{r[lang]}</p>
                      <a href={r.u} target="_blank" rel="noreferrer" className="text-sm text-primary underline underline-offset-4">
                        {u.src}
                        <ArrowUpRight size={14} className="ml-1 inline align-baseline" />
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-10 border-t border-rule pt-6">
              <span className="font-mono text-sm uppercase tracking-widest text-foreground/72">{u.ctx}</span>
              {c.ctx ? (
                <p className="mt-2 text-base">
                  {c.ctx[lang]}{" "}
                  <a href={c.ctx.u} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-4">
                    {u.src}
                    <ArrowUpRight size={14} className="ml-1 inline align-baseline" />
                  </a>
                </p>
              ) : (
                <p className="mt-2 text-base text-foreground/78">{u.noctx}</p>
              )}
            </div>
            </>
            )}
          </div>
        </section>

        <section id="costo" className="border-t border-rule bg-sheet">
          <div className="mx-auto max-w-6xl px-4 py-20 @3xl:px-6 @3xl:py-24">
            <h2 className="font-display text-4xl font-bold tracking-tight">{t.s2}</h2>
            <p className="mt-3 max-w-2xl text-lg text-foreground/78">{t.s2sub}</p>
            <div className="mt-12 hidden grid-cols-[6rem_12rem_1fr_13rem_8rem] gap-6 border-b border-foreground pb-3 font-mono text-sm uppercase tracking-widest text-foreground/72 @5xl:grid">
              {t.cols.map((x) => (
                <span key={x}>{x}</span>
              ))}
            </div>
            <div className="divide-y divide-rule">
              {t.log.map(([date, name, what, cost, src, url]) => (
                <div key={name} className="grid gap-2 py-6 @5xl:grid-cols-[6rem_12rem_1fr_13rem_8rem] @5xl:gap-6">
                  <span className="font-mono text-sm text-foreground/72">{month(date)}</span>
                  <span className="font-display text-lg font-bold">{name}</span>
                  <span className="text-base">{what}</span>
                  <span className="font-mono text-sm text-verdict-fail">{cost}</span>
                  <a href={url} target="_blank" rel="noreferrer" className="self-start text-base text-primary underline underline-offset-4">
                    {src}
                    <ArrowUpRight size={14} className="ml-1 inline align-baseline" />
                  </a>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-20 @3xl:px-6 @3xl:py-24">
          <h2 className="font-display text-4xl font-bold tracking-tight">{t.limits.title}</h2>
          <ul className="mt-10 grid gap-px border border-rule bg-rule @3xl:grid-cols-2">
            {t.limits.items.map((x) => (
              <li key={x} className="flex gap-4 bg-sheet p-6 text-lg">
                <Ban size={22} className="mt-1 shrink-0 text-verdict-fail" aria-hidden="true" />
                <span>{x}</span>
              </li>
            ))}
          </ul>
        </section>

        <section id="preguntas" className="scroll-mt-16 border-t border-rule bg-sheet">
          <div className="mx-auto max-w-4xl px-4 py-20 @3xl:px-6 @3xl:py-24">
            <h2 className="font-display text-4xl font-bold tracking-tight">{t.faq.title}</h2>
            <div className="mt-10 divide-y divide-rule border-y border-rule">
              {t.faq.items.map(([q, a]) => (
                <details key={q} className="group py-5">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-lg font-medium">
                    {q}
                    <Plus size={22} className="shrink-0 text-primary transition-transform group-open:rotate-45" aria-hidden="true" />
                  </summary>
                  <p className="mt-3 max-w-3xl text-base text-foreground/80">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-band text-band-foreground">
          <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-20 @3xl:flex-row @3xl:items-end @3xl:justify-between @3xl:px-6 @3xl:py-24">
            <div>
              <h2 className="font-display text-4xl font-bold tracking-tight @3xl:text-5xl">{t.s4}</h2>
              <p className="mt-3 text-lg text-band-foreground/75">{t.s4sub}</p>
            </div>
            <a href={mail} className="inline-flex min-h-12 items-center gap-2 break-all bg-band-foreground px-5 py-3 font-medium text-band hover:bg-primary hover:text-on-primary">
              {CONTACT} <ArrowUpRight size={18} />
            </a>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-8 font-mono text-sm text-foreground/76 @3xl:px-6">
        <span>ICCA Engine · {t.foot}</span>
        <span className="flex items-center gap-4">
          <a href="#top" className="hover:text-primary">{t.top}</a>
          <span>icca-engine.com</span>
        </span>
      </footer>
    </div>
  );
}
