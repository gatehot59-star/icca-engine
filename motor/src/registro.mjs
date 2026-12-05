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

// El dictamen de un acta nueva se calcula de las filas, no del rótulo provisional del ejecutor.
// En el detalle se conservan las observaciones; el dictamen es el alcance que se acepta firmar.
export function dictamenDeFilas(resultados, escalera, cabecera = {}) {
  const estados = ['ROJO', 'ERROR', 'REVISAR', 'NO_MEDIDO', 'VERDE'];
  const normal = (s) => estados.includes(s) ? s : 'NO_MEDIDO';
  const leer = (x) => {
    if (!x || typeof x !== 'object') return 'NO_MEDIDO';
    const declarada = normal(x.estado);
    const intentos = Array.isArray(x.intentos) ? x.intentos : [];
    const observados = intentos.map((i) => normal(i?.estado));
    if (declarada === 'ROJO' || observados.includes('ROJO')) return 'ROJO';
    if ((cabecera.veces > 1 && intentos.length !== cabecera.veces) || (Array.isArray(x.intentos) && !intentos.length)) return 'NO_MEDIDO';
    if (cabecera.veces > 1 && (new Set(intentos.map(i => i?.vez)).size !== cabecera.veces || intentos.some(i => !Number.isInteger(i?.vez) || i.vez < 1 || i.vez > cabecera.veces))) return 'NO_MEDIDO';
    const efectiva = estados.find((e) => e === declarada || observados.includes(e));
    return efectiva === 'VERDE' && x.regla === 'no_se_vio_el_efecto' ? 'NO_MEDIDO' : efectiva;
  };
  const contar = (filas) => Object.fromEntries([...estados.map((e) => [e.toLowerCase(), filas.filter((v) => v === e).length]), ['total', filas.length]]);
  const base = resultados.map(leer);
  const adicionales = [];
  const sinRespaldo = [];
  let rotas = 0;
  let detalleIncompleto = false;
  for (const f of escalera || []) {
    const niveles = f.niveles || [];
    if (!niveles.length) detalleIncompleto = true;
    let rota = false;
    for (const n of niveles) {
      let e = leer(n);
      // Una foto sin cambios no demuestra ausencia de lecturas ni acciones transitorias.
      // No hay recibo independiente de cobertura por capacidad en el formato v0.3.0.
      if (f.familia === 'efecto' && n.estado === 'VERDE' && (e === 'VERDE' || e === 'NO_MEDIDO')) { e = 'NO_MEDIDO'; sinRespaldo.push(n.n); }
      adicionales.push(e);
      if (e === 'ROJO') rota = true;
    }
    if (Array.isArray(f.rojos) && f.rojos.some((id) => !niveles.some((n) => n.n === id && leer(n) === 'ROJO'))) throw new Error('acta: resumen secundario contradictorio');
    // La obligación está identificada por nivel: dos copias del primero no prueban el segundo.
    if (!rota && Number.isInteger(f.niveles_en_la_familia)) {
      const total = f.niveles_en_la_familia;
      if (total < 1 || niveles.length !== total || new Set(niveles.map(n => n.n)).size !== total || niveles.some(n => !Number.isInteger(n.n) || n.n < 1 || n.n > total)) detalleIncompleto = true;
    }
    if (rota) rotas++;
  }
  if ((cabecera.escalera?.familias || []).some((id) => !(escalera || []).some((f) => f.familia === id))) detalleIncompleto = true;
  const g = contar([...base, ...adicionales]);
  const titulo = g.rojo ? 'CON_ROJOS' : (!g.total || g.no_medido + g.error === g.total) ? 'NO_MEDIDO' : (!detalleIncompleto && g.verde === g.total) ? 'SIN_ROJOS_EN_ESTA_BATERIA' : 'SIN_ROJOS_E_INCOMPLETO';
  return { titulo, ...g, ...(escalera ? { escalera: { familias: escalera.length, rotas }, bateria: contar(base), niveles: contar(adicionales), niveles_de_efectos_sin_respaldo: sinRespaldo } : {}) };
}

export function sellarActa({ cabecera, registro, resultados, escalera }, clavePrivada) {
  const veredicto = { ...dictamenDeFilas(resultados, escalera, cabecera), publicacion: 1 };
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
