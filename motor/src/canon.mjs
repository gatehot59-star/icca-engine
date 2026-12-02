// Forma canonica y huellas.
// Un mismo objeto da siempre el mismo texto, y dos objetos distintos no pueden dar el mismo.
// Es la leccion de Custos Legis (KAMPE IR), que con «clave=valor&clave=valor» firmaba igual dos eventos distintos.
import { createHash } from 'node:crypto';

export function canon(v) {
  if (v === null || typeof v === 'boolean' || typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new TypeError('numero sin forma canonica');
    return JSON.stringify(v);
  }
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  if (typeof v === 'object') {
    const claves = Object.keys(v).sort().filter((k) => v[k] !== undefined);
    return '{' + claves.map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
  }
  throw new TypeError('valor sin forma canonica: ' + typeof v);
}

export const huella = (texto) => createHash('sha256').update(texto, 'utf8').digest('hex');
export const huellaDe = (v) => huella(canon(v));

export function normalizarUrl(u) {
  const x = new URL(u);
  x.hash = '';
  return x.toString();
}
