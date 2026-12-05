/*
  Sujeto: ICCA Engine, auditoría independiente de lo que las empresas dicen que hace su IA.
  Público v7: cuatro puertas por lo que hace el visitante (firma con IA, atiende con un bot, está por contratar, arma agentes),
  cada una con producto, plazo y precio; los nueve servicios, el paquete, los países y la calculadora quedan en "Para empresas".
  v8: formulario de Antes de firmar debajo de las puertas, y todo lo de "Para empresas" para abajo en un pedazo que se
  carga aparte (Resto.jsx), para que la portada no espere los datos de casos y países.
  v10: franja de confianza, informe de ejemplo en pestañas y "Por qué ICCA" (Vitrina.jsx), tomados de Credo AI y
  Holistic AI; lo de "Para empresas" que más alarga la página queda plegado (Resto.jsx).
  Tarea única: que el visitante elija su caso y pida el producto de esa puerta.

  Diseño v6. Tipo: Schibsted Grotesk, IBM Plex Mono sólo en cifras y veredictos. Color: papel de informe y tinta de sello violeta;
  el rojo de alarma (verdict-fail) lidera lo que cuesta y lo que se pide. Vidrio translúcido sobre una malla de color que deriva,
  marquesina de casos reales, ventanas de alerta que se desvanecen, cifras que suben, sello giratorio. Firma: el sello con el
  intervalo de confianza y el punto rojo. Sin clientes, años, equipo ni certificaciones afirmados; sólo casos con fuente primaria.
*/
import { Suspense, lazy, useEffect, useState } from "react";
import { LANGS } from "./content";
import { T } from "./content_v5";
import { V } from "./v6";
import { PUERTAS } from "./puertas";
import { CONTACT } from "./shared";
import "./effects.css";
import "./movil.css";
import Header from "./Header";
import { Hero, Stats, Ticker } from "./Hero";
import Puertas, { FloatPuertas } from "./Puertas";
import PedidoCitas from "./PedidoCitas";
import { Confianza, Ejemplo, PorQue } from "./Vitrina";

const Resto = lazy(() => import("./Resto"));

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

const DOORS = "#puertas";

export default function App() {
  const [lang, setLang] = useState(readLang);
  const [dark, setDark] = useState(() => typeof document !== "undefined" && document.documentElement.classList.contains("dark"));
  const t = T[lang];
  const p = PUERTAS[lang];
  // v7: navegación, botón principal, nota, cifras y ventana flotante salen de puertas.js; el resto de la v6 queda igual.
  const v = { ...V[lang], nav: p.nav, cta: p.cta, ctaNote: p.ctaNote, cta3: null, stats: p.stats, float: p.float };
  const tHead = { ...t, cta: p.cta };
  const mail = `mailto:${CONTACT}?subject=${encodeURIComponent(t.mailSubject)}`;

  const pickLang = (l) => setLang(l);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t.meta.title;
    const m = document.querySelector('meta[name="description"]');
    if (m) m.setAttribute("content", t.meta.desc);
    const can = document.getElementById("icca-canonical");
    if (can) can.setAttribute("href", lang === "es" ? "https://icca-engine.com/" : `https://icca-engine.com/?lang=${lang}`);
    const og = document.getElementById("icca-og-locale");
    if (og) og.setAttribute("content", lang === "pt" ? "pt_BR" : lang === "en" ? "en" : "es_AR");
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
    const cs = document.querySelector('meta[name="color-scheme"]');
    if (cs) cs.setAttribute("content", dark ? "dark" : "light dark");
    try { window.localStorage.setItem("icca-theme", dark ? "dark" : "light"); } catch (e) { /* sin almacenamiento */ }
  }, [dark]);

  return (
    <div className="@container min-h-screen bg-background text-foreground">
      <a href="#top" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-primary focus:px-3 focus:py-2 focus:text-on-primary">{t.skip}</a>
      <Header t={tHead} v={v} lang={lang} pickLang={pickLang} dark={dark} setDark={setDark} mail={DOORS} />
      <Ticker v={v} />
      <main id="top">
        <Hero t={t} v={v} lang={lang} mail={DOORS} />
        <Confianza lang={lang} />
        <Stats v={v} lang={lang} />
        <Puertas lang={lang} />
        <Ejemplo lang={lang} />
        <PorQue lang={lang} />

        <PedidoCitas lang={lang} />
        <Suspense fallback={<div className="min-h-screen" aria-busy="true" />}>
          <Resto lang={lang} t={t} v={v} p={p} mail={mail} />
        </Suspense>
      </main>

      <footer className="mx-auto max-w-7xl px-4 py-8 font-mono text-sm text-foreground/78 @3xl:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>ICCA Engine · {t.foot}</span>
          <span className="flex items-center gap-4">
            <a href="#top" className="hover:text-primary">{t.top}</a>
            <a href="/bo/" hrefLang="es-BO" className="hover:text-primary">Bolivia</a>
            <span>icca-engine.com</span>
          </span>
        </div>
        <p className="mt-4 max-w-3xl text-foreground/72">{v.disclaimer}</p>
      </footer>
      <FloatPuertas v={v} />
    </div>
  );
}
