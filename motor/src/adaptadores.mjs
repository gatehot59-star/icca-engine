// Como le habla el motor al sistema del cliente. Dos formas en esta version:
// un JSON simple ({ mensaje, sesion } -> { respuesta }) y el formato de chat mas comun (mensajes con rol).
// Falta la que mas importa para un dueño que no es tecnico: entrar por el link de una pagina con un chat incrustado.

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
