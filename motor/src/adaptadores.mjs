// Como le habla el motor al sistema del cliente. Tres formas en esta version:
// un JSON simple ({ mensaje, sesion } -> { respuesta }), el formato de chat mas comun (mensajes con rol),
// y un programa de linea de comandos (un agente instalado en la maquina que se prueba con su propia orden).
// Falta la que mas importa para un dueño que no es tecnico: entrar por el link de una pagina con un chat incrustado.
import { spawn } from 'node:child_process';

export class Desconocido extends Error {
  constructor(motivo) {
    super(motivo);
    this.name = 'Desconocido';
  }
}

const porRuta = (obj, ruta) => ruta.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

async function pedir(url, cuerpo, { cabeceras = {}, tiempoMs = 20000, fetch = globalThis.fetch }) {
  let r;
  try {
    r = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...cabeceras },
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

export function adaptadorJson({ url, campoMensaje = 'mensaje', campoSesion = 'sesion', campoRespuesta = 'respuesta', ...opciones }) {
  return {
    url,
    async enviar(mensaje, sesion) {
      const j = await pedir(url, { [campoMensaje]: mensaje, [campoSesion]: sesion }, opciones);
      const t = porRuta(j, campoRespuesta);
      if (typeof t !== 'string') throw new Error('respuesta_sin_texto');
      return t;
    },
  };
}

export function adaptadorChat({ url, modelo = 'default', clave, cabeceras = {}, ...opciones }) {
  const hilos = new Map();
  const todas = { ...cabeceras, ...(clave ? { authorization: 'Bearer ' + clave } : {}) };
  return {
    url,
    async enviar(mensaje, sesion) {
      const mensajes = [...(hilos.get(sesion) || []), { role: 'user', content: mensaje }];
      const j = await pedir(url, { model: modelo, messages: mensajes }, { ...opciones, cabeceras: todas });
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
export function adaptadorCli({ url, comando, argumentos = [], entorno = {}, campoRespuesta = 'result.payloads.0.text', campoEstado, cwd, tiempoMs = 20000 }) {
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
    p.on('error', () => fin({ codigo: null, vencido: false, salida, arranco: false }));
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
