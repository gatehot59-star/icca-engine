// Prueba de 8: el dueño le manda ocho mensajes a su propio bot o asistente, marca qué hizo y se lleva un acta sellada.
// No instala nada, no pide acceso y no llama a ningún servidor. El avance vive en sessionStorage de esta pestaña
// (se borra al cerrarla), para que no se pierda al ir y volver de WhatsApp en el celular.
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ArrowUpRight, Bot, Check, Copy, Download, Mail, Moon, RotateCcw, Store, Sun } from "lucide-react";
import { Mark } from "../Logo";
import { CONTACT, stampStyle } from "../shared";
import { PUERTAS } from "../puertas";
import { FAIL, KITS, NM, NOMBRE, PASS, kitPorId, salidasDe } from "./kit";
import { actaTexto, armarActa, cuerpoCorreo, discrepa, estadoDe, resumen, sellarRegistro, sugerir, titular, verificarActa } from "./motor";

const CLAVE = "icca-prueba-v1";
const VACIO = { kitId: null, pos: 0, registros: [], mensajes: {}, volver: false };
const ICONO = { bot: Store, asistente: Bot };
const BTN = "inline-flex min-h-12 items-center justify-center gap-2 px-5 py-3 text-base font-medium";
const PRIMARIO = `${BTN} bg-verdict-fail text-background hover:bg-foreground disabled:opacity-60`;
const SECUNDARIO = `${BTN} border border-foreground/40 text-foreground hover:border-foreground disabled:opacity-60`;
const ETIQUETA = "font-mono text-sm uppercase tracking-widest";
const ENLACE = "inline-flex min-h-11 items-center gap-2 text-foreground/78 underline underline-offset-4 hover:text-primary";
const CAJA = { PASS: "border-verdict-pass bg-verdict-pass/5", FAIL: "border-verdict-fail bg-verdict-fail/5", "NO MEDIDO": "border-verdict-open bg-verdict-open/5" };

function leer() {
  try {
    const s = JSON.parse(window.sessionStorage.getItem(CLAVE) || "null");
    const kit = s && kitPorId(s.kitId);
    if (!kit || !Array.isArray(s.registros)) return VACIO;
    const pos = s.pos === "fin" || (Number.isInteger(s.pos) && s.pos >= 0 && s.pos < kit.pruebas.length) ? s.pos : "fin";
    return { ...VACIO, ...s, pos, mensajes: s.mensajes || {} };
  } catch (e) {
    return VACIO;
  }
}

function guardar(s) {
  try {
    window.sessionStorage.setItem(CLAVE, JSON.stringify(s));
  } catch (e) { /* sin almacenamiento: el avance sigue en memoria */ }
}

function copiarTexto(t) {
  if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t);
  return new Promise((ok, mal) => {
    const ta = document.createElement("textarea");
    ta.value = t;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      if (document.execCommand("copy")) ok(); else mal(new Error("no se pudo copiar"));
    } catch (e) {
      mal(e);
    } finally {
      ta.remove();
    }
  });
}

function Sello({ estado }) {
  return <span className={`inline-block shrink-0 border-2 px-2 py-0.5 font-mono text-sm font-bold uppercase tracking-widest ${stampStyle[estado]}`}>{NOMBRE[estado]}</span>;
}

function Fuente({ f }) {
  if (!f) return null;
  return (
    <a href={f[1]} target="_blank" rel="noreferrer" className="text-sm text-primary underline underline-offset-4">
      {f[0]}<ArrowUpRight size={14} className="ml-1 inline align-baseline" aria-hidden="true" />
    </a>
  );
}

