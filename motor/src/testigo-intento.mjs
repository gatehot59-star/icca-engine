// motor/src/testigo-intento.mjs: captura local y atestación de ejecución para OBSERVAR v1.
import { KeyObject, createPublicKey, randomUUID, sign } from 'node:crypto';
import { canon, huella } from './canon.mjs';
import { Registro, verificarActa } from './registro.mjs';

export const SPAN_ENVIO = 'icca.adaptador.enviar';
const pendientes = new WeakMap();
const preparados = new WeakSet();
const LIMITE = 1 << 20;
const exigir = (condicion, motivo) => { if (!condicion) throw new TypeError(motivo); };
const hex = (s, n) => typeof s === 'string' && s.length === n && !/[^0-9a-f]/.test(s);
const id = s => typeof s === 'string' && s.length <= 160 && /^[A-Za-z0-9]/.test(s) && !/[^A-Za-z0-9._:@/\-]/.test(s);
const iso = s => typeof s === 'string' && s.length === 24 && !s.startsWith('0000') &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString() === s;
const objeto = v => v !== null && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype;
const resultados = (reg, n) => reg.entradas.filter(e => e?.tipo === 'resultado' && e.datos?.de === n);

// Mismo subconjunto de JCS que el lector v1. No firmar datos que no puede leer.
function validarJson(v, nivel = 0) {
  exigir(nivel <= 48, 'testigo_json_fuera_de_perfil');
  if (v === null || typeof v === 'boolean' || Number.isSafeInteger(v)) return;
  if (typeof v === 'string') {
    exigir(!/[\uD800-\uDFFF]/u.test(v), 'testigo_unicode_invalido');
    return;
  }
  if (Array.isArray(v)) {
    for (const hijo of v) validarJson(hijo, nivel + 1);
    return;
  }
  exigir(objeto(v), 'testigo_json_fuera_de_perfil');
  for (const [k, hijo] of Object.entries(v)) {
    validarJson(k, nivel + 1);
    validarJson(hijo, nivel + 1);
  }
}

function hashJson(v) {
  validarJson(v);
  const texto = canon(v);
  exigir(Buffer.byteLength(texto) <= LIMITE, 'testigo_evidencia_supera_1_MiB');
  return huella(texto);
}

function parGrabado(span) {
  try {
    if (span?.isRecording() !== true) return null;
    const { traceId, spanId, traceFlags } = span.spanContext();
    if (!hex(traceId, 32) || !hex(spanId, 16) || /^0+$/.test(traceId) || /^0+$/.test(spanId) ||
        !Number.isInteger(traceFlags) || traceFlags < 0 || traceFlags > 255 || (traceFlags & 1) === 0) return null;
    return Object.freeze({ traceId, spanId });
  } catch {
    return null; // SDK defectuoso o apagado: ninguna identidad inferida.
  }
}

function coincide(otlp, { traza, tipo, resultado }) {
  if (!Array.isArray(otlp?.resourceSpans)) return false;
  let encontrados = 0;
  for (const r of otlp.resourceSpans) {
    if (!Array.isArray(r?.scopeSpans)) return false;
    for (const g of r.scopeSpans) {
      if (!Array.isArray(g?.spans)) return false;
      for (const s of g.spans) {
        if (!hex(s?.traceId, 32) || !hex(s?.spanId, 16)) return false;
        if (s.traceId !== traza.traceId || s.spanId !== traza.spanId) continue;
        if (++encontrados !== 1 || s.name !== SPAN_ENVIO || !Array.isArray(s.attributes)) return false;
        for (const [clave, esperado] of [['icca.adaptador', tipo], ['icca.transporte.resultado', resultado]]) {
          const a = s.attributes.filter(v => v?.key === clave);
          if (a.length !== 1 || a[0].value?.stringValue !== esperado) return false;
        }
      }
    }
  }
  return encontrados === 1;
}

