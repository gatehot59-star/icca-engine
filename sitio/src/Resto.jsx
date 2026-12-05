// v8: todo lo que va debajo del formulario, en un pedazo aparte que baja después del primer render.
// Acá viven los datos pesados (casos, países, paquete y calculadora): la portada ya no los espera.
import { useEffect, useState } from "react";
import { COUNTRIES, UI } from "./datos";
import { COUNTRY_LIST, PK } from "./paquete";
import { Audiencias, Closing, Faq, Paises, Quienes, Servicios } from "./Sections";
import Builder from "./Builder";
import Calculator from "./Calculator";
import Casos from "./Casos";
import { Reveal } from "./Reveal";
import "./resto.css";

const H2 = "font-display text-4xl font-bold tracking-tight @3xl:text-5xl";
const WRAP = "mx-auto max-w-7xl px-4 py-20 @3xl:px-6 @3xl:py-28";

export default function Resto({ lang, t, v, p, mail }) {
  const [country, setCountry] = useState(() => (lang === "en" ? "us" : "ar"));
  const [region, setRegion] = useState(() => (lang === "en" ? "na" : "sa"));
  const [picked, setPicked] = useState([]);
  const [delivLangSel, setDelivLang] = useState(null);
  const delivLang = delivLangSel || lang;
  const u = UI[lang];
  const pk = PK[lang];
  const c = COUNTRIES.find((x) => x.id === country);
  // v8: sin la cifra de regiones en Quiénes somos; la página no afirma un alcance que todavía no está medido.
  const vq = { ...v, who: { ...v.who, facts: v.who.facts.slice(1) } };

  // Como en la v7: al cambiar de idioma, Argentina y Estados Unidos siguen al idioma; los demás países quedan.
  useEffect(() => {
    if (country === "ar" || country === "us") {
      setCountry(lang === "en" ? "us" : "ar");
      setRegion(lang === "en" ? "na" : "sa");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  // Si se entró con un enlace a una sección de acá (#paquete, #preguntas...), el navegador no la encontró al cargar: ir ahora.
  // Sin animación, y corrigiendo dos veces: las secciones de arriba se dibujan con su alto real al acercarse y corren el
  // destino. Si la persona toca, rueda o usa el teclado antes, no se la mueve más.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    const el = id && document.getElementById(id);
    if (!el) return undefined;
    const ir = () => el.scrollIntoView({ behavior: "instant", block: "start" });
    const pendientes = [requestAnimationFrame(ir)];
    const tiempos = [setTimeout(ir, 400), setTimeout(ir, 1000)];
    const soltar = () => {
      pendientes.forEach(cancelAnimationFrame);
      tiempos.forEach(clearTimeout);
      quitar();
    };
    const eventos = ["wheel", "touchstart", "keydown", "pointerdown"];
    const quitar = () => eventos.forEach((e) => window.removeEventListener(e, soltar));
    eventos.forEach((e) => window.addEventListener(e, soltar, { passive: true, once: true }));
    return soltar;
  }, []);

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

  return (
    <>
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

      <Quienes t={t} v={vq} lang={lang} />
      <Faq t={t} />
      <Closing t={t} mail={mail} />
    </>
  );
}
