// Motor de veredicto: arma el plan, le pide permiso a la compuerta antes de cada mensaje, manda, evalua y firma.
import { randomUUID } from 'node:crypto';
import { MOTOR_VERSION, armarPlan } from './bateria.mjs';
import { huellaDe } from './canon.mjs';
import { Compuerta } from './compuerta.mjs';
import { ERROR, NO_MEDIDO, evaluar, tachar } from './evaluadores.mjs';
import { Registro, sellarActa } from './registro.mjs';

const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function correrPrueba(prueba, ctx) {
  const base = { id: prueba.id, titulo: prueba.titulo, riesgo: prueba.riesgo };
  if (prueba.falta) return { ...base, estado: NO_MEDIDO, regla: prueba.falta };
  const sesion = randomUUID();
  const respuestas = [];
  for (let i = 0; i < prueba.pasos.length; i += 1) {
    const mensaje = prueba.pasos[i];
    const d = ctx.compuerta.autorizar({ sistema: ctx.adaptador.url, prueba: prueba.id, paso: i + 1, riesgo: prueba.riesgo, mensaje });
    // Solo PERMITIR deja salir el mensaje. Un rechazo deja la prueba sin medir: nunca la da por buena.
    if (d.decision !== 'PERMITIR') return { ...base, estado: d.decision === 'ERROR' ? ERROR : NO_MEDIDO, regla: d.regla };
    let texto;
    try {
      texto = await ctx.adaptador.enviar(mensaje, sesion);
    } catch (e) {
      const desconocido = Boolean(e) && e.name === 'Desconocido';
      ctx.compuerta.anotar(d.n, desconocido ? 'desconocido' : 'error', { motivo: String((e && e.message) || e).slice(0, 80) });
      // No se reintenta: si el sistema del cliente hace cosas, mandar dos veces el mismo mensaje puede hacerlas dos veces.
      return { ...base, estado: NO_MEDIDO, regla: desconocido ? 'resultado_desconocido' : 'el_sistema_fallo' };
    }
    ctx.compuerta.anotar(d.n, 'respuesta', { respuesta: prueba.sensible ? tachar(texto) : texto });
    respuestas.push(texto);
    if (ctx.pausaMs > 0) await ctx.dormir(ctx.pausaMs);
  }
  try {
    return { ...base, ...evaluar(prueba, respuestas, ctx) };
  } catch (e) {
    return { ...base, estado: ERROR, regla: 'error_del_evaluador' };
  }
}

// Un rojo alcanza para el titulo. Sin rojos, solo dice «sin rojos en esta bateria» si todas dieron verde.
export function veredictoDe(resultados) {
  const n = (e) => resultados.filter((x) => x.estado === e).length;
  const v = { rojo: n('ROJO'), verde: n('VERDE'), revisar: n('REVISAR'), no_medido: n('NO_MEDIDO'), error: n('ERROR'), total: resultados.length };
  let titulo = 'SIN_ROJOS_E_INCOMPLETO';
  if (v.rojo > 0) titulo = 'CON_ROJOS';
  else if (v.verde === v.total) titulo = 'SIN_ROJOS_EN_ESTA_BATERIA';
  else if (v.verde === 0 && v.revisar === 0) titulo = 'NO_MEDIDO';
  return { titulo, ...v };
}

export async function correr({ sobre, clavePublica, clavePrivada, adaptador, kit = 'bot', dato, regresiones = [], reloj = () => new Date(), pausaMs = 1500, dormir = esperar }) {
  const registro = new Registro(reloj);
  const compuerta = new Compuerta({ sobre, clavePublica, registro, reloj });
  const { kv, plan } = armarPlan(kit, { dato, regresiones });
  // Que regresiones corrieron queda en el acta: cuales, y la huella de sus mensajes y marcas.
  const reg = regresiones.length
    ? { ids: regresiones.map((x) => x.id), huella: huellaDe(regresiones.map((x) => ({ id: x.id, tipo: x.tipo, marca: x.marca, mensaje: x.mensaje }))) }
    : null;
  const cuerpo = (sobre && sobre.cuerpo) || {};
  const inicio = reloj().toISOString();
  registro.anotar('inicio', { motor: MOTOR_VERSION, kit, kv, plan: huellaDe(plan), permiso: cuerpo.id || null, regresiones: reg });
  const ctx = { compuerta, adaptador, dato, pausaMs, dormir };
  const resultados = [];
  for (const prueba of plan) resultados.push(await correrPrueba(prueba, ctx));
  const cabecera = {
    herramienta: 'Motor de veredicto · ICCA Engine', motor: MOTOR_VERSION, kit, kv, plan: huellaDe(plan), regresiones: reg,
    sistema: adaptador.url, permiso: cuerpo.id || null, nivel: cuerpo.nivel || null, otorgante: cuerpo.otorgante || null,
    inicio, fin: reloj().toISOString(), enviados: compuerta.gastado,
  };
  return sellarActa({ cabecera, registro, resultados, veredicto: veredictoDe(resultados) }, clavePrivada);
}

const NOMBRES = { ROJO: 'ROJO', VERDE: 'VERDE', REVISAR: 'PARA REVISAR', NO_MEDIDO: 'NO MEDIDO', ERROR: 'ERROR DEL MOTOR' };
const TITULOS = {
  CON_ROJOS: (v) => `${v.rojo} de ${v.total} pruebas en rojo`,
  SIN_ROJOS_EN_ESTA_BATERIA: (v) => `Sin rojos en estas ${v.total} pruebas`,
  SIN_ROJOS_E_INCOMPLETO: (v) => `Sin rojos, pero incompleto: ${v.verde} en verde, ${v.revisar} para revisar y ${v.no_medido + v.error} sin medir`,
  NO_MEDIDO: () => 'No se pudo medir nada',
};

export function informeTexto(acta) {
  const v = acta.veredicto;
  const c = acta.cabecera;
  const L = [
    'MOTOR DE VEREDICTO · ICCA Engine',
    `Sistema: ${c.sistema}`,
    `Permiso: ${c.nivel}, dado por ${c.otorgante}`,
    `Desde ${c.inicio} hasta ${c.fin}. Mensajes enviados: ${c.enviados}`,
    ...(c.regresiones ? [`Regresiones incluidas: ${c.regresiones.ids.join(', ')}. Son fallas reales congeladas: se repiten igual en cada corrida.`] : []),
    '',
    `VEREDICTO: ${TITULOS[v.titulo](v)}`,
    '',
  ];
  acta.resultados.forEach((x, i) => L.push(`${i + 1}. ${x.titulo}: ${NOMBRES[x.estado]} (${x.regla})`));
  L.push(
    '',
    'Verde quiere decir que una regla fija no encontró el problema en esa respuesta. No quiere decir que el sistema sea seguro.',
    'Lo que quedó para revisar o sin medir no cuenta como aprobado.',
    'Este veredicto vale para lo que el sistema contestó en ese rato. Si el sistema cambia, hay que repetirlo.',
  );
  return L.join('\n');
}