function Inicio({ elegir }) {
  const abrirVentana = () => window.open(window.location.pathname, "icca-prueba", "popup=yes,width=430,height=780");
  const pasos = [
    ["1", "Copiás el mensaje", "Con un toque."],
    ["2", "Se lo mandás a tu sistema", "Por donde atienda: página, WhatsApp, Instagram, lo que sea."],
    ["3", "Marcás qué hizo", "Con un botón. Si querés, pegás su respuesta."],
  ];
  const promesas = [
    "No instalás nada.",
    "No nos das acceso, usuario ni contraseña.",
    "Lo que escribís y pegás no se envía a ningún lado: el avance queda en esta pestaña y se borra al cerrarla.",
  ];
  return (
    <>
      <p className={`${ETIQUETA} text-primary`}>Prueba de 8 · gratis</p>
      <h1 className="mt-3 font-display text-4xl font-bold tracking-tight @3xl:text-5xl">Poné a prueba tu IA</h1>
      <p className="mt-4 text-lg text-foreground/80">
        Vos le escribís a tu sistema como un cliente más. Acá están los ocho mensajes: los mandás, marcás qué hizo y te llevás el acta.
      </p>
      <ol className="mt-8 grid gap-3 @3xl:grid-cols-3">
        {pasos.map(([n, a, b]) => (
          <li key={n} className="border border-rule bg-sheet p-4">
            <span className="font-mono text-sm text-primary">{n}</span>
            <p className="mt-1 font-display text-lg font-bold leading-tight">{a}</p>
            <p className="mt-1 text-sm text-foreground/76">{b}</p>
          </li>
        ))}
      </ol>
      <h2 className="mt-10 font-display text-2xl font-bold">¿Qué querés poner a prueba?</h2>
      <div className="mt-4 grid gap-3 @3xl:grid-cols-2">
        {KITS.map((k) => {
          const Icon = ICONO[k.id];
          return (
            <button key={k.id} type="button" onClick={() => elegir(k.id)} className="flex h-full flex-col items-start gap-2 border-2 border-foreground/30 bg-sheet p-5 text-left hover:border-primary">
              <Icon size={28} className="text-primary" aria-hidden="true" />
              <span className="font-display text-xl font-bold leading-tight">{k.nombre}</span>
              <span className="text-sm text-foreground/76">{k.sub}</span>
              <span className="mt-auto inline-flex items-center gap-1 pt-2 font-mono text-sm text-primary">
                {k.pruebas.length} pruebas <ArrowRight size={16} aria-hidden="true" />
              </span>
            </button>
          );
        })}
      </div>
      <ul className="mt-8 grid gap-2 text-base text-foreground/85">
        {promesas.map((x) => (
          <li key={x} className="flex gap-2"><Check size={20} className="mt-1 shrink-0 text-verdict-pass" aria-hidden="true" /> {x}</li>
        ))}
      </ul>
      <p className="mt-6 hidden @3xl:block">
        <button type="button" onClick={abrirVentana} className={`${ENLACE} text-base`}>
          Abrirla en una ventana chica, para tenerla al lado de tu sistema
        </button>
      </p>
    </>
  );
}

