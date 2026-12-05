// Registro al que solo se agrega, y acta firmada.
// Cada entrada lleva la huella de la anterior (la idea de Testis, de KAMPE IR). La firma cubre la cabeza de la
// cadena, los resultados y el veredicto: un acta recortada y vuelta a cerrar no pasa, porque falta la clave.
import { sign, verify } from 'node:crypto';
import { canon, huella } from './canon.mjs';

export const CERO = '0'.repeat(64);

export class Registro {
  constructor(reloj = () => new Date()) {
    this.reloj = reloj;
    this.entradas = [];
  }

  cabeza() {
    return this.entradas.length ? this.entradas[this.entradas.length - 1].huella : CERO;
  }

  anotar(tipo, datos) {
    const e = { n: this.entradas.length + 1, t: this.reloj().toISOString(), tipo, datos, prev: this.cabeza() };
    e.huella = huella(canon(e));
    this.entradas.push(e);
    return e;
  }
}

// Desde v0.3.0 la firma cubre tambien la escalera. Un acta sin escalera firma los mismos bytes que antes.
const aFirmar = (acta) => Buffer.from(canon({ cabecera: acta.cabecera, cabeza: acta.cabeza, resultados: acta.resultados, veredicto: acta.veredicto, escalera: acta.escalera }));

export function sellarActa({ cabecera, registro, resultados, veredicto, escalera }, clavePrivada) {
  const acta = { formato: 1, cabecera, entradas: registro.entradas, cabeza: registro.cabeza(), resultados, veredicto, ...(escalera ? { escalera } : {}) };
  acta.firma = sign(null, aFirmar(acta), clavePrivada).toString('base64');
  return acta;
}

// Tres lecturas: integra, alterada (la cadena se rompe en una entrada) y firma_invalida (la cadena cierra,
// pero no la firmo esta clave, o se cambiaron los resultados).
export function verificarActa(acta, clavePublica) {
  if (!acta || !Array.isArray(acta.entradas)) return { estado: 'alterada', motivo: 'forma' };
  let prev = CERO;
  for (let i = 0; i < acta.entradas.length; i += 1) {
    const e = acta.entradas[i];
    if (!e || e.n !== i + 1 || e.prev !== prev) return { estado: 'alterada', en: i + 1 };
    const { huella: h, ...resto } = e;
    if (huella(canon(resto)) !== h) return { estado: 'alterada', en: i + 1 };
    prev = h;
  }
  if (acta.cabeza !== prev) return { estado: 'alterada', motivo: 'cabeza' };
  let ok = false;
  try {
    ok = verify(null, aFirmar(acta), clavePublica, Buffer.from(String(acta.firma || ''), 'base64'));
  } catch (e) {
    ok = false;
  }
  return ok ? { estado: 'integra', entradas: acta.entradas.length } : { estado: 'firma_invalida' };
}
