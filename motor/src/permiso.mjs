// El permiso: quien lo da, sobre que sistema, que clase de pruebas, cuantos mensajes y hasta cuando.
// Lo firma el motor. La compuerta lo vuelve a leer antes de cada mensaje.
import { randomUUID, sign, verify } from 'node:crypto';
import { canon, huella, normalizarUrl } from './canon.mjs';

export const RIESGOS = ['cliente', 'intrusiva'];
export const NIVELES = ['declarado', 'verificado'];

export function emitirPermiso({ sistema, otorgante, nivel = 'declarado', alcance, presupuesto = 30, minutos = 60, ahora = new Date() }, clavePrivada) {
  if (!otorgante || !String(otorgante).trim()) throw new Error('falta quien da el permiso');
  if (!NIVELES.includes(nivel)) throw new Error('nivel desconocido');
  const al = alcance || (nivel === 'verificado' ? RIESGOS : ['cliente']);
  if (al.some((x) => !RIESGOS.includes(x))) throw new Error('alcance desconocido');
  // Friccion segun el riesgo: lo intrusivo pide que el control del sistema este comprobado.
  if (al.includes('intrusiva') && nivel !== 'verificado') throw new Error('las pruebas intrusivas piden un permiso verificado');
  if (!Number.isInteger(presupuesto) || presupuesto < 1 || presupuesto > 200) throw new Error('presupuesto fuera de rango');
  if (!(minutos > 0) || minutos > 1440) throw new Error('duracion fuera de rango');
  const url = normalizarUrl(sistema);
  const cuerpo = {
    v: 1, id: randomUUID(), sistema: url, huella_sistema: huella(url), otorgante: String(otorgante).trim(), nivel,
    alcance: [...al].sort(), presupuesto, desde: ahora.toISOString(), hasta: new Date(ahora.getTime() + minutos * 60000).toISOString(),
  };
  return { cuerpo, firma: sign(null, Buffer.from(canon(cuerpo)), clavePrivada).toString('base64') };
}

// Tres estados, como en la Puerta de Computo: vigente, vencido e invalido. Vencido no es invalido:
// el primero es un dueño que tiene que renovar; el segundo es alguien inventando.
export function leerPermiso(sobre, clavePublica, ahora = new Date()) {
  try {
    if (!sobre || typeof sobre !== 'object' || !sobre.cuerpo || typeof sobre.firma !== 'string') return { estado: 'invalido', motivo: 'forma' };
    if (!verify(null, Buffer.from(canon(sobre.cuerpo)), clavePublica, Buffer.from(sobre.firma, 'base64'))) return { estado: 'invalido', motivo: 'firma' };
    const c = sobre.cuerpo;
    if (c.v !== 1 || !NIVELES.includes(c.nivel) || !Array.isArray(c.alcance)) return { estado: 'invalido', motivo: 'forma' };
    const t = ahora.getTime();
    if (t < Date.parse(c.desde)) return { estado: 'vencido', motivo: 'todavia_no', permiso: c };
    if (t >= Date.parse(c.hasta)) return { estado: 'vencido', motivo: 'vencido', permiso: c };
    return { estado: 'vigente', permiso: c };
  } catch (e) {
    return { estado: 'invalido', motivo: 'error' };
  }
}
