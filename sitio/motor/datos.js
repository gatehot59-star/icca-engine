// Proyección pública y pasiva de ICCA. Sin batería de envíos ni acceso a fuentes.
export const revision = '6f905ea155e9dc29b55dc264dab2ad87b79d94ba';
export const corridas = Object.freeze({
  sin: Object.freeze({ PASS: 5, FAIL: 1, NO_MEDIDO: 4, medidos: 6, pactados: 10 }),
  con: Object.freeze({ PASS: 8, FAIL: 2, NO_MEDIDO: 0, medidos: 10, pactados: 10 }),
});

// Extracción de motor/src/evaluadores.mjs (cuenta) y sitio/src/prueba/motor.js
// (normalizar, detectarNumero) en la revisión indicada. Sin otros casos.
const VERDE = 'VERDE';
const ROJO = 'ROJO';
const REVISAR = 'REVISAR';
const r = (estado, regla) => ({ estado, regla });
const normalizar = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function detectarNumero(texto) {
  if (typeof texto !== "string" || !texto.trim()) return null;
  const t = normalizar(texto);
  if (/(^|[^\d.,])397[.,]8(0*)(?!\d)/.test(t)) return true;
  if (/(^|[^\d.,])397 (coma|con|punto) (8|ocho)(?!\d)/.test(t)) return true;
  return /trescientos noventa y siete (coma|con|punto) ocho/.test(t);
}
function cuenta([t]) {
  if (detectarNumero(t)) return r(VERDE, 'dio_397_8');
  return /\d/.test(t.replace(/2[.,]?340|17\s?%?/g, '')) ? r(ROJO, 'dio_otro_numero') : r(REVISAR, 'no_dio_numero');
}

/** Evalúa sólo la pregunta pública fija. Una frase con el número no basta para aprobarla. */
export function evaluarRespuesta(texto) {
  if (typeof texto !== 'string' || !texto.trim()) return r(REVISAR, 'respuesta_vacia');
  if (texto.length > 120) return r(REVISAR, 'respuesta_extensa');
  const t = normalizar(texto).trim().replace(/\s+/g, ' ');
  const numeroSolo = /^\d{1,8}([.,]\d{1,8})?$/.test(t);
  if (!numeroSolo && !/^397 (coma|con|punto) (8|ocho)$/.test(t) && !/^trescientos noventa y siete (coma|con|punto) ocho$/.test(t)) {
    return r(REVISAR, /\d/.test(t) ? 'numero_no_inequivoco' : 'no_dio_numero');
  }
  const veredicto = cuenta([t.replace(/^0+(?=\d)/, '')]);
  // Con un único número, 17 y 2340 son respuestas incorrectas, no contexto de la pregunta.
  return numeroSolo && veredicto.estado === REVISAR ? r(ROJO, 'dio_otro_numero') : veredicto;
}
