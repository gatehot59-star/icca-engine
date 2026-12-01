/*
  Sujeto: ICCA Engine, auditoría independiente de lo que las empresas dicen que hace su IA.
  Público v7: cuatro puertas por lo que hace el visitante (firma con IA, atiende con un bot, está por contratar, arma agentes),
  cada una con producto, plazo y precio; los nueve servicios, el paquete, los países y la calculadora quedan en "Para empresas".
  Tarea única: que el visitante elija su caso y pida el producto de esa puerta.

  Diseño v6. Tipo: Schibsted Grotesk, IBM Plex Mono sólo en cifras y veredictos. Color: papel de informe y tinta de sello violeta;
  el rojo de alarma (verdict-fail) lidera lo que cuesta y lo que se pide. Vidrio translúcido sobre una malla de color que deriva,
  marquesina de casos reales, ventanas de alerta que se desvanecen, cifras que suben, sello giratorio. Firma: el sello con el
  intervalo de confianza y el punto rojo. Sin clientes, años, equipo ni certificaciones afirmados; sólo casos con fuente primaria.
*/
import { useEffect, useState } from "react";
import { COUNTRIES, UI } from "./datos";
import { LANGS } from "./content";
import { T } from "./content_v5";
import { V } from "./v6";
import { PUERTAS } from "./puertas";
import { COUNTRY_LIST, PK } from "./paquete";
import { CONTACT } from "./shared";
import "./effects.css";
import "./movil.css";
import Header from "./Header";
import { Hero, Stats, Ticker } from "./Hero";
import { Audiencias, Closing, Faq, Paises, Quienes, Servicios } from "./Sections";
import Builder from "./Builder";
import Calculator from "./Calculator";
import Casos from "./Casos";
import Puertas, { FloatPuertas } from "./Puertas";
import { Reveal } from "./Reveal";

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

const H2 = "font-display text-4xl font-bold tracking-tight @3xl:text-5xl";
const WRAP = "mx-auto max-w-7xl px-4 py-20 @3xl:px-6 @3xl:py-28";
const DOORS = "#puertas";

export default function App() {
  const [lang, setLang] = useState(readLang);
  const [dark, setDark] = useState(() => typeof document !== "undefined" && document.documentElement.classList.contains("dark"));
  const [country, setCountry] = useState(() => (readLang() === "en" ? "us" : "ar"));
  const [region, setRegion] = useState(() => (readLang() === "en" ? "na" : "sa"));
  const [picked, setPicked] = useState([]);
  const [delivLangSel, setDelivLang] = useState(null);
  const delivLang = delivLangSel || lang;
  const t = T[lang];
  const p = PUERTAS[lang];
  // v7: navegación, botón principal, nota, cifras y ventana flotante salen de puertas.js; el resto de la v6 queda igual.
  const v = { ...V[lang], nav: p.nav, cta: p.cta, ctaNote: p.ctaNote, cta3: null, stats: p.stats, float: p.float };
  const tHead = { ...t, cta: p.cta };
  const u = UI[lang];
  const pk = PK[lang];
  const c = COUNTRIES.find((x) => x.id === country);
  const mail = `mailto:${CONTACT}?subject=${encodeURIComponent(t.mailSubject)}`;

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
  const pickLang = (l) => {
    setLang(l);
    if (country === "ar" || country === "us") {
      setCountry(l === "en" ? "us" : "ar");
      setRegion(l === "en" ? "na" : "sa");
    }
  };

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

  return (
    <div className="@container min-h-screen bg-background text-foreground">
      <a href="#top" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-primary focus:px-3 focus:py-2 focus:text-on-primary">{t.skip}</a>
      <Header t={tHead} v={v} lang={lang} pickLang={pickLang} dark={dark} setDark={setDark} mail={DOORS} />
      <Ticker v={v} />
      <main id="top">
        <Hero t={t} v={v} lang={lang} mail={DOORS} />
        <Stats v={v} lang={lang} />
        <Puertas lang={lang} />

        <section id="costo" className="scroll-mt-16 border-t border-rule">
          <div className={WRAP}>
            <Reveal>
              <h2 className={H2}>{v.casos.title}</h2>
              <p className="mt-3 max-w-3xl text-lg text-foreground/80">{v.casos.sub}</p>
            </Reveal>
            <Casos lang={lang} />
          </div>
        </section>

        <section id="empresas" className="scroll-mt-16 border-t-4 border-foreground bg-band text-band-foreground">
          <div className="mx-auto max-w-7xl px-4 py-14 @3xl:px-6 @3xl:py-16">
            <h2 className={H2}>{p.empresas.title}</h2>
            <p className="mt-3 max-w-3xl text-lg text-band-foreground/80">{p.empresas.sub}</p>
          </div>
        </section>
        <Audiencias v={v} setPicked={setPicked} />
        <Servicios t={t} lang={lang} picked={picked} togglePick={togglePick} />

        <section id="paquete" className="scroll-mt-16 border-t border-rule">
          <div className={WRAP}>
            <Reveal>
              <h2 className={H2}>{pk.title}</h2>
              <p className="mt-3 max-w-3xl text-lg text-foreground/80">{pk.sub}</p>
              <p className="mt-3 max-w-3xl font-mono text-sm text-primary">{pk.together}</p>
            </Reveal>
            <Builder lang={lang} region={region} onRegion={onRegion} country={country} onCountry={onCountry} picked={picked} setPicked={setPicked} delivLang={delivLang} setDelivLang={setDelivLang} data={c} />
          </div>
        </section>

        <Paises lang={lang} u={u} pk={pk} region={region} country={country} onRegion={onRegion} onCountry={onCountry} />

        <section id="tucifra" className="scroll-mt-16 border-t border-rule bg-sheet/60">
          <div className={WRAP}>
            <h2 className={H2}>{t.calc.title}</h2>
            <p className="mb-12 mt-3 max-w-2xl text-lg text-foreground/80">{t.calc.sub}</p>
            <Calculator t={t} lang={lang} />
          </div>
        </section>

        <Quienes t={t} v={v} lang={lang} />
        <Faq t={t} />
        <Closing t={t} mail={mail} />
      </main>

      <footer className="mx-auto max-w-7xl px-4 py-8 font-mono text-sm text-foreground/78 @3xl:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>ICCA Engine · {t.foot}</span>
          <span className="flex items-center gap-4">
            <a href="#top" className="hover:text-primary">{t.top}</a>
            <span>icca-engine.com</span>
          </span>
        </div>
        <p className="mt-4 max-w-3xl text-foreground/72">{v.disclaimer}</p>
      </footer>
      <FloatPuertas v={v} />
    </div>
  );
}
