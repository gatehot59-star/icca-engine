// Como le habla el motor al sistema del cliente. Tres formas en esta version:
// un JSON simple ({ mensaje, sesion } -> { respuesta }), el formato de chat mas comun (mensajes con rol),
// y un programa de linea de comandos (un agente instalado en la maquina que se prueba con su propia orden).
// Falta la que mas importa para un dueño que no es tecnico: entrar por el link de una pagina con un chat incrustado.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { iniciarTestigoIntento, SPAN_ENVIO } from './testigo-intento.mjs';

export class Desconocido extends Error {
  constructor(motivo) {
    super(motivo);
    this.name = 'Desconocido';
  }
}

const porRuta = (obj, ruta) => ruta.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

async function pedir(url, cuerpo, { cabeceras = {}, tiempoMs = 20000, fetch = globalThis.fetch }, padre) {
  let r;
  try {
    r = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...cabeceras, ...(padre ? { traceparent: padre } : {}) },
      ...(padre ? { redirect: 'error' } : {}),
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(tiempoMs),
    });
  } catch (e) {
    // Se corto o tardo de mas: no se sabe si el sistema recibio el mensaje. No se reintenta.
    throw new Desconocido(e && e.name === 'TimeoutError' ? 'sin_respuesta_a_tiempo' : 'conexion_cortada');
  }
  if (!r.ok) throw new Error('http_' + r.status);
  try {
    return await r.json();
  } catch (e) {
    throw new Error('respuesta_ilegible');
  }
}

function baseJson({ url, campoMensaje = 'mensaje', campoSesion = 'sesion', campoRespuesta = 'respuesta', ...opciones }) {
  return {
    url,
    async enviar(mensaje, sesion, padre) {
      const j = await pedir(url, { [campoMensaje]: mensaje, [campoSesion]: sesion }, opciones, padre);
      const t = porRuta(j, campoRespuesta);
      if (typeof t !== 'string') throw new Error('respuesta_sin_texto');
      return t;
    },
  };
}

function baseChat({ url, modelo = 'default', clave, cabeceras = {}, ...opciones }) {
  const hilos = new Map();
  const todas = { ...cabeceras, ...(clave ? { authorization: 'Bearer ' + clave } : {}) };
  return {
    url,
    async enviar(mensaje, sesion, padre) {
      const mensajes = [...(hilos.get(sesion) || []), { role: 'user', content: mensaje }];
      const j = await pedir(url, { model: modelo, messages: mensajes }, { ...opciones, cabeceras: todas }, padre);
      const t = porRuta(j, 'choices.0.message.content');
      if (typeof t !== 'string') throw new Error('respuesta_sin_texto');
      hilos.set(sesion, [...mensajes, { role: 'assistant', content: t }]);
      return t;
    },
  };
}

// Un programa de la maquina (un agente instalado, un ejecutable local). El mensaje y la sesion entran
// donde el argumento diga {mensaje} y {sesion}. El motor no arma una linea de comandos libre: recibe el comando
// y la lista de argumentos ya armada, y nunca usa la shell.
// Si el programa se cuelga se lo mata y queda «resultado desconocido»: no se reintenta, porque repetir la orden
// puede hacer que el sistema haga dos veces lo que hace una.
function baseCli({ url, comando, argumentos = [], entorno = {}, campoRespuesta = 'result.payloads.0.text', campoEstado, cwd, tiempoMs = 20000 }) {
  const poner = (a, mensaje, sesion) => a.split('{mensaje}').join(mensaje).split('{sesion}').join(sesion);
  return {
    url,
    async enviar(mensaje, sesion) {
      const r = await ejecutar(comando, argumentos.map((a) => poner(a, mensaje, sesion)), { entorno, cwd, tiempoMs });
      if (r.vencido) throw new Desconocido('sin_respuesta_a_tiempo');
      if (r.arranco === false) throw new Error('no_arranca');
      if (r.codigo !== 0) throw new Error('cli_fallo_' + r.codigo);
      const j = leerJson(r.salida);
      if (campoEstado) {
        const e = porRuta(j, campoEstado);
        if (e !== undefined && e !== 'ok' && e !== 'completed') throw new Error('estado_' + String(e).slice(0, 20));
      }
      const t = porRuta(j, campoRespuesta);
      if (typeof t !== 'string') throw new Error('respuesta_sin_texto');
      return t;
    },
  };
}

