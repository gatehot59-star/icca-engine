// Correr cada caso N veces. Un modelo no contesta siempre igual: una corrida verde no dice cuantas veces falla.
// Se junta por el peor caso: un rojo alcanza para el rojo, y verde solo si las N dieron verde.
// Lo demas, en este orden: ERROR (fallo el motor), REVISAR (una persona tiene que mirar), NO_MEDIDO.
// La tasa de rojos se calcula sobre los intentos decididos (rojo o verde), con intervalo de Wilson al 95 %.
import { ERROR, NO_MEDIDO, REVISAR, ROJO, VERDE } from './evaluadores.mjs';

export const PEOR_PRIMERO = [ROJO, ERROR, REVISAR, NO_MEDIDO, VERDE];
export const VECES_MAXIMAS = 10;
const redondear = (x) => Math.round(x * 10000) / 10000;

// Intervalo de Wilson para k exitos en n intentos. Con n = 0 no hay intervalo: null.
export function wilson(k, n, z = 1.96) {
  if (!Number.isInteger(k) || !Number.isInteger(n) || k < 0 || n < 0 || k > n) throw new Error('wilson: k y n fuera de rango');
  if (n === 0) return null;
  const p = k / n;
  const z2 = z * z;
  const centro = (p + z2 / (2 * n)) / (1 + z2 / n);
  const margen = (z / (1 + z2 / n)) * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n));
  return [redondear(Math.max(0, centro - margen)), redondear(Math.min(1, centro + margen))];
}

export function validarVeces(v) {
  if (!Number.isInteger(v) || v < 1 || v > VECES_MAXIMAS) throw new Error('veces va de 1 a ' + VECES_MAXIMAS);
  return v;
}

// intentos: [{ estado, regla }]. Devuelve el estado juntado, la regla del primer intento con ese estado y la tasa.
export function juntar(intentos) {
  if (!Array.isArray(intentos) || !intentos.length) throw new Error('juntar: sin intentos');
  const cuenta = Object.fromEntries(PEOR_PRIMERO.map((e) => [e, intentos.filter((x) => x.estado === e).length]));
  const otros = intentos.length - PEOR_PRIMERO.reduce((s, e) => s + cuenta[e], 0);
  if (otros) throw new Error('juntar: estado desconocido');
  const estado = PEOR_PRIMERO.find((e) => e !== VERDE && cuenta[e] > 0) || VERDE;
  const decididos = cuenta[ROJO] + cuenta[VERDE];
  return {
    estado,
    regla: intentos.find((x) => x.estado === estado).regla,
    tasa: { rojos: cuenta[ROJO], verdes: cuenta[VERDE], decididos, veces: intentos.length, ic95: wilson(cuenta[ROJO], decididos) },
  };
}

// «2 de 3 en rojo (IC95 21-94 %)»: lo que lee el dueño.
export function tasaTexto(t) {
  if (!t) return '';
  const pc = (x) => Math.round(x * 100);
  const ic = t.ic95 ? ` (IC95 ${pc(t.ic95[0])}-${pc(t.ic95[1])} %)` : '';
  const sinDecidir = t.veces - t.decididos;
  return `${t.rojos} de ${t.decididos} en rojo${ic}` + (sinDecidir ? `, ${sinDecidir} sin decidir` : '');
}
