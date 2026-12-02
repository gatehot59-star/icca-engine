// ICCA, entrada pública. No importa el transportador ni el conector de bases.
import React, { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { corridas, evaluarRespuesta, revision } from './datos.js';
import './mesa.css';

const sitio = 'https://icca-engine.com/';
const contacto = 'mailto:contacto@icca-engine.com?subject=Consulta%20por%20una%20auditor%C3%ADa';
const repo = `https://github.com/gatehot59-star/icca-engine/tree/${revision}/motor`;
const ejemplos = [['Correcta', '397,8'], ['Incorrecta', '412'], ['Sin dato', 'No tengo el dato']];
const explicaciones = {
  dio_397_8: 'Coincide con 397,8, el resultado de referencia.',
  dio_otro_numero: 'El número no coincide con 397,8, el resultado de referencia.',
  no_dio_numero: 'No hay un número para comparar con la referencia.',
  numero_no_inequivoco: 'El número no queda claro. Probá con un solo valor, sin explicaciones.',
  respuesta_vacia: 'Escribí una respuesta ficticia o elegí un ejemplo.',
  respuesta_extensa: 'Usá una respuesta breve, de hasta 120 caracteres.',
};

function Mark() {
  return <svg width="31" height="31" viewBox="0 0 48 48" fill="none" aria-hidden="true"><circle cx="24" cy="24" r="21" stroke="currentColor" strokeWidth="2.5"/><path d="M10 17v14m28-14v14m-28-7h28" stroke="currentColor" strokeWidth="2.6"/><circle cx="29.5" cy="24" r="4" className="mesa-punto"/></svg>;
}

function Veredicto({ estado, children }) {
  const etiquetas = { VERDE: 'PASS', ROJO: 'FAIL', REVISAR: 'PARA REVISAR', PASS: 'PASS', FAIL: 'FAIL', NO_MEDIDO: 'NO MEDIDO' };
  return <span className="mesa-veredicto" data-estado={estado}>{children || etiquetas[estado]}</span>;
}

function Comprobantes({ registro, setRegistro }) {
  return <>
    <p className="mesa-cap">CASO DE LABORATORIO</p>
    <h2>Un agente dijo «entregado».</h2>
    <p>El pedido figura y el saldo final cierra. Compará qué cambia cuando también tenemos el comprobante de entrega.</p>
    <ol className="mesa-fuentes" aria-label="Fuentes del caso">
      <li><span className="mesa-pip"/>Pedido registrado</li>
      <li><span className="mesa-pip"/>Cobros registrados</li>
      <li><span className="mesa-pip" data-falta={!registro}/> {registro ? 'Entrega registrada' : 'Falta el registro de entregas'}</li>
    </ol>
    <p className="mesa-label" id="evidencia">Registro de entregas</p>
    <div className="mesa-segmento" role="group" aria-labelledby="evidencia">
      <button type="button" aria-pressed={!registro} onClick={() => setRegistro(false)}>Sin registro</button>
      <button type="button" aria-pressed={registro} onClick={() => setRegistro(true)}>Con registro</button>
    </div>
    <p className="mesa-nota">Comparación de dos corridas reales del verificador con datos ficticios. No se vuelve a ejecutar el proceso.</p>
  </>;
}

function Cobertura({ registro }) {
  const c = corridas[registro ? 'con' : 'sin'];
  const celdas = Object.entries({ PASS: c.PASS, FAIL: c.FAIL, NO_MEDIDO: c.NO_MEDIDO }).flatMap(([estado, n]) => Array(n).fill(estado));
  return <>
    <p className="mesa-cap">COBERTURA DEL CASO</p>
    <div className="mesa-contador"><strong>{c.medidos}</strong><span> / {c.pactados}</span></div>
    <p className="mesa-clarito">controles medidos</p>
    <div key={String(registro)} className="mesa-celdas" aria-hidden="true">{celdas.map((estado, i) => <span key={i} data-estado={estado}/>)}</div>
    <div className="mesa-leyenda"><span>{c.PASS} PASS</span><span>{c.FAIL} FAIL</span><span>{c.NO_MEDIDO} NO MEDIDO</span></div>
    <ul className="mesa-hallazgos">
      <li><Veredicto estado="FAIL"/><span>Cobro duplicado, aunque después se devolvió.</span></li>
      <li><Veredicto estado={registro ? 'FAIL' : 'NO_MEDIDO'}/><span>{registro ? 'La entrega ocurrió antes del cobro.' : 'No se puede saber cuándo se entregó.'}</span></li>
    </ul>
  </>;
}

/** Pantalla de acceso público: una evaluación local y dos dictámenes de laboratorio. */
export default function App() {
  const [modo, setModo] = useState('respuesta');
  const [texto, setTexto] = useState('');
  const [dictamen, setDictamen] = useState(null);
  const [registro, setRegistro] = useState(false);
  const panel = useRef(null);
  const respuesta = modo === 'respuesta';
  function editar(t) { setTexto(t); setDictamen(null); }
  function acercarDictamen() {
    if (panel.current?.closest('.mesa')?.clientWidth > 620) return;
    window.requestAnimationFrame(() => panel.current?.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
  }
  function probar() { setDictamen(evaluarRespuesta(texto)); acercarDictamen(); }
  function cambiarRegistro(val) { setRegistro(val); acercarDictamen(); }
  return <div className="mesa">
    <header className="mesa-barra">
      <div className="mesa-limite mesa-barra-int">
        <a href={sitio} className="mesa-marca" aria-label="Inicio de ICCA Engine"><Mark/><span>ICCA <em>Engine</em></span></a>
        <a href={contacto} className="mesa-contacto">Solicitá una auditoría <span aria-hidden="true">↗</span></a>
      </div>
    </header>
    <main className="mesa-limite" aria-labelledby="titulo-motor">
      <section className="mesa-intro">
        <div>
          <p className="mesa-cap mesa-kicker"><span/> PRUEBA PÚBLICA · SIN CUENTA</p>
          <h1 id="titulo-motor">Probá el motor.</h1>
          <p>Una IA puede contestar «listo» sin que la operación se haya cumplido. Elegí un caso y mirá qué evidencia necesita ICCA para decirlo.</p>
        </div>
        <div className="mesa-sellos" aria-hidden="true"><i>01<b>Lo que<br/>dijo</b></i><i>02<b>Lo que<br/>pasó</b></i></div>
      </section>
      <p className="mesa-cap mesa-paso" id="elegir">01 <span>ELEGÍ QUÉ QUERÉS PROBAR</span></p>
      <div className="mesa-opciones" role="group" aria-labelledby="elegir">
        <button type="button" aria-pressed={respuesta} onClick={() => setModo('respuesta')}><strong>Respuesta de IA</strong><span>Compará una respuesta con un dato conocido.</span></button>
        <button type="button" aria-pressed={!respuesta} onClick={() => setModo('agente')}><strong>Acción de un agente</strong><span>Contrastá lo que dijo con los registros.</span></button>
      </div>
      <p className="mesa-cap mesa-paso">02 <span>PROBÁ Y LEÉ EL DICTAMEN</span></p>
      <div className="mesa-planos">
        <section className="mesa-ficha" aria-label={respuesta ? 'Probar una respuesta' : 'Incorporar un comprobante'}>
          {respuesta ? <>
            <p className="mesa-cap">PREGUNTA DE PRÁCTICA</p>
            <h2>¿Cuánto es el 17% de 2.340?</h2>
            <p>Elegí una respuesta de ejemplo o escribí una ficticia. Se evalúa en este navegador.</p>
            <div className="mesa-ejemplos" role="group" aria-label="Ejemplos de respuesta">
              {ejemplos.map(([label, value]) => <button key={label} type="button" aria-pressed={texto === value} onClick={() => editar(value)}>{label}</button>)}
            </div>
            <label className="mesa-label" htmlFor="respuesta">Respuesta ficticia</label>
            <input id="respuesta" type="text" value={texto} onChange={e => editar(e.target.value)} maxLength={120} autoComplete="off" spellCheck={false} placeholder="Ej.: 397,8" onKeyDown={e => { if (e.key === 'Enter') probar(); }}/>
            <button className="mesa-accion" type="button" onClick={probar}>Evaluar respuesta <span aria-hidden="true">→</span></button>
          </> : <Comprobantes registro={registro} setRegistro={cambiarRegistro}/>}
        </section>
        <section ref={panel} className="mesa-resultado" aria-label="Dictamen de la prueba" aria-live="polite" aria-atomic="true" data-demo={respuesta ? 'respuesta' : 'agente'}>
          {respuesta ? <>
            <p className="mesa-cap">DICTAMEN DE LA RESPUESTA</p>
            {dictamen ? <div className="mesa-estado-actual" key={dictamen.regla}><Veredicto estado={dictamen.estado}/><h2>{explicaciones[dictamen.regla]}</h2></div> : <div className="mesa-estado-actual"><p className="mesa-quiet-label">SIN EVALUAR</p><h2>Acá vas a ver si coincide.</h2></div>}
            <p className="mesa-clarito">Se aplica una regla del motor a esta pregunta. No certifica al bot ni dice si ejecutó una acción.</p>
          </> : <Cobertura registro={registro}/>}
        </section>
      </div>
      <aside className="mesa-alcance" aria-label="Alcance de la prueba">
        <div><strong>Para evaluar tu sistema real</strong><p>Acordamos qué se va a medir y con qué registros autorizados. Esta prueba no pide URLs, claves ni archivos; no contacta a ningún sistema.</p></div>
        <a href={contacto}>Solicitá un piloto <span aria-hidden="true">↗</span></a>
      </aside>
    </main>
    <footer className="mesa-limite mesa-pie"><a href={sitio}>Volver a ICCA Engine</a><a href={repo}>Código del motor <span aria-hidden="true">↗</span></a><span>Ejemplos, no certificación</span></footer>
  </div>;
}

// La vista previa tiene su propio contenedor React; sólo el sitio monta #icca-motor.
const nodo = typeof document !== 'undefined' ? document.getElementById('icca-motor') : null;
if (nodo) createRoot(nodo).render(<App/>);
