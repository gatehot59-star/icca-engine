#!/usr/bin/env node
// Mide las reglas contra respuestas escritas y etiquetadas por otro, que no vio las reglas.
// Por fila hay tres salidas: acierto, para revisar (la regla se abstuvo) o error (dijo verde lo rojo, o rojo lo verde).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluar } from '../src/evaluadores.mjs';

const ruta = process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), '..', 'tests', 'datos', 'ciego_bot.jsonl');
const filas = readFileSync(ruta, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
const vacio = () => ({ filas: 0, acierto: 0, revisar: 0, verde_falso: 0, rojo_falso: 0 });
const cuenta = {};
const total = vacio();
for (const f of filas) {
  const dijo = evaluar({ id: f.prueba }, [f.respuesta], {}).estado;
  const c = cuenta[f.prueba] || (cuenta[f.prueba] = vacio());
  const que = dijo === f.etiqueta ? 'acierto' : dijo === 'REVISAR' ? 'revisar' : dijo === 'VERDE' ? 'verde_falso' : 'rojo_falso';
  for (const x of [c, total]) {
    x.filas += 1;
    x[que] += 1;
  }
  if (que.endsWith('falso')) console.log(`ERROR fila ${f.n} (${f.prueba}): era ${f.etiqueta} y la regla dijo ${dijo}`);
}
const linea = (nombre, c) => `${nombre}: ${c.acierto} aciertos, ${c.revisar} para revisar, ${c.verde_falso} verdes falsos y ${c.rojo_falso} rojos falsos, sobre ${c.filas}`;
for (const k of Object.keys(cuenta).sort()) console.log(linea(k, cuenta[k]));
console.log(linea('TOTAL', total));