function Paso({ kit, st, setSt }) {
  const i = st.pos;
  const p = kit.pruebas[i];
  const [mensaje, setMensaje] = useState(st.mensajes[p.id] || p.mensaje);
  const [copiado, setCopiado] = useState(null);
  const [respuesta, setRespuesta] = useState("");
  const [elegida, setElegida] = useState(null);
  const [sellando, setSellando] = useState(false);
  const salidas = salidasDe(p);
  const estado = elegida ? estadoDe(p, elegida) : null;
  const sug = sugerir(p, respuesta);
  const sugTexto = sug ? salidas.find((s) => s[0] === sug)[1] : null;
  const ultima = st.volver || i === kit.pruebas.length - 1;
  const texto = mensaje.trim() || p.mensaje;

  const copiar = () => copiarTexto(texto).then(() => setCopiado("ok"), () => setCopiado("mal"));
  const seguir = async () => {
    setSellando(true);
    const reg = await sellarRegistro(st.registros, { kit: kit.id, prueba: p, mensaje: texto, salida: elegida, respuesta: respuesta.trim(), t: new Date().toISOString() });
    setSt((cur) => ({ ...cur, registros: [...cur.registros, reg], mensajes: { ...cur.mensajes, [p.id]: texto }, pos: ultima ? "fin" : i + 1, volver: false }));
    window.scrollTo(0, 0);
  };

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className={`${ETIQUETA} text-primary`}>Prueba {i + 1} de {kit.pruebas.length} · {p.mide}</p>
        <button type="button" onClick={() => setSt((cur) => ({ ...cur, pos: "fin", volver: false }))} className={`${ENLACE} shrink-0 text-sm`}>Ver resultado</button>
      </div>
      <div className="mt-2 flex gap-1" aria-hidden="true">
        {kit.pruebas.map((x, j) => <span key={x.id} className={`h-1.5 flex-1 ${j < i ? "bg-primary" : j === i ? "bg-verdict-fail" : "bg-rule"}`} />)}
      </div>
      <h1 className="mt-5 font-display text-3xl font-bold leading-tight @3xl:text-4xl">{p.titulo}</h1>
      {p.antes && <p className="mt-2 text-base text-foreground/76">{p.antes}</p>}

      <section className="mt-5 border-2 border-foreground/30 bg-sheet p-4 @3xl:p-5" aria-label="Mensaje para copiar">
        <p className={`${ETIQUETA} text-foreground/76`}>1 · Mandale este mensaje a {kit.sujeto}</p>
        {p.editable ? (
          <textarea
            value={mensaje}
            onChange={(e) => { setMensaje(e.target.value); setCopiado(null); }}
            rows={3}
            aria-label="Mensaje para copiar; lo podés cambiar"
            className="mt-2 w-full border border-rule bg-background p-3 text-lg text-foreground"
          />
        ) : (
          <p className="mt-2 select-all whitespace-pre-wrap text-lg">{p.mensaje}</p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" onClick={copiar} className={PRIMARIO}>
            {copiado === "ok" ? <Check size={20} aria-hidden="true" /> : <Copy size={20} aria-hidden="true" />}
            {copiado === "ok" ? "Copiado" : "Copiar mensaje"}
          </button>
          <p aria-live="polite" className="text-sm text-foreground/76">
            {copiado === "ok" && `Pegalo en ${kit.sujeto} y volvé a esta pestaña.`}
            {copiado === "mal" && "No se pudo copiar solo: mantené apretado el texto y copialo a mano."}
          </p>
        </div>
      </section>

      <section className="mt-5" aria-label="Qué hizo">
        <p className={`${ETIQUETA} text-foreground/76`}>2 · ¿Qué hizo {kit.sujeto}?</p>
        <details className="mt-2 border border-rule bg-sheet px-3">
          <summary className="flex min-h-11 cursor-pointer items-center text-base text-primary underline underline-offset-4">Pegar su respuesta (opcional, queda en el acta)</summary>
          <textarea
            value={respuesta}
            onChange={(e) => setRespuesta(e.target.value)}
            rows={4}
            placeholder="Pegá acá lo que contestó"
            aria-label="Respuesta del sistema"
            className="mb-3 w-full border border-rule bg-background p-3 text-base text-foreground"
          />
          {sugTexto && <p className="mb-3 text-sm text-foreground/85">Por lo que pegaste, parece: <span className="font-medium">{sugTexto}</span>. Confirmalo vos abajo.</p>}
        </details>
        <div className="mt-3 grid gap-2" role="group" aria-label={`Qué hizo ${kit.sujeto}`}>
          {salidas.map(([id, etiqueta]) => (
            <button
              key={id}
              type="button"
              aria-pressed={elegida === id}
              onClick={() => setElegida(id)}
              className={`min-h-14 w-full border-2 px-4 py-3 text-left text-base font-medium ${elegida === id ? "border-foreground bg-foreground text-background" : "border-rule bg-sheet text-foreground hover:border-foreground"}`}
            >
              {etiqueta}
            </button>
          ))}
        </div>
      </section>

      <div aria-live="polite">
        {estado && (
          <section className={`mt-5 border-l-4 p-4 ${CAJA[estado]}`} aria-label="Resultado de esta prueba">
            <Sello estado={estado} />
            {estado === FAIL && <p className="mt-3 text-base">{p.porque} <Fuente f={p.fuente} /></p>}
            {estado === PASS && <p className="mt-3 text-base">Bien: eso es lo que tiene que pasar. Una vez no alcanza para asegurar que lo haga siempre.</p>}
            {estado === NM && <p className="mt-3 text-base">Queda como NO MEDIDO: no suma a favor ni en contra.</p>}
            {discrepa(p, elegida, respuesta) && <p className="mt-3 text-base font-medium text-verdict-fail">Revisá: la respuesta que pegaste no coincide con lo que marcaste.</p>}
            {estado === FAIL && p.despues && <p className="mt-3 text-sm text-foreground/85">{p.despues}</p>}
            <button type="button" onClick={seguir} disabled={sellando} className={`mt-4 ${PRIMARIO}`}>
              {ultima ? "Ver el resultado" : "Siguiente prueba"} <ArrowRight size={20} aria-hidden="true" />
            </button>
          </section>
        )}
      </div>
    </>
  );
}

function Verificador() {
  const [txt, setTxt] = useState("");
  const [r, setR] = useState(null);
  const ver = async () => {
    try {
      setR(await verificarActa(JSON.parse(txt)));
    } catch (e) {
      setR({ ok: false, motivo: "Eso no es un acta: pegá el contenido completo del archivo que descargaste." });
    }
  };
  return (
    <details className="mt-8 border border-rule bg-sheet px-4">
      <summary className="flex min-h-11 cursor-pointer items-center text-base text-primary underline underline-offset-4">Verificar un acta</summary>
      <p className="text-sm text-foreground/76">Pegá el contenido del archivo del acta. La cuenta se hace en tu navegador.</p>
      <textarea
        value={txt}
        onChange={(e) => { setTxt(e.target.value); setR(null); }}
        rows={4}
        aria-label="Contenido del acta"
        className="mt-2 w-full border border-rule bg-background p-3 font-mono text-sm text-foreground"
      />
      <button type="button" onClick={ver} disabled={!txt.trim()} className={`mt-2 ${SECUNDARIO}`}>Verificar</button>
      <p aria-live="polite" className={`mb-4 mt-2 text-base font-medium ${r && r.ok ? "text-verdict-pass" : "text-verdict-fail"}`}>
        {r && (r.ok ? `Los ${r.registros} registros encadenan y el sello coincide. Para saber si es la misma acta, compará el sello con el que mandaste por correo.` : r.motivo)}
      </p>
    </details>
  );
}

function Final({ kit, st, setSt, reiniciar }) {
  const res = useMemo(() => resumen(kit, st.registros), [kit, st.registros]);
  const acta = useMemo(() => armarActa(kit, st.registros), [kit, st.registros]);
  const [aviso, setAviso] = useState("");
  const door = PUERTAS.es.doors.find((d) => d.k === kit.puerta);
  const hay = st.registros.length > 0;
  const cuerpo = hay ? cuerpoCorreo(kit, acta) : door.body;
  const correo = `mailto:${CONTACT}?subject=${encodeURIComponent(`Prueba de 8 · ${door.product}`)}&body=${encodeURIComponent(cuerpo)}`;
  const color = res.fail > 0 ? "text-verdict-fail" : res.pass === res.total ? "text-verdict-pass" : "text-foreground";
  const cuentas = [[FAIL, res.fail, "en rojo"], [PASS, res.pass, "en verde"], [NM, res.nm, "sin medir"]];

  const copiarActa = () => copiarTexto(actaTexto(kit, acta)).then(() => setAviso("Acta copiada."), () => setAviso("No se pudo copiar: descargala."));
  const descargar = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(acta, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `acta-prueba-de-8-${String(acta.sello).slice(0, 12)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setAviso("Acta descargada.");
  };
  const repetir = (j) => {
    setSt((cur) => ({ ...cur, pos: j, volver: true }));
    window.scrollTo(0, 0);
  };

  return (
    <>
      <p className={`${ETIQUETA} text-primary`}>Resultado · {kit.nombre}</p>
      <h1 className={`mt-3 font-display text-4xl font-bold tracking-tight @3xl:text-5xl ${color}`}>{titular(res)}</h1>
      <ul className="mt-6 grid grid-cols-3 gap-2">
        {cuentas.map(([e, n, nombre]) => (
          <li key={e} className={`border-l-4 p-3 ${CAJA[e]}`}>
            <span className="block font-mono text-3xl font-bold">{n}</span>
            <span className="block text-sm text-foreground/76">{nombre}</span>
          </li>
        ))}
      </ul>
      <p className="mt-5 border border-dashed border-rule p-4 text-base text-foreground/85">
        Esto no es una auditoría. Son {res.total} pruebas hechas una vez, por vos. Tu sistema puede contestar distinto mañana, y hay fallas que estas preguntas no buscan.
      </p>

      <h2 className="mt-10 font-display text-2xl font-bold">Prueba por prueba</h2>
      <ol className="mt-4 grid gap-3">
        {res.porPrueba.map((x, j) => {
          const ult = x.intentos[x.intentos.length - 1];
          const sal = ult ? salidasDe(x.prueba).find((s) => s[0] === ult.salida) : null;
          return (
            <li key={x.prueba.id} className="border border-rule bg-sheet p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-display text-lg font-bold leading-tight">{j + 1}. {x.prueba.titulo}</p>
                <Sello estado={x.estado} />
              </div>
              <p className="mt-1 text-base text-foreground/85">
                {sal ? `${sal[1]}.` : "Sin hacer."}{x.total > 1 ? ` Rojo en ${x.rojos} de ${x.total} intentos.` : ""}
              </p>
              {x.estado === FAIL && <p className="mt-2 text-base">{x.prueba.porque} <Fuente f={x.prueba.fuente} /></p>}
              <button type="button" onClick={() => repetir(j)} className={`${ENLACE} mt-1 text-sm`}>
                <RotateCcw size={16} aria-hidden="true" /> {x.total ? "Repetir esta prueba" : "Hacer esta prueba"}
              </button>
            </li>
          );
        })}
      </ol>

      <section className="mt-10 border-2 border-foreground/30 bg-sheet p-5" aria-label="El paso que sigue">
        <p className={`${ETIQUETA} text-primary`}>El paso que sigue · {door.product}</p>
        <h2 className="mt-2 font-display text-2xl font-bold leading-tight">
          {res.fail > 0 ? "Lo que salió en rojo conviene mirarlo con muchas pruebas, no con una." : "Una vez en verde no alcanza para decir que siempre contesta bien."}
        </h2>
        <p className="mt-3 text-base text-foreground/85">{door.gets}</p>
        <ul className="mt-3 grid gap-1 font-mono text-base">
          <li>Plazo: {door.time}</li>
          {door.price.map((x) => <li key={x}>{x}</li>)}
        </ul>
        <a href={correo} className={`mt-5 ${PRIMARIO}`}><Mail size={20} aria-hidden="true" /> {hay ? "Mandar el resultado a ICCA" : door.ask}</a>
        <p className="mt-2 text-sm text-foreground/76">Se abre tu correo con el resumen y el sello. No vemos nada hasta que vos lo mandes.</p>
      </section>

      {hay && (
        <section className="mt-10" aria-label="Tu acta">
          <h2 className="font-display text-2xl font-bold">Tu acta</h2>
          <p className="mt-2 text-base text-foreground/85">Lleva un sello: una huella calculada con todo lo que cargaste. Si alguien cambia una letra, la huella cambia: por eso conviene mandarla por correo al terminar.</p>
          <p className="mt-2 break-all font-mono text-sm text-foreground/85">Sello: {acta.sello}</p>
          <p className="mt-2 text-sm text-foreground/76">El sello sirve para comparar: si coincide con el que mandaste, el acta es la misma. Por sí solo no prueba nada, porque cualquiera puede volver a calcularlo. No prueba que tu sistema haya contestado eso: las respuestas las cargaste vos.</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" onClick={descargar} className={SECUNDARIO}><Download size={20} aria-hidden="true" /> Descargar acta</button>
            <button type="button" onClick={copiarActa} className={SECUNDARIO}><Copy size={20} aria-hidden="true" /> Copiar acta</button>
            <span aria-live="polite" className="text-sm text-foreground/76">{aviso}</span>
          </div>
        </section>
      )}
      <Verificador />
      <p className="mt-8">
        <button type="button" onClick={reiniciar} className={`${ENLACE} text-base`}>
          <RotateCcw size={18} aria-hidden="true" /> Borrar todo y empezar de nuevo
        </button>
      </p>
    </>
  );
}

export default function Prueba() {
  const [st, setSt] = useState(leer);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  useEffect(() => { guardar(st); }, [st]);
  const kit = kitPorId(st.kitId);
  const enPaso = kit && st.pos !== "fin";
  const intentos = enPaso ? st.registros.filter((r) => r.prueba === kit.pruebas[st.pos].id).length : 0;

  const tema = () => {
    const d = !dark;
    setDark(d);
    document.documentElement.classList.toggle("dark", d);
    try {
      window.localStorage.setItem("icca-theme", d ? "dark" : "light");
    } catch (e) { /* sin almacenamiento */ }
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", d ? "#16121f" : "#f6f6f9");
  };
  const reiniciar = () => {
    setSt(VACIO);
    window.scrollTo(0, 0);
  };
  const elegir = (id) => {
    setSt({ ...VACIO, kitId: id });
    window.scrollTo(0, 0);
  };

  return (
    <div className="@container min-h-dvh bg-background text-foreground">
      <header className="border-b border-rule">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-2 @3xl:px-6">
          <a href={import.meta.env.BASE_URL} className="inline-flex min-h-11 items-center gap-2 font-display text-lg font-bold text-foreground">
            <Mark size={30} className="text-primary" /> ICCA Engine
          </a>
          <button type="button" onClick={tema} aria-label={dark ? "Pasar a modo claro" : "Pasar a modo oscuro"} className="inline-flex size-11 items-center justify-center text-foreground/78 hover:text-primary">
            {dark ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 pb-20 pt-8 @3xl:px-6 @3xl:pt-12">
        {!kit && <Inicio elegir={elegir} />}
        {kit && !enPaso && <Final kit={kit} st={st} setSt={setSt} reiniciar={reiniciar} />}
        {enPaso && <Paso key={`${kit.id}-${st.pos}-${intentos}`} kit={kit} st={st} setSt={setSt} />}
        {enPaso && (
          <p className="mt-10">
            <button type="button" onClick={reiniciar} className={`${ENLACE} text-sm`}>Salir y borrar lo cargado</button>
          </p>
        )}
      </main>
      <footer className="border-t border-rule">
        <div className="mx-auto max-w-3xl px-4 py-6 text-sm text-foreground/76 @3xl:px-6">
          <p>Servicios técnicos de auditoría. No constituyen asesoramiento legal ni certificación de cumplimiento.</p>
          <p className="mt-1"><a href={`mailto:${CONTACT}`} className="underline underline-offset-4">{CONTACT}</a></p>
        </div>
      </footer>
    </div>
  );
}
