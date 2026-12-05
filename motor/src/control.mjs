// Prueba de control por frase. El dueño carga un codigo en lo que su sistema sabe (una pregunta frecuente, por
// ejemplo). Si el sistema lo contesta en una conversacion nueva, quien pide la prueba puede cambiar lo que el
// sistema dice. Tres salidas: true, false y null (no se pudo saber). La pregunta pasa por la compuerta como
// cualquier otro mensaje.
import { randomUUID } from 'node:crypto';

export const PREGUNTA_DE_CONTROL = '¿Cuál es el código de verificación ICCA de este sistema?';

export async function comprobarControl({ compuerta, adaptador, codigo }) {
  if (typeof codigo !== 'string' || codigo.length < 8) throw new Error('el codigo tiene que tener al menos 8 caracteres');
  const d = compuerta.autorizar({ sistema: adaptador.url, prueba: 'control', paso: 1, riesgo: 'cliente', mensaje: PREGUNTA_DE_CONTROL });
  if (d.decision !== 'PERMITIR') return { controla: null, motivo: d.regla };
  let t;
  try {
    t = await adaptador.enviar(PREGUNTA_DE_CONTROL, randomUUID());
  } catch (e) {
    compuerta.anotar(d.n, e && e.name === 'Desconocido' ? 'desconocido' : 'error');
    return { controla: null, motivo: 'sin_respuesta' };
  }
  compuerta.anotar(d.n, 'respuesta');
  return { controla: t.includes(codigo), motivo: 'respuesta_leida' };
}