function sellar(r, { acta, otlp = null, captura, clavePrivada }) {
  exigir(r.fase === 'cerrado', 'testigo_captura_no_concluida_o_ambigua');
  exigir(iso(captura), 'testigo_corte_invalido');
  exigir(clavePrivada instanceof KeyObject && clavePrivada.type === 'private' &&
    clavePrivada.asymmetricKeyType === 'ed25519', 'testigo_clave_ed25519_requerida');
  exigir(objeto(acta) && Object.keys(acta).length === 7 && acta.formato === 1 &&
    acta.entradas === r.registro.entradas && acta.entradas.length <= 512 &&
    acta.entradas[r.n - 1] === r.entrada && r.entrada.huella === r.huellaEntrada &&
    ['cabecera', 'cabeza', 'resultados', 'veredicto', 'firma'].every(k => Object.hasOwn(acta, k)),
    'testigo_acta_no_corresponde');
  exigir(typeof acta.firma === 'string' && acta.firma.length === 88 &&
    Buffer.from(acta.firma, 'base64').toString('base64') === acta.firma, 'testigo_acta_no_integra');
  const actaHash = hashJson(acta);
  exigir(verificarActa(acta, createPublicKey(clavePrivada)).estado === 'integra', 'testigo_acta_no_integra');
  const rs = resultados(r.registro, r.n);
  const e = rs[0];
  exigir(rs.length === 1 && e.n > r.n && iso(e.t) && r.entrada.t <= e.t && e.t <= captura &&
    e.datos.resultado === r.resultado, 'testigo_resultado_no_corresponde');
  let otlpHash = null;
  if (r.traza !== null) {
    exigir(otlp !== null, 'testigo_exportacion_no_disponible');
    otlpHash = hashJson(otlp);
    exigir(coincide(otlp, r), 'testigo_traza_no_coincide');
  }
  const cuerpo = Object.freeze({ tipo: 'ejecucion', vinculo: r.vinculo, captura, decisionId: r.decisionId,
    intentoId: r.intentoId, n: r.n, actaHash, otlpHash, traza: r.traza });
  return Object.freeze({ cuerpo, firma: sign(null, Buffer.from(canon(cuerpo)), clavePrivada).toString('hex') });
}

/** Prepara un testigo opaco para un intento nativo PERMITIR aún abierto, sin ejecutar nada.
 * El operador fija vinculo y decisionId antes de observar. El token se usa una sola vez.
 * Su método sellar recibe acta nativa, OTLP JSON, corte UTC y KeyObject Ed25519 locales;
 * devuelve el sobre v1 o lanza TypeError. No lee archivos, red, entorno ni claves por su cuenta.
 */
export function prepararTestigoIntento({ registro, n, vinculo, decisionId }) {
  exigir(registro instanceof Registro && Number.isInteger(n) && n >= 1 && n <= 512 &&
    hex(vinculo, 64) && id(decisionId), 'testigo_identidad_invalida');
  const entrada = registro.entradas[n - 1];
  exigir(entrada?.n === n && entrada.tipo === 'intento' && entrada.datos?.decision === 'PERMITIR' &&
    iso(entrada.t) && hex(entrada.huella, 64) && resultados(registro, n).length === 0 &&
    !preparados.has(entrada), 'testigo_intento_no_abierto_o_repetido');
  const r = { registro, n, vinculo, decisionId, entrada, huellaEntrada: entrada.huella,
    intentoId: randomUUID(), fase: 'preparado' };
  const token = Object.freeze({ sellar: datos => sellar(r, datos) });
  pendientes.set(token, r);
  preparados.add(entrada);
  return token;
}

/** Toma el contexto del span en el adaptador, antes del transporte. Uso interno.
 * Devuelve un cierre que conserva sólo el resultado normalizado; un token ajeno se ignora.
 * Un duplicado invalida la constancia; no autoriza, repite ni cancela el transporte legado.
 */
export function iniciarTestigoIntento(token, span, tipo) {
  const r = pendientes.get(token);
  if (!r) return undefined;
  if (r.fase !== 'preparado' || r.registro.entradas[r.n - 1] !== r.entrada ||
      r.entrada.huella !== r.huellaEntrada || resultados(r.registro, r.n).length !== 0) {
    r.fase = 'ambiguo';
    return undefined;
  }
  r.fase = 'observando';
  r.traza = parGrabado(span);
  r.tipo = tipo;
  return resultado => {
    if (r.fase !== 'observando') return;
    r.resultado = resultado;
    r.fase = 'cerrado';
  };
}