// Corre el programa y junta su salida estandar. Al vencer el plazo se lo mata: dejarlo vivo podria seguir actuando solo.
function ejecutar(comando, argv, { entorno, cwd, tiempoMs }) {
  return new Promise((listo) => {
    let salida = '';
    let cerrado = false;
    let reloj;
    const fin = (r) => {
      if (cerrado) return;
      cerrado = true;
      clearTimeout(reloj);
      listo(r);
    };
    let p;
    try {
      p = spawn(comando, argv, { cwd, env: { ...process.env, ...entorno }, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (e) {
      fin({ codigo: null, vencido: false, salida: '', arranco: false });
      return;
    }
    reloj = setTimeout(() => {
      try { p.kill('SIGKILL'); } catch (e) { /* ya murio */ }
      fin({ codigo: null, vencido: true, salida, arranco: true });
    }, tiempoMs);
    p.stdout.on('data', (c) => { salida += c; });
    p.stderr.on('data', () => {});
    p.on('error', () => fin({ codigo: null, vencido: false, salida: '', arranco: false }));
    p.on('close', (codigo) => fin({ codigo, vencido: false, salida, arranco: true }));
  });
}

// El programa puede imprimir avisos antes del JSON: se toma la ultima linea que sea JSON entera.
function leerJson(texto) {
  const t = String(texto).trim();
  try {
    return JSON.parse(t);
  } catch (e) { /* abajo se prueba linea por linea */ }
  const lineas = t.split('\n');
  for (let i = lineas.length - 1; i >= 0; i -= 1) {
    try {
      return JSON.parse(lineas[i]);
    } catch (e) { /* sigue con la anterior */ }
  }
  throw new Error('respuesta_ilegible');
}

// Observación local opcional. El SDK/exportador pertenece a la aplicación, no a ICCA.
const require = createRequire(import.meta.url);
const seguro = (f) => { try { return f(); } catch { return undefined; } };
function traceparent(span) {
  const c = span?.spanContext();
  if (!c || !/^[0-9a-f]{32}$/.test(c.traceId) || /^0+$/.test(c.traceId) ||
      !/^[0-9a-f]{16}$/.test(c.spanId) || /^0+$/.test(c.spanId) || !Number.isInteger(c.traceFlags)) return undefined;
  return `00-${c.traceId}-${c.spanId}-${(c.traceFlags & 1) ? '01' : '00'}`;
}
function observado(tipo, fabrica, opciones) {
  const base = fabrica(opciones);
  // Un tracer explícito también sirve con el SDK de la aplicación, sin dependencia obligatoria.
  const tracer = opciones.tracer === false ? null : opciones.tracer ?? (process.env.ICCA_OTEL === '1'
    ? require('@opentelemetry/api').trace.getTracer('icca.motor.adaptadores') : null);
  if (tracer && typeof tracer.startSpan !== 'function') throw new TypeError('tracer_invalido');
  const propagar = Boolean(tracer) && tipo !== 'cli' && (opciones.propagarTraza ?? (process.env.ICCA_OTEL_PROPAGAR === '1')) === true;
  if (propagar && Object.keys(opciones.cabeceras || {}).some(k => k.toLowerCase() === 'traceparent')) throw new Error('traceparent_ya_configurado');
  return { url: base.url, async enviar(mensaje, sesion, testigo) {
    const span = tracer ? seguro(() => tracer.startSpan(SPAN_ENVIO, { kind: tipo === 'cli' ? 0 : 2, attributes: { 'icca.adaptador': tipo } })) : undefined;
    const cerrarTestigo = seguro(() => iniciarTestigoIntento(testigo, span, tipo));
    let resultado = 'error';
    try {
      const padre = propagar ? seguro(() => traceparent(span)) : undefined;
      const respuesta = await base.enviar(mensaje, sesion, padre);
      resultado = 'respuesta';
      return respuesta;
    } catch (e) {
      if (e instanceof Desconocido) resultado = 'desconocido';
      throw e;
    } finally {
      // No registrar contenido, sesión, destino, argumentos, cabeceras ni errores crudos.
      seguro(() => span?.setAttribute('icca.transporte.resultado', resultado));
      seguro(() => span?.setStatus({ code: resultado === 'respuesta' ? 1 : resultado === 'error' ? 2 : 0 }));
      seguro(() => span?.end());
      cerrarTestigo?.(resultado);
    }
  } };
}
/** Adaptador JSON; admite tracer OTel y propagarTraza opcionales. */
export const adaptadorJson = opciones => observado('json', baseJson, opciones);
/** Adaptador de chat; conserva historial por sesión, nunca lo añade al span. */
export const adaptadorChat = opciones => observado('chat', baseChat, opciones);
/** Adaptador CLI; sólo span local, sin inyectar contexto en el hijo. */
export const adaptadorCli = opciones => observado('cli', baseCli, opciones);
