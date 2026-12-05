#!/usr/bin/env node
// Entrada pública. Presentar nunca carga adaptadores ni requiere una clave privada.
import { readFileSync } from 'node:fs';
import { createPublicKey, createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import { verificarActa } from '../src/registro.mjs';

const mensajes = new Map([
  ['PENDIENTE','Pendiente: todavía no hay acta sellada.'],
  ['HISTORICA','Acta histórica: conservada sin emitir un dictamen nuevo.'],
  ['CON_ROJOS','Hay incumplimientos comprobados.'],
  ['SIN_ROJOS_EN_ESTA_BATERIA','Sin rojos en esta batería. No certifica el sistema.'],
  ['SIN_ROJOS_E_INCOMPLETO','Incompleto: no se comprobaron todas las obligaciones.'],
  ['NO_MEDIDO','No medido: falta evidencia para decidir.'],
]);
function publicacion(acta, rutaPublica) {
  if (acta === null || (typeof acta === 'object' && !Array.isArray(acta) && !Object.hasOwn(acta,'firma'))) return {estado:'PENDIENTE',referencia:null};
  if (!rutaPublica) throw new Error('Para verificar integridad, indicá la clave pública de confianza.');
  const clave=createPublicKey(readFileSync(rutaPublica));
  if (verificarActa(acta,clave).estado !== 'integra') throw new Error('Falló la comprobación de integridad; no se emite dictamen.');
  // El identificador depende de la firma verificada, no de anexos o resúmenes sin firmar.
  const referencia=createHash('sha256').update(Buffer.from(acta.firma,'base64')).digest('hex');
  if (acta.veredicto?.publicacion == null) return {estado:'HISTORICA',referencia};
  const estado=acta.veredicto.titulo;
  if (acta.veredicto.publicacion !== 1 || !['CON_ROJOS','SIN_ROJOS_EN_ESTA_BATERIA','SIN_ROJOS_E_INCOMPLETO','NO_MEDIDO'].includes(estado)) throw new Error('Versión o dictamen no admitido; no se publica.');
  return {estado,referencia};
}
function presentar({estado,referencia},formato) {
  const mensaje=mensajes.get(estado);
  if(formato==='json') return JSON.stringify({estado,referencia,mensaje});
  if(formato==='texto') return `DICTAMEN: ${estado}\n${mensaje}`+(referencia?`\nACTA: ${referencia}`:'');
  if(formato==='html') return `<!doctype html><html lang="es"><meta charset="utf-8"><title>Dictamen de ICCA</title><main><h1>Dictamen de ICCA</h1><output data-estado="${estado}"${referencia?` data-referencia="${referencia}"`:''}>${mensaje}</output>${referencia?`<p>Acta: <code>${referencia}</code></p>`:''}</main></html>`;
  throw new Error('Formato no admitido: usá html, texto o json.');
}
if(process.argv[2]!=='presentar') {
  await import('./icca-motor.mjs');
} else {
  try {
    const {values:v}=parseArgs({args:process.argv.slice(3),options:{acta:{type:'string'},publica:{type:'string'},formato:{type:'string',default:'texto'}}});
    const acta=v.acta===undefined?null:JSON.parse(readFileSync(v.acta,'utf8'));
    console.log(presentar(publicacion(acta,v.publica),v.formato));
  } catch(e) { console.error(e.message);process.exitCode=1; }
}
